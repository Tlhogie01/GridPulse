package ai.gridpulse.api.auth;

import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/reports")
class ResidentReports {
    private final JdbcTemplate db;
    ResidentReports(JdbcTemplate db){this.db=db;}
    record Submission(@NotBlank @Size(max=180) String location,@NotBlank @Size(max=1200) String description,
                      @Size(max=683000) String image, @DecimalMin("-90") @DecimalMax("90") Double latitude, @DecimalMin("-180") @DecimalMax("180") Double longitude){}
    record Update(@NotBlank @Pattern(regexp="Submitted|Under investigation|Inspection scheduled|Resolved") String status,
                  @NotBlank @Size(max=800) String note,@NotNull @Size(max=100) String asset){}
    @GetMapping(produces="application/json")
    String list(Authentication auth){
        boolean canViewAll=auth.getAuthorities().stream().anyMatch(a->Set.of("ROLE_MAINTENANCE_ENGINEER","ROLE_ADMIN").contains(a.getAuthority()));
        return db.queryForObject("""
            select coalesce(json_agg(r order by created_at desc),'[]')::text from
            (select id,location,description,image,asset,history,latitude,longitude,created_at from resident_report
             where ? or owner_id=(select id from app_user where email=?)) r
            """,String.class,canViewAll,auth.getName());
    }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    Map<String,UUID> submit(@Valid @RequestBody Submission s,Authentication auth){
        if(s.image()!=null && !(s.image().startsWith("data:image/png;base64,iVBORw0KGgo") || s.image().startsWith("data:image/jpeg;base64,/9j/")))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        if ((s.latitude()==null)!=(s.longitude()==null)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        UUID id=UUID.randomUUID();
        db.update("""
          insert into resident_report(id,owner_id,location,description,image,latitude,longitude,asset,history)
          select ?,id,?,?,?,?,?,coalesce((select asset_tag from infrastructure_asset where ?::double precision is not null and asset_type='TRANSFORMER' and latitude is not null and longitude is not null order by acos(least(1.0,greatest(-1.0,sin(radians(?::double precision))*sin(radians(latitude::double precision))+cos(radians(?::double precision))*cos(radians(latitude::double precision))*cos(radians(longitude::double precision-?::double precision))))) limit 1),''),jsonb_build_array(jsonb_build_object('status','Submitted','note','Report received.','time',?::bigint))
          from app_user where email=?
          """,id,s.location().strip(),s.description().strip(),s.image(),s.latitude(),s.longitude(),s.latitude(),s.latitude(),s.latitude(),s.longitude(),System.currentTimeMillis(),auth.getName());
        return Map.of("id",id);
    }
    @GetMapping("/warnings")
    List<Map<String,Object>> warnings(Authentication auth) {
        return db.queryForList("""
          SELECT DISTINCT a.asset_tag id,a.name,m.loading_percent loading,m.observed_at,
            round((6371 * acos(least(1.0,greatest(-1.0,
              sin(radians(r.latitude::double precision))*sin(radians(a.latitude::double precision))+
              cos(radians(r.latitude::double precision))*cos(radians(a.latitude::double precision))*
              cos(radians(a.longitude::double precision-r.longitude::double precision))))))::numeric,1) distance_km
          FROM resident_report r JOIN infrastructure_asset a ON a.asset_type='TRANSFORMER'
          JOIN LATERAL (SELECT loading_percent,observed_at FROM operational_measurement
            WHERE asset_id=a.id AND source IN ('ENGINEER','SENSOR') ORDER BY observed_at DESC LIMIT 1) m ON true
          WHERE r.owner_id=(SELECT id FROM app_user WHERE email=?) AND r.latitude IS NOT NULL
            AND a.latitude IS NOT NULL AND a.longitude IS NOT NULL
            AND m.observed_at >= now()-interval '24 hours' AND m.loading_percent>=90
            AND (6371 * acos(least(1.0,greatest(-1.0,
              sin(radians(r.latitude::double precision))*sin(radians(a.latitude::double precision))+
              cos(radians(r.latitude::double precision))*cos(radians(a.latitude::double precision))*
              cos(radians(a.longitude::double precision-r.longitude::double precision)))))) <= 2
          ORDER BY distance_km
          """,auth.getName());
    }    @PatchMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    void update(@PathVariable UUID id,@Valid @RequestBody Update u){
        int changed=db.update("""
          update resident_report set asset=?,history=history || jsonb_build_array(jsonb_build_object(
          'status',?::text,'note',?::text,'time',?::bigint)) where id=?
          """,u.asset(),u.status(),u.note().strip(),System.currentTimeMillis(),id);
        if(changed==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}





