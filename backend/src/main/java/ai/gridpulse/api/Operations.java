package ai.gridpulse.api;

import java.security.Principal;
import java.time.Instant;
import java.sql.Timestamp;
import java.math.BigDecimal;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/operations")
@Transactional
public class Operations {
    private final JdbcTemplate db;
    Operations(JdbcTemplate db) { this.db = db; }

    @GetMapping
    @Transactional(readOnly=true, isolation=Isolation.REPEATABLE_READ)
    public Map<String,Object> snapshot() {
        return Map.of("assets",db.queryForList("""
            SELECT a.asset_tag id,a.name,a.version,initcap(a.asset_type) type,
            coalesce(z.name,'Unassigned') zone,a.operational_status status,
            a.rated_capacity_kva capacity,a.latitude lat,a.longitude lon,
            m.loading_percent load,m.oil_c temp,m.source,to_json(m.observed_at)#>>'{}' observed,u.display_name recorder
            FROM infrastructure_asset a LEFT JOIN distribution_zone z ON z.id=a.zone_id
            LEFT JOIN LATERAL (SELECT * FROM operational_measurement WHERE asset_id=a.id AND source IN ('ENGINEER','SENSOR')
              ORDER BY observed_at DESC LIMIT 1) m ON true
            LEFT JOIN app_user u ON u.id=m.recorded_by ORDER BY a.asset_tag
            """),
            "alerts",db.queryForList("""
            SELECT r.id,r.version,a.asset_tag asset,r.title,r.status,initcap(r.severity) severity,
            coalesce(r.assignee,'') assignee,r.description FROM alert r JOIN infrastructure_asset a ON a.id=r.asset_id
            ORDER BY detected_at DESC
            """),
            "tasks",db.queryForList("""
            SELECT r.id,r.version,a.asset_tag asset,r.title,r.status,coalesce(r.assignee,'') assignee,
            coalesce(r.findings,'') findings FROM maintenance_task r JOIN infrastructure_asset a ON a.id=r.asset_id
            ORDER BY r.created_at DESC
            """),
            "history",db.queryForList("""
            SELECT a.asset_tag asset, extract(epoch FROM m.observed_at)*1000 ms,m.loading_percent load,m.oil_c temp
            FROM operational_measurement m JOIN infrastructure_asset a ON a.id=m.asset_id
            WHERE m.source IN ('ENGINEER','SENSOR') AND m.observed_at >= now()-interval '30 days' ORDER BY m.observed_at
            """));
    }

    record Asset(@NotBlank @Size(max=100) String id,@NotBlank @Size(max=200) String name,
                 @NotBlank @Size(max=80) String zone,@NotBlank String status,
                 @Positive BigDecimal capacity,BigDecimal lat,BigDecimal lon,Integer version) {}

    @PostMapping("/asset")
    public void asset(@Valid @RequestBody Asset a) {
        if ((a.lat==null)!=(a.lon==null) || a.zone.strip().equalsIgnoreCase("All zones"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        UUID zone=db.queryForObject("""
            INSERT INTO distribution_zone(id,code,name) VALUES(gen_random_uuid(),lower(?),?)
            ON CONFLICT(code) DO UPDATE SET code=excluded.code RETURNING id
            """,UUID.class,a.zone.strip(),a.zone.strip());
        if (a.version==null) {
            db.update("""
                INSERT INTO infrastructure_asset(id,asset_type,name,zone_id,operational_status,rated_capacity_kva,latitude,longitude,asset_tag)
                VALUES(gen_random_uuid(),'TRANSFORMER',?,?,?,?,?,?,?)
                """,a.name.strip(),zone,status(a.status),a.capacity,a.lat,a.lon,a.id.strip());
        } else changed(db.update("""
            UPDATE infrastructure_asset SET name=?,zone_id=?,operational_status=?,rated_capacity_kva=?,latitude=?,longitude=?,
            version=version+1,updated_at=now() WHERE asset_tag=? AND version=?
            """,a.name.strip(),zone,status(a.status),a.capacity,a.lat,a.lon,a.id,a.version));
    }

    record Reading(@NotBlank String asset,@NotNull @PastOrPresent Instant observed,
                   @NotNull @PositiveOrZero @Digits(integer=5,fraction=3) BigDecimal load,
                   @NotNull @DecimalMin("-273.15") @Digits(integer=3,fraction=3) BigDecimal temp) {}

    @PostMapping("/reading")
    public void reading(@Valid @RequestBody Reading r,Principal user) {
        var ids=db.queryForList("SELECT id FROM infrastructure_asset WHERE asset_tag=? AND asset_type='TRANSFORMER' FOR UPDATE",UUID.class,r.asset);
        if(ids.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        UUID id=ids.get(0);
        Timestamp at=Timestamp.from(r.observed);
        db.update("""
            INSERT INTO operational_measurement(id,asset_id,observed_at,loading_percent,oil_c,source,recorded_by)
            VALUES(gen_random_uuid(),?,?,?,?,'ENGINEER',(SELECT id FROM app_user WHERE email=?))
            """,id,at,r.load,r.temp,user.getName());
        if(db.queryForObject("SELECT EXISTS(SELECT 1 FROM operational_measurement WHERE asset_id=? AND source IN ('ENGINEER','SENSOR') AND observed_at>?)",Boolean.class,id,at)) return;
        if(r.load.doubleValue()>=90) warn(id,"LOADING","High loading",r.load+"% at "+r.observed);
        if(r.temp.doubleValue()>=85) warn(id,"OIL_TEMP","High oil temperature",r.temp+" °C at "+r.observed);
    }

    private void warn(UUID id,String category,String title,String detail) {
        db.update("""
            INSERT INTO alert(id,asset_id,severity,category,title,description)
            SELECT gen_random_uuid(),?,'HIGH',?,?,? WHERE NOT EXISTS
            (SELECT 1 FROM alert WHERE asset_id=? AND category=? AND status NOT IN ('RESOLVED','DISMISSED'))
            """,id,category,title,detail,id,category);
    }

    record Work(UUID id,Integer version,@NotBlank String status,@NotNull @Size(max=160) String assignee,
                @NotBlank String asset,@NotBlank @Size(max=200) String title,@Size(max=4000) String findings) {
        String owner() {
            if("assigned".equalsIgnoreCase(status) && assignee.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            return assignee.strip();
        }
    }

    @PostMapping("/alert")
    public void alert(@Valid @RequestBody Work w) {
        changed(db.update("""
            UPDATE alert SET status=?,assignee=?,version=version+1,
            resolved_at=CASE WHEN ?='RESOLVED' THEN coalesce(resolved_at,now()) END WHERE id=? AND version=?
            """,status(w.status),w.owner(),status(w.status),w.id,w.version));
    }

    @PostMapping("/task")
    public void task(@Valid @RequestBody Work w,Principal user) {
        UUID id=w.id;
        Integer version=w.version;
        if(id==null) {
            id=UUID.randomUUID();
            version=0;
            db.update("""
                INSERT INTO maintenance_task(id,title,asset_id,created_by)
                VALUES(?,?,(SELECT id FROM infrastructure_asset WHERE asset_tag=?),(SELECT id FROM app_user WHERE email=?))
                """,id,w.title,w.asset,user.getName());
        }
        changed(db.update("""
            UPDATE maintenance_task SET title=?,asset_id=(SELECT id FROM infrastructure_asset WHERE asset_tag=?),
            status=?,assignee=?,findings=?,version=version+1,updated_at=now(),
            completed_at=CASE WHEN ?='COMPLETED' THEN coalesce(completed_at,now()) END WHERE id=? AND version=?
            """,w.title.strip(),w.asset,status(w.status),w.owner(),w.findings,status(w.status),id,version));
    }

    private String status(String s) {
        return s.equals("Requires investigation") ? "INVESTIGATION_REQUIRED" : s.toUpperCase(Locale.ROOT).replace(' ','_');
    }
    private void changed(int rows) {
        if(rows!=1) throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public void conflict() {}
}

