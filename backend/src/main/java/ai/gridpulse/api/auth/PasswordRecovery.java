package ai.gridpulse.api.auth;

import jakarta.annotation.PreDestroy;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import java.util.concurrent.*;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
class PasswordRecovery {
    private static final String ELIGIBLE = """
        and active and exists(select 1 from user_role x join app_role r on r.id=x.role_id
          where x.user_id=app_user.id and r.name in ('CONSUMER','MAINTENANCE_ENGINEER'))
        and not exists(select 1 from user_role x join app_role r on r.id=x.role_id
          where x.user_id=app_user.id and r.name='ADMIN')
        """;
    private static final String VALID_TOKEN = """
        where reset_hash=? and reset_requested_at > clock_timestamp()-interval '30 minutes'
        """ + ELIGIBLE;
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final SecureRandom random = new SecureRandom();
    private final ExecutorService queue = new ThreadPoolExecutor(1,1,0,TimeUnit.SECONDS,new ArrayBlockingQueue<>(100));
    private final GridMail mail;

    PasswordRecovery(JdbcTemplate db, PasswordEncoder encoder, GridMail mail) {
        this.db=db;
        this.encoder=encoder;
        this.mail=mail;
    }

    @PreDestroy void stop(){ queue.shutdownNow(); }

    record Request(@NotBlank @Email @Size(max=320) String email){}
    record Reset(@NotNull @Pattern(regexp="[0-9a-f]{64}") String token,
                 @NotBlank @Size(min=12,max=128) String password){}

    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void request(@Valid @RequestBody Request request) {
        if(!mail.configured()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        try { queue.execute(()->deliver(request.email().strip().toLowerCase(Locale.ROOT))); }
        catch(RejectedExecutionException ex){ throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS); }
    }

    private String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII)));
        } catch(NoSuchAlgorithmException ex){ throw new IllegalStateException(ex); }
    }

    private void deliver(String email) {
        byte[] bytes=new byte[32];
        random.nextBytes(bytes);
        String token=HexFormat.of().formatHex(bytes);
        String digest=hash(token);
        try {
            var addresses=db.queryForList("""
                update app_user set reset_hash=?,reset_requested_at=now()
                where email=? and (reset_requested_at is null or reset_requested_at < now()-interval '2 minutes')
                """ + ELIGIBLE + " returning email",String.class,digest,email);
            if(addresses.isEmpty()) return;
            mail.send(addresses.get(0), "Reset your GridPulse password",
                "Choose a new password using this single-use link within 30 minutes.\n\n"
                +mail.link("reset-password/"+token)
                +"\n\nIf you did not request this change, ignore this email.");

        } catch(RuntimeException ex){
            LoggerFactory.getLogger(getClass()).warn("Password recovery delivery failed ({})",ex.getClass().getSimpleName());
            db.update("update app_user set reset_hash=null where reset_hash=?",digest);
        }
    }

    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void reset(@Valid @RequestBody Reset reset) {
        String digest=hash(reset.token());
        var ids=db.queryForList("select id from app_user "+VALID_TOKEN+" for update",UUID.class,digest);
        if(ids.isEmpty()) throw new ResponseStatusException(HttpStatus.GONE);
        int count=db.update("update app_user set password_hash=?,reset_hash=null,password_reset_at=clock_timestamp(),updated_at=now() "
            +VALID_TOKEN,encoder.encode(reset.password()),digest);
        if(count!=1) throw new ResponseStatusException(HttpStatus.GONE);
        db.update("insert into audit_log(id,actor_id,action,entity_type,entity_id) values(?,?,'PASSWORD_RESET','USER',?)",
            UUID.randomUUID(),ids.get(0),ids.get(0));
    }
}


