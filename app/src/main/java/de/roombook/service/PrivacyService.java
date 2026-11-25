package de.roombook.service;

import de.roombook.config.TimeConfig;
import de.roombook.domain.AppUser;
import de.roombook.domain.Booking;
import de.roombook.repo.BookingRepository;
import de.roombook.repo.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** US-09: Anonymisierung nach zwölf Monaten und Datenauskunft (Art. 15/20 DSGVO). */
@Service
public class PrivacyService {
    private static final Logger log = LoggerFactory.getLogger(PrivacyService.class);

    private final BookingRepository bookings;
    private final UserRepository users;
    private final Clock clock;

    public PrivacyService(BookingRepository bookings, UserRepository users, Clock clock) {
        this.bookings = bookings;
        this.users = users;
        this.clock = clock;
    }

    public Instant anonymizationCutoff() {
        return ZonedDateTime.now(clock.withZone(TimeConfig.ZONE)).minusMonths(12).toInstant();
    }

    /** Läuft beim Start und danach stündlich. */
    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "0 5 * * * *", zone = "Europe/Berlin")
    @Transactional
    public int anonymizeOldBookings() {
        int n = bookings.anonymizeEndedBefore(anonymizationCutoff());
        if (n > 0) log.info("{} Buchungen anonymisiert (Ende älter als 12 Monate).", n);
        return n;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> exportUserData(Long userId) {
        AppUser u = users.findById(userId).orElseThrow(() -> new NotFoundException("Benutzerkonto nicht gefunden."));
        Map<String, Object> profile = new LinkedHashMap<>();
        profile.put("id", u.getId());
        profile.put("email", u.getEmail());
        profile.put("name", u.getDisplayName());
        profile.put("rolle", u.getRole().getLabel());
        profile.put("aktiv", u.isActive());
        profile.put("angelegtAm", u.getCreatedAt());
        profile.put("passwortaenderungErforderlich", u.isMustChangePassword());
        profile.put("hinweisPasswort", "Das Passwort wird ausschließlich als bcrypt-Hash gespeichert und nicht exportiert.");

        List<Map<String, Object>> list = bookings.findAllOfUser(userId).stream().map(PrivacyService::bookingMap).toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("exportiertAm", Instant.now(clock));
        result.put("zeitzone", TimeConfig.ZONE.getId());
        result.put("benutzerkonto", profile);
        result.put("buchungen", list);
        result.put("hinweis", "Buchungen werden zwölf Monate nach ihrem Ende anonymisiert und sind dann nicht mehr "
                + "Ihrer Person zugeordnet.");
        return result;
    }

    private static Map<String, Object> bookingMap(Booking b) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", b.getId());
        m.put("raum", b.getRoom().getName());
        m.put("standort", b.getRoom().getLocation().getName());
        m.put("titel", b.getTitle());
        m.put("teilnehmerzahl", b.getParticipants());
        m.put("beginn", b.getStartTime().atZone(TimeConfig.ZONE).toOffsetDateTime());
        m.put("ende", b.getEndTime().atZone(TimeConfig.ZONE).toOffsetDateTime());
        m.put("status", b.isActive() ? "aktiv" : "storniert");
        m.put("stornogrund", b.getCancelReason() == null ? null : b.getCancelReason().getLabel());
        m.put("angelegtAm", b.getCreatedAt());
        m.put("geaendertAm", b.getUpdatedAt());
        return m;
    }
}
