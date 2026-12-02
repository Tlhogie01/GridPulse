package ai.gridpulse.api.auth;

import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@EnableScheduling
public class AccountMail {
    private final JdbcTemplate db;
    private final GridMail mail;

    AccountMail(JdbcTemplate db,GridMail mail) {
        this.db=db;
        this.mail=mail;
    }

    // Only committed events are visible. Lock one queue row, never the user,
    // so SMTP outages do not block approvals. Delivery is at least once.
    @Scheduled(fixedDelay=3000)
    @Transactional
    public void deliver() {
        if(!mail.configured()) return;
        var rows=db.queryForList("""
            SELECT m.id,m.kind,r.email,r.active,a.email applicant,
              EXISTS(SELECT 1 FROM user_role x JOIN app_role y ON y.id=x.role_id
                     WHERE x.user_id=r.id AND y.name='ADMIN') admin
            FROM account_mail m JOIN app_user r ON r.id=m.recipient
            JOIN app_user a ON a.id=m.applicant WHERE m.next_try<=now()
            ORDER BY m.next_try,m.id LIMIT 1 FOR UPDATE OF m SKIP LOCKED
            """);
        if(rows.isEmpty()) return;
        var row=rows.get(0);
        var id=row.get("id");
        String to=(String)row.get("email"),kind=(String)row.get("kind");
        try {
            if(Boolean.TRUE.equals(row.get("active"))) {
                if(kind.equals("Approval")) {
                    mail.send(to,"Your GridPulse account is approved",
                        "A superuser approved your account. You can now sign in with your registered email and password.\n\n"
                        +mail.link("sign-in"));
                } else if(Boolean.TRUE.equals(row.get("admin"))) {
                    mail.send(to,"New GridPulse registration",
                        "A new account requested access.\nRequested role: "+kind+"\nRegistered email: "+row.get("applicant")
                        +"\n\nSign in and open Administration to check the current status. Verify the applicant and requested role before approving access.\n\n"
                        +mail.link("sign-in"));
                }
            }
        } catch(RuntimeException ex) {
            db.update("""
                UPDATE account_mail SET attempts=attempts+1,
                  next_try=clock_timestamp()+interval '1 minute'*power(2,least(attempts,10))
                WHERE id=?
                """,id);
            LoggerFactory.getLogger(getClass()).warn("Account mail {} deferred ({})",id,ex.getClass().getSimpleName());
            return;
        }
        db.update("DELETE FROM account_mail WHERE id=?",id);
    }
}
