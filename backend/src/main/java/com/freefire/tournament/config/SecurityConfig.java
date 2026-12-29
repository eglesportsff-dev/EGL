package com.freefire.tournament.config;

import com.freefire.tournament.security.JwtAuthenticationFilter;
import com.freefire.tournament.security.UserPrincipalService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {
    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, JwtAuthenticationFilter jwtFilter,
            AuthenticationProvider authProvider) throws Exception {
        http.csrf(csrf -> csrf.disable())
                .cors(cors -> {
                })
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex.authenticationEntryPoint((request, response, authException) -> {
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType("application/json");
                    response.getWriter().write(
                            "{\"status\":401,\"error\":\"Session expired or unauthorized. Please logout and login again.\"}");
                }))
                .authenticationProvider(authProvider)
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/", "/ping", "/api/ping", "/actuator/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/refresh").authenticated()
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/matches", "/api/matches/*/players",
                                "/api/matches/lobby-rules", "/api/leaderboard",
                                "/api/leaderboard/state", "/api/leaderboard/player/**",
                                "/api/tournaments/updates", "/api/tournament/*/point-table",
                                "/api/players/active", "/api/players/*/screenshot",
                                "/api/push/vapid-public-key")
                        .permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/leaderboard/claim").hasRole("USER")
                        .requestMatchers(HttpMethod.POST, "/api/matches/create").hasRole("CONTROLLER")
                        .requestMatchers(HttpMethod.POST, "/api/matches/join").hasRole("USER")
                        .requestMatchers(HttpMethod.POST, "/api/matches/join-team").hasRole("USER")
                        .requestMatchers(HttpMethod.POST, "/api/matches/team/validate").hasRole("USER")
                        .requestMatchers(HttpMethod.GET, "/api/matches/upcoming").hasRole("USER")
                        .requestMatchers(HttpMethod.POST, "/api/matches/invite/accept")
                        .hasRole("USER")
                        .requestMatchers("/api/help/**").hasRole("USER")
                        .requestMatchers("/api/referrals/**").hasRole("USER")
                        .requestMatchers("/api/rewards/**").hasRole("USER")
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .requestMatchers("/api/master/**").hasRole("MASTER_CONTROLLER")
                        .requestMatchers("/api/controller/**").hasRole("CONTROLLER")
                        .requestMatchers("/api/collab/**").hasRole("INFLUENCER")
                        .anyRequest().authenticated())
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    AuthenticationProvider authenticationProvider(UserPrincipalService userDetailsService, PasswordEncoder encoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider();
        provider.setUserDetailsService(userDetailsService);
        provider.setPasswordEncoder(encoder);
        return provider;
    }

    @Bean
    AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of("*"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
