package ai.gridpulse.api.auth;

import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;

@Component
@ConditionalOnProperty(name="gridpulse.bootstrap",havingValue="true")
class FirstAdmin implements ApplicationRunner {
    private final JdbcTemplate db;
    private final TransactionTemplate tx;
    private final PasswordEncoder encoder;
    FirstAdmin(JdbcTemplate db,TransactionTemplate tx,PasswordEncoder encoder){this.db=db;this.tx=tx;this.encoder=encoder;}
    public void run(ApplicationArguments args){
        var terminal=System.console();
        if(terminal==null)throw new IllegalStateException("Run bootstrap from an interactive terminal.");
        String email=terminal.readLine("Superuser email: ").strip().toLowerCase(Locale.ROOT);
        if(email.length()>320 || !email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))throw new IllegalArgumentException("Invalid email.");
        char[] secret=terminal.readPassword("Password (12–128 characters): ");
        String hash;
        try{if(secret.length<12 || secret.length>128)throw new IllegalArgumentException("Invalid password length.");hash=encoder.encode(java.nio.CharBuffer.wrap(secret));}finally{Arrays.fill(secret,'\0');}
        tx.executeWithoutResult(status->{
            db.execute("lock table app_user in share row exclusive mode");
            if(db.queryForObject("select exists(select 1 from user_role ur join app_role r on r.id=ur.role_id where r.name='ADMIN')",Boolean.class))
                throw new IllegalStateException("A superuser already exists.");
            UUID id=UUID.randomUUID();
            db.update("insert into app_user(id,email,password_hash,display_name) values(?,?,?,'Superuser')",id,email,hash);
            db.update("insert into user_role(user_id,role_id) select ?,id from app_role where name='ADMIN'",id);
            db.update("insert into audit_log(id,actor_id,action,entity_type,entity_id) values(?,?,'BOOTSTRAP_ADMIN','USER',?)",UUID.randomUUID(),id,id);
        });
        terminal.printf("Superuser created.%n");
        System.exit(0);
    }
}
