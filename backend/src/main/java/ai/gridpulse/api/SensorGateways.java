package ai.gridpulse.api;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.Duration;
import java.sql.Timestamp;
import java.math.BigDecimal;
import java.util.*;
import java.nio.charset.StandardCharsets;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class SensorGateways {
    @org.springframework.beans.factory.annotation.Value("${GRIDPULSE_SENSOR_ALLOW_INSECURE:false}") boolean allowInsecure;
    private final JdbcTemplate db;
    SensorGateways(JdbcTemplate db) {this.db=db;}

    record Provision(@NotBlank @Size(max=160) String name,@NotBlank @Size(max=100) String asset,boolean simulated){}
    @PostMapping("/api/admin/gateways")
    @Transactional
    Map<String,String> create(@Valid @RequestBody Provision p) {
        UUID id=UUID.randomUUID();
        byte[] secret=new byte[32]; new SecureRandom().nextBytes(secret);
        String token=HexFormat.of().formatHex(secret);
        int n=db.update("""
            INSERT INTO sensor_gateway(id,asset_id,name,token_hash,simulated)
            SELECT ?,id,?,?,? FROM infrastructure_asset WHERE asset_tag=? AND asset_type='TRANSFORMER'
            """,id,p.name().strip(),digest(token),p.simulated(),p.asset());
        if(n!=1) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return Map.of("id",id.toString(),"token",token);
    }
    @GetMapping("/api/admin/gateways")
    List<Map<String,Object>> list(){
        return db.queryForList("""
          SELECT g.id,g.name,a.asset_tag asset,g.active,g.simulated,g.created_at,m.loading_percent load,m.oil_c temp,m.observed_at observed
          FROM sensor_gateway g JOIN infrastructure_asset a ON a.id=g.asset_id LEFT JOIN LATERAL (SELECT loading_percent,oil_c,observed_at FROM operational_measurement WHERE gateway_id=g.id ORDER BY observed_at DESC LIMIT 1) m ON true ORDER BY g.created_at DESC
          """);
    }
    @DeleteMapping("/api/admin/gateways/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void revoke(@PathVariable UUID id){
        if(db.update("UPDATE sensor_gateway SET active=false WHERE id=?",id)!=1)
          throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    record Measurement(@NotNull UUID messageId,@NotNull Instant observed,
      @NotNull @PositiveOrZero @Digits(integer=5,fraction=3) BigDecimal load,
      @NotNull @DecimalMin("-273.15") @Digits(integer=3,fraction=3) BigDecimal temp) {}

    @PostMapping("/api/sensor/readings")
    @Transactional
    Map<String,String> receive(@RequestHeader(value="Authorization",required=false) String authorization,
                               @Valid @RequestBody Measurement r, jakarta.servlet.http.HttpServletRequest request) {
        if(!request.isSecure() && !allowInsecure) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if(authorization==null || !authorization.matches("Bearer [0-9a-f]{64}"))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        var devices=db.queryForList("""
          SELECT id,asset_id,simulated FROM sensor_gateway WHERE token_hash=? AND active
          """,digest(authorization.substring(7)));
        if(devices.isEmpty()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        var device=devices.get(0);
        UUID gateway=(UUID)device.get("id"), asset=(UUID)device.get("asset_id");
        Instant observed=r.observed().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        db.queryForObject("SELECT id FROM infrastructure_asset WHERE id=? FOR UPDATE",UUID.class,asset);
        var existing=db.queryForList("SELECT observed_at,loading_percent,oil_c FROM operational_measurement WHERE gateway_id=? AND message_id=?",gateway,r.messageId());
        if(!existing.isEmpty()){
            var e=existing.get(0);
            if(!((Timestamp)e.get("observed_at")).toInstant().equals(observed)
              || ((BigDecimal)e.get("loading_percent")).compareTo(r.load())!=0
              || ((BigDecimal)e.get("oil_c")).compareTo(r.temp())!=0)
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            return Map.of("status","already_received");
        }
        Instant now=Instant.now();
        if(r.observed().isAfter(now.plusSeconds(30)) || r.observed().isBefore(now.minus(Duration.ofMinutes(10))))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        boolean simulated=(Boolean)device.get("simulated");
        db.update("""
          INSERT INTO operational_measurement(id,asset_id,observed_at,loading_percent,oil_c,source,gateway_id,message_id)
          VALUES(gen_random_uuid(),?,?,?,?,?,?,?)
          """,asset,Timestamp.from(observed),r.load(),r.temp(),simulated?"SIMULATED":"SENSOR",gateway,r.messageId());
        if(!simulated && !db.queryForObject("""
          SELECT EXISTS(SELECT 1 FROM operational_measurement WHERE asset_id=? AND source IN ('ENGINEER','SENSOR') AND observed_at>?)
          """,Boolean.class,asset,Timestamp.from(observed))) {
            if(r.load().doubleValue()>=90) warn(asset,"LOADING","High loading",r.load()+"% at "+r.observed());
            if(r.temp().doubleValue()>=85) warn(asset,"OIL_TEMP","High oil temperature",r.temp()+" °C at "+r.observed());
        }
        return Map.of("status","accepted");
    }
    private void warn(UUID asset,String category,String title,String description){
        db.update("""
          INSERT INTO alert(id,asset_id,severity,category,title,description)
          SELECT gen_random_uuid(),?,'HIGH',?,?,? WHERE NOT EXISTS
           (SELECT 1 FROM alert WHERE asset_id=? AND category=? AND status NOT IN ('RESOLVED','DISMISSED'))
          """,asset,category,title,description,asset,category);
    }
    private String digest(String value){
      try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.US_ASCII)));}
      catch(Exception ex){throw new IllegalStateException(ex);}
    }
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    void conflict(){}
}



