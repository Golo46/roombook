package de.roombook.web;

import de.roombook.config.TimeConfig;
import de.roombook.domain.Equipment;
import de.roombook.service.BookingRules;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/** Formatierungshilfen für Thymeleaf (Aufruf als ${@fmt...}). */
@Component("fmt")
public class Fmt {
    private static final Locale DE = Locale.GERMANY;
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd.MM.yyyy", DE);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm", DE);
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("EE, dd.MM.yyyy HH:mm", DE);

    public String date(Instant i) { return i == null ? "" : DATE.format(i.atZone(TimeConfig.ZONE)); }
    public String date(LocalDate d) { return d == null ? "" : DATE.format(d); }
    public String isoToDate(String iso) {
        try {
            return DATE.format(LocalDate.parse(iso));
        } catch (Exception e) {
            return iso;
        }
    }
    public String time(Instant i) { return i == null ? "" : TIME.format(i.atZone(TimeConfig.ZONE)); }
    public String dateTime(Instant i) { return i == null ? "" : DATE_TIME.format(i.atZone(TimeConfig.ZONE)); }
    public String isoDate(Instant i) { return i == null ? "" : i.atZone(TimeConfig.ZONE).toLocalDate().toString(); }
    public String weekday(LocalDate d) { return d.getDayOfWeek().getDisplayName(TextStyle.FULL, DE); }

    public String range(Instant start, Instant end) {
        return dateTime(start) + "–" + time(end) + " Uhr";
    }

    public String equipment(Set<Equipment> eq) {
        if (eq == null || eq.isEmpty()) return "–";
        return eq.stream().sorted().map(Equipment::getLabel).collect(Collectors.joining(", "));
    }

    /** Alle Zeitpunkte im 15-Minuten-Raster zwischen 08:00 und 20:00. */
    public List<String> timeSlots() {
        List<String> list = new ArrayList<>();
        for (LocalTime t = BookingRules.OPENING; !t.isAfter(BookingRules.CLOSING); t = t.plusMinutes(BookingRules.SLOT_MINUTES)) {
            list.add(TIME.format(t));
            if (t.equals(BookingRules.CLOSING)) break;
        }
        return list;
    }

    public Equipment[] allEquipment() { return Equipment.values(); }
}
