package de.roombook.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {
    @Bean
    public OpenAPI roomBookOpenApi() {
        return new OpenAPI()
                .info(new Info().title("RoomBook REST-API").version("1.0")
                        .description("Buchung von Besprechungsräumen. Authentifizierung per HTTP Basic "
                                + "(E-Mail-Adresse und Passwort). Alle Zeiten gelten in Europe/Berlin."))
                .components(new Components().addSecuritySchemes("basicAuth",
                        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("basic")))
                .addSecurityItem(new SecurityRequirement().addList("basicAuth"));
    }
}
