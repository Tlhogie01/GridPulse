package ai.gridpulse.api.auth;

import javax.sql.DataSource;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.password.*;
import org.springframework.security.provisioning.JdbcUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.http.HttpMethod;

@Configuration
class SecurityConfig {
    @Bean PasswordEncoder passwords() { return Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8(); }

    @Bean JdbcUserDetailsManager users(DataSource db) {
        var users = new JdbcUserDetailsManager(db);
        users.setUsersByUsernameQuery("select email,password_hash,active from app_user where lower(email)=lower(trim(?))");
        users.setAuthoritiesByUsernameQuery("select u.email, 'ROLE_' || r.name from app_user u join user_role ur on ur.user_id=u.id join app_role r on r.id=ur.role_id where u.email=?");
        return users;
    }

    @Bean SecurityFilterChain api(HttpSecurity http, org.springframework.jdbc.core.JdbcTemplate db) throws Exception {
        return http
            .sessionManagement(s -> s.sessionFixation(f -> f.newSession()))
            .csrf(c -> c.csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()).ignoringRequestMatchers("/api/sensor/readings"))
            .authorizeHttpRequests(a -> a
                .requestMatchers(HttpMethod.GET,"/","/index.html","/assets/**","/favicon.ico").permitAll()
                .requestMatchers("/api/health","/actuator/health","/api/auth/csrf","/api/auth/register","/api/auth/forgot-password","/api/auth/reset-password","/api/auth/login","/error").permitAll()
                .requestMatchers(HttpMethod.POST,"/api/sensor/readings").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/auth/me").authenticated()
                .requestMatchers(HttpMethod.POST,"/api/reports").hasRole("CONSUMER")
                .requestMatchers(HttpMethod.PATCH,"/api/reports/*").hasRole("MAINTENANCE_ENGINEER")
                .requestMatchers(HttpMethod.GET,"/api/reports/warnings").hasRole("CONSUMER")
                .requestMatchers(HttpMethod.GET,"/api/reports").hasAnyRole("CONSUMER","MAINTENANCE_ENGINEER","ADMIN")
                .requestMatchers("/api/operations/reading").hasRole("MAINTENANCE_ENGINEER")
                .requestMatchers("/api/operations","/api/operations/**").hasAnyRole("MAINTENANCE_ENGINEER","ADMIN")
                .anyRequest().denyAll())
             .addFilterBefore(new org.springframework.web.filter.OncePerRequestFilter() {
                @Override protected void doFilterInternal(jakarta.servlet.http.HttpServletRequest req,jakarta.servlet.http.HttpServletResponse res,jakarta.servlet.FilterChain chain) throws jakarta.servlet.ServletException,java.io.IOException {
                    var auth=org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
                    if(auth!=null && !(auth instanceof org.springframework.security.authentication.AnonymousAuthenticationToken)
                        && !Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from app_user where email=? and active and (password_reset_at is null or password_reset_at < to_timestamp(? / 1000.0)))",Boolean.class,auth.getName(),req.getSession().getCreationTime()))){
                        if(req.getSession(false)!=null)req.getSession(false).invalidate();
                        org.springframework.security.core.context.SecurityContextHolder.clearContext();
                        res.setStatus(401);
                        return;
                    }
                    chain.doFilter(req,res);
                }
            },org.springframework.security.web.access.intercept.AuthorizationFilter.class)
            .requestCache(c -> c.disable())
            .exceptionHandling(e -> e.authenticationEntryPoint((req,res,ex)->res.setStatus(401)))
            .formLogin(f -> f.loginProcessingUrl("/api/auth/login").usernameParameter("email")
                .successHandler((req,res,auth)->res.setStatus(204))
                .failureHandler((req,res,ex)->res.setStatus(401)))
            .logout(l -> l.logoutUrl("/api/auth/logout").invalidateHttpSession(true).deleteCookies("JSESSIONID")
                .logoutSuccessHandler((req,res,auth)->res.setStatus(204)))
            .build();
    }
}







