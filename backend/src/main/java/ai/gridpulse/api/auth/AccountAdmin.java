package ai.gridpulse.api.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.security.Principal;

@RestController
@RequestMapping("/api/admin/accounts")
class AccountAdmin {
    private final JdbcTemplate db;
    private final GridMail mail;
    AccountAdmin(JdbcTemplate db,GridMail mail){this.db=db;this.mail=mail;}
    @GetMapping("/mail") Map<String,Object> mailStatus(){
        return Map.of("configured",mail.configured(),"queued",db.queryForObject("select count(*) from account_mail",Long.class));
    }
    @GetMapping List<Map<String,Object>> list(){
        return db.queryForList("""
          select u.id,u.display_name as name,u.email,u.pending,u.active,r.name as role from app_user u
          join user_role ur on ur.user_id=u.id join app_role r on r.id=ur.role_id
          where r.name in ('CONSUMER','MAINTENANCE_ENGINEER')
          and not exists(select 1 from user_role x join app_role y on y.id=x.role_id where x.user_id=u.id and y.name='ADMIN')
          order by u.pending desc,u.active,u.created_at desc
          """);
    }
    record Edit(@NotBlank @Size(max=160) String name,@NotNull Boolean active){}
    @PatchMapping("/{id}") @Transactional @ResponseStatus(HttpStatus.NO_CONTENT)
    void update(@PathVariable UUID id,@Valid @RequestBody Edit edit,Principal actor){
        var previous=db.queryForList("select pending from app_user where id=? for update",Boolean.class,id);
        int changed=db.update("""
          update app_user u set display_name=?,active=?,pending=pending AND NOT ?,updated_at=now() where u.id=?
          and exists(select 1 from user_role x join app_role r on r.id=x.role_id where x.user_id=u.id and r.name in ('CONSUMER','MAINTENANCE_ENGINEER'))
          and not exists(select 1 from user_role x join app_role r on r.id=x.role_id where x.user_id=u.id and r.name='ADMIN')
          """,edit.name().strip(),edit.active(),edit.active(),id);
        if(changed!=1)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if(edit.active() && previous.get(0))
            db.update("insert into account_mail(applicant,recipient,kind) values(?,?,'Approval')",id,id);
        db.update("""
          insert into audit_log(id,actor_id,action,entity_type,entity_id,details)
          select ?,id,'MANAGE_ACCOUNT','USER',?,jsonb_build_object('active',?::boolean) from app_user where email=?
          """,UUID.randomUUID(),id,edit.active(),actor.getName());
    }
}


