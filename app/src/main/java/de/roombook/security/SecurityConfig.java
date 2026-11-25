package de.roombook.security;

import de.roombook.repo.UserRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        // US-01: Passwörter ausschließlich als bcrypt-Hash
        return new BCryptPasswordEncoder(10);
    }

    /** REST-API: zustandslos mit HTTP Basic (gleiche Konten, gleiche Sperrlogik). */
    @Bean
    @Order(1)
    public SecurityFilterChain apiChain(HttpSecurity http, UserRepository users) throws Exception {
        http.securityMatcher("/api/**")
            .csrf(c -> c.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/api/users/**").hasRole("ADMIN")
                .requestMatchers("/api/reports/**", "/api/manage/**").hasRole("FACILITY")
                .anyRequest().authenticated())
            .httpBasic(b -> b.realmName("RoomBook").authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
            .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
            .addFilterAfter(new AccountStateFilter(users), BasicAuthenticationFilter.class);
        return http.build();
    }

    /** Web-Oberfläche: Formular-Login mit Sitzung (30 Minuten Inaktivität, siehe application.yml). */
    @Bean
    @Order(2)
    public SecurityFilterChain webChain(HttpSecurity http, UserRepository users) throws Exception {
        http.authorizeHttpRequests(a -> a
                .requestMatchers("/login", "/css/**", "/favicon.ico", "/error",
                        "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html", "/actuator/health").permitAll()
                .requestMatchers("/admin/**").hasRole("ADMIN")
                .requestMatchers("/manage/**", "/reports/**").hasRole("FACILITY")
                .anyRequest().authenticated())
            .formLogin(f -> f
                .loginPage("/login")
                .usernameParameter("email")
                .passwordParameter("password")
                .defaultSuccessUrl("/", true)
                .failureHandler((req, res, ex) -> {
                    String reason = ex instanceof LockedException ? "locked"
                            : ex instanceof DisabledException ? "disabled" : "error";
                    res.sendRedirect(req.getContextPath() + "/login?" + reason);
                }))
            .logout(l -> l.logoutUrl("/logout").logoutSuccessUrl("/login?logout")
                .invalidateHttpSession(true).deleteCookies("JSESSIONID"))
            .sessionManagement(s -> s.sessionFixation(f -> f.changeSessionId())
                .invalidSessionUrl("/login?timeout"))
            .headers(h -> h
                .contentSecurityPolicy(c -> c.policyDirectives(
                        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'"))
                .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.SAME_ORIGIN)))
            .addFilterAfter(new AccountStateFilter(users), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
