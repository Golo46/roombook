package de.roombook.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

@Configuration
public class TimeConfig {

    /** Alle fachlichen Zeiten gelten in Europe/Berlin (US-04). */
    public static final ZoneId ZONE = ZoneId.of("Europe/Berlin");

    @Bean
    public Clock clock() {
        return Clock.system(ZONE);
    }
}
