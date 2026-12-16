package com.tradelens.config;

import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http) throws Exception {

        http.authorizeHttpRequests(auth -> auth
                .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                .requestMatchers(HttpMethod.GET,"/swagger-ui/**",
                                                        "/swagger-ui.html",
                                                        "/v3/api-docs",
                                                        "/v3/api-docs/**",
                                                        "/v3/api-docs.yaml").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/countries/**",
                                                        "/api/v1/products/**",
                                                        "/api/v1/traders/**").permitAll()
                .anyRequest().denyAll()
        );

        return http.build();
    }
}