package ai.gridpulse.api.auth;

import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
@ConditionalOnProperty(name="spring.profiles.active", havingValue="render")
class RenderAdmin implements ApplicationRunner {
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final TransactionTemplate tx;
    private final Environment env;
    RenderAdmin(JdbcTemplate db,PasswordEncoder encoder,TransactionTemplate tx,Environment env){
        this.db=db;this.encoder=encoder;this.tx=tx;this.env=env;
    }
    public void run(ApplicationArguments args){
        tx.executeWithoutResult(status->{
            db.execute("LOCK TABLE app_user IN SHARE ROW EXCLUSIVE MODE");
            if(Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM user_role ur JOIN app_role r ON r.id=ur.role_id WHERE r.name='ADMIN')",Boolean.class))) return;
            String email=env.getProperty("GRIDPULSE_INITIAL_ADMIN_EMAIL","");
            String password=env.getProperty("GRIDPULSE_INITIAL_ADMIN_PASSWORD","");
            if(!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+") || email.length()>320 || password.length()<12 || password.length()>128)
                throw new IllegalStateException("Set an initial superuser email and password securely in Render.");
            UUID id=UUID.randomUUID();
            db.update("INSERT INTO app_user(id,email,password_hash,display_name,active) VALUES(?,?,?,?,true)",id,email.strip().toLowerCase(Locale.ROOT),encoder.encode(password),"Superuser");
            db.update("INSERT INTO user_role(user_id,role_id) SELECT ?,id FROM app_role WHERE name='ADMIN'",id);
            db.update("INSERT INTO audit_log(id,actor_id,action,entity_type,entity_id) VALUES(?,?,'BOOTSTRAP_ADMIN','USER',?)",UUID.randomUUID(),id,id);
        });
    }
}
