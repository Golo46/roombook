package de.roombook.service;

import de.roombook.config.TimeConfig;
import org.springframework.stereotype.Component;

import java.time.*;
import java.util.ArrayList;
import java.util.List;

/**
 * Zeitregeln für Buchungen nach US-04. Alle Angaben in Europe/Berlin; die Umrechnung in
 * {@link Instant} erfolgt über {@link ZonedDateTime}, wodurch Sommer-/Winterzeit korrekt
 * berücksichtigt wird.
 */
@Component
public class BookingRules {

    public static final LocalTime OPENING = LocalTime.of(8, 0);
    public static final LocalTime CLOSING = LocalTime.of(20, 0);
    public static final int SLOT_MINUTES = 15;
    public static final int MIN_DURATION_MINUTES = 15;
    public static final int MAX_DURATION_MINUTES = 240;
    public static final int MAX_DAYS_IN_ADVANCE = 60;
    public static final int MAX_FUTURE_BOOKINGS = 10;
    public static final Duration CHANGE_DEADLINE = Duration.ofHours(1);
    public static final int TITLE_MIN = 3;
    public static final int TITLE_MAX = 100;

    private final ZoneId zone = TimeConfig.ZONE;

    public record Slot(Instant start, Instant end) { }

    /** Prüft Datum und Uhrzeiten und liefert den Zeitraum als Instants. */
    public Slot validateSlot(LocalDate date, LocalTime start, LocalTime end, Instant now) {
        List<String> errors = new ArrayList<>();
        if (date == null) errors.add("Bitte ein Datum angeben.");
        if (start == null) errors.add("Bitte eine Beginnzeit angeben.");
        if (end == null) errors.add("Bitte eine Endzeit angeben.");
        if (!errors.isEmpty()) throw new BusinessException(errors);

        DayOfWeek dow = date.getDayOfWeek();
        if (dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY) {
            errors.add("Buchungen sind nur von Montag bis Freitag möglich.");
        }
        if (!onGrid(start) || !onGrid(end)) {
            errors.add("Beginn und Ende müssen im 15-Minuten-Raster liegen (z. B. 09:00, 09:15, 09:30).");
        }
        if (start.isBefore(OPENING) || end.isAfter(CLOSING) || end.equals(LocalTime.MIDNIGHT)) {
            errors.add("Buchbar ist nur der Zeitraum von 08:00 bis 20:00 Uhr.");
        }
        if (!end.isAfter(start)) {
            errors.add("Das Ende muss nach dem Beginn liegen.");
        } else {
            long minutes = Duration.between(start, end).toMinutes();
            if (minutes < MIN_DURATION_MINUTES) {
                errors.add("Eine Buchung dauert mindestens 15 Minuten.");
            }
            if (minutes > MAX_DURATION_MINUTES) {
                errors.add("Eine Buchung darf höchstens 4 Stunden dauern.");
            }
        }
        Instant startInstant = toInstant(date, start);
        Instant endInstant = toInstant(date, end);
        if (startInstant.isBefore(nextQuarterHour(now))) {
            errors.add("Gebucht werden kann frühestens ab der nächsten vollen Viertelstunde.");
        }
        LocalDate today = LocalDate.ofInstant(now, zone);
        if (date.isAfter(today.plusDays(MAX_DAYS_IN_ADVANCE))) {
            errors.add("Gebucht werden kann höchstens 60 Tage im Voraus.");
        }
        if (!errors.isEmpty()) throw new BusinessException(errors);
        return new Slot(startInstant, endInstant);
    }

    public void validateTitleAndParticipants(String title, Integer participants, int capacity) {
        List<String> errors = new ArrayList<>();
        String t = title == null ? "" : title.strip();
        if (t.length() < TITLE_MIN || t.length() > TITLE_MAX) {
            errors.add("Der Titel muss zwischen 3 und 100 Zeichen lang sein.");
        }
        if (participants == null || participants < 1) {
            errors.add("Bitte eine Teilnehmerzahl von mindestens 1 angeben.");
        } else if (participants > capacity) {
            errors.add("Die Teilnehmerzahl (" + participants + ") überschreitet die Kapazität des Raums ("
                    + capacity + " Personen).");
        }
        if (!errors.isEmpty()) throw new BusinessException(errors);
    }

    /** Ändern und Stornieren ist bis eine Stunde vor Beginn möglich (US-05). */
    public boolean isChangeable(Instant bookingStart, Instant now) {
        return !now.isAfter(bookingStart.minus(CHANGE_DEADLINE));
    }

    public Instant nextQuarterHour(Instant now) {
        long quarter = SLOT_MINUTES * 60L;
        long seconds = now.getEpochSecond();
        boolean exact = seconds % quarter == 0 && now.getNano() == 0;
        // Europe/Berlin hat ganzstündige UTC-Offsets, daher fallen Viertelstunden in UTC und lokal zusammen.
        long ceil = exact ? seconds : (Math.floorDiv(seconds, quarter) + 1) * quarter;
        return Instant.ofEpochSecond(ceil);
    }

    public Instant toInstant(LocalDate date, LocalTime time) {
        return ZonedDateTime.of(date, time, zone).toInstant();
    }

    private static boolean onGrid(LocalTime t) {
        return t.getSecond() == 0 && t.getNano() == 0 && t.getMinute() % SLOT_MINUTES == 0;
    }
}
