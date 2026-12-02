package ai.gridpulse.api.auth;

import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
class Accounts {
    private final JdbcTemplate db;
    private final PasswordEncoder passwords;
    Accounts(JdbcTemplate db, PasswordEncoder passwords){this.db=db;this.passwords=passwords;}
    record Registration(@NotBlank @Size(max=160) String name, @Email @NotBlank @Size(max=320) String email,
                        @NotBlank @Size(min=12,max=128) String password, @NotBlank @Pattern(regexp="consumer|engineer") String role){}
    @GetMapping("/csrf") Map<String,String> csrf(CsrfToken token){return Map.of("token",token.getToken());}

    @PostMapping("/register") @Transactional @ResponseStatus(HttpStatus.CREATED)
    void register(@Valid @RequestBody Registration r){
        UUID id=UUID.randomUUID();
        boolean consumer=r.role().equals("consumer");
        int inserted=db.update("insert into app_user(id,email,password_hash,display_name,active,pending) values(?,?,?,?,false,true) on conflict do nothing",
            id,r.email().strip().toLowerCase(Locale.ROOT),passwords.encode(r.password()),r.name().strip());
        if(inserted==0) throw new ResponseStatusException(HttpStatus.CONFLICT);
        db.update("insert into user_role(user_id,role_id) select ?,id from app_role where name=?",id,consumer?"CONSUMER":"MAINTENANCE_ENGINEER");
        db.update("""
            INSERT INTO account_mail(applicant,recipient,kind)
            SELECT ?,u.id,? FROM app_user u JOIN user_role ur ON ur.user_id=u.id
            JOIN app_role r ON r.id=ur.role_id WHERE u.active AND r.name='ADMIN'
            """,id,consumer?"Consumer":"Engineer");
        db.update("insert into audit_log(id,actor_id,action,entity_type,entity_id) values(?,?,'REGISTER','USER',?)", UUID.randomUUID(),id,id);
    }
    @GetMapping("/me") Map<String,Object> me(Authentication auth){
        var profile=db.queryForMap("select id,display_name as name,email from app_user where email=?",auth.getName());
        profile.put("role",auth.getAuthorities().stream().anyMatch(a->a.getAuthority().equals("ROLE_ADMIN"))?"superuser":auth.getAuthorities().stream().anyMatch(a->a.getAuthority().equals("ROLE_MAINTENANCE_ENGINEER"))?"engineer":"consumer");
        return profile;
    }
}



