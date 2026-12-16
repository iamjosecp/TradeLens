package com.tradelens.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI tradeLensOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("TradeLens API")
                        .description("International trade data and analytics API")
                        .version("1.0.0"));
    }
}