package ai.gridpulse.api.auth;

import java.io.Console;
import java.nio.CharBuffer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
@ConditionalOnProperty(name="gridpulse.reset-admin", havingValue="true")
class ResetAdmin implements ApplicationRunner {
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final TransactionTemplate transaction;

    ResetAdmin(JdbcTemplate db, PasswordEncoder encoder, TransactionTemplate transaction) {
        this.db = db;
        this.encoder = encoder;
        this.transaction = transaction;
    }

    record Account(UUID id, String email) {}

    public void run(ApplicationArguments args) {
        Console console = System.console();
        if (console == null) throw new IllegalStateException("An interactive terminal is required.");
        List<Account> admins = db.query("""
            select u.id,u.email from app_user u join user_role ur on ur.user_id=u.id
            join app_role r on r.id=ur.role_id where r.name='ADMIN'
            """, (rs, i) -> new Account(rs.getObject("id",UUID.class),rs.getString("email")));
        if (admins.size()!=1) throw new IllegalStateException("Expected a single existing administrator.");
        Account admin=admins.get(0);
        String email=console.readLine("New email (Enter to keep %s): ",admin.email()).strip().toLowerCase(Locale.ROOT);
        if (email.isEmpty()) email=admin.email();
        if (email.length()>320 || !email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) throw new IllegalArgumentException("Invalid email.");
        final String target=email;
        char[] first=console.readPassword("New password (Enter to keep existing password): ");
        String hash=null;
        try {
            if (first.length>0) {
                if(first.length<12 || first.length>128) throw new IllegalArgumentException("Use 12 to 128 characters.");
                char[] second=console.readPassword("Confirm new password: ");
                try {
                    if (!Arrays.equals(first,second)) throw new IllegalArgumentException("Passwords differ.");
                } finally { Arrays.fill(second,'\0'); }
                hash=encoder.encode(CharBuffer.wrap(first));
            }
        } finally { Arrays.fill(first,'\0'); }
        final String replacement=hash;
        if (replacement==null && target.equals(admin.email())) throw new IllegalArgumentException("No changes requested.");
        transaction.executeWithoutResult(status -> {
            if (db.update("""
                update app_user set email=?,password_hash=coalesce(?,password_hash),updated_at=now()
                where id=? and email=? and exists(select 1 from user_role ur join app_role r on r.id=ur.role_id
                where ur.user_id=app_user.id and r.name='ADMIN')
                """,target,replacement,admin.id(),admin.email())!=1) throw new IllegalStateException("Account changed; retry.");
            db.update("insert into audit_log(id,actor_id,action,entity_type,entity_id) values(?,?,'RESET_ADMIN_CREDENTIALS','USER',?)",
                UUID.randomUUID(),admin.id(),admin.id());
        });
        console.printf("Superuser credentials updated.%n");
        System.exit(0);
    }
}
