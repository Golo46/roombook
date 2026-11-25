package de.roombook.service;

import de.roombook.config.TimeConfig;
import de.roombook.domain.Room;
import de.roombook.repo.BookingRepository;
import de.roombook.repo.RoomRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** US-08: Auslastung je Raum, bezogen auf die buchbare Zeit (Mo–Fr, 08:00–20:00). */
@Service
public class ReportService {
    public static final long BOOKABLE_MINUTES_PER_DAY = 12 * 60;

    private final RoomRepository rooms;
    private final BookingRepository bookings;

    public ReportService(RoomRepository rooms, BookingRepository bookings) {
        this.rooms = rooms;
        this.bookings = bookings;
    }

    public record UtilizationRow(Long roomId, String room, String location, int capacity, boolean active,
                                 long bookedMinutes, long bookableMinutes, BigDecimal percent) { }

    public record UtilizationReport(LocalDate from, LocalDate to, int bookableDays, List<UtilizationRow> rows) { }

    @Transactional(readOnly = true)
    public UtilizationReport utilization(LocalDate from, LocalDate to) {
        if (from == null || to == null) throw new BusinessException("Bitte Beginn und Ende des Zeitraums angeben.");
        if (to.isBefore(from)) throw new BusinessException("Das Ende des Zeitraums liegt vor dem Beginn.");
        if (from.plusYears(2).isBefore(to)) throw new BusinessException("Der Zeitraum darf höchstens zwei Jahre umfassen.");

        int days = bookableDays(from, to);
        long bookable = days * BOOKABLE_MINUTES_PER_DAY;
        Instant f = from.atStartOfDay(TimeConfig.ZONE).toInstant();
        Instant t = to.plusDays(1).atStartOfDay(TimeConfig.ZONE).toInstant();

        Map<Long, Long> seconds = new HashMap<>();
        for (Object[] row : bookings.bookedSecondsPerRoom(f, t)) {
            seconds.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }
        List<UtilizationRow> rows = rooms.findAllOrdered().stream()
                .map(r -> row(r, seconds.getOrDefault(r.getId(), 0L) / 60, bookable))
                .toList();
        return new UtilizationReport(from, to, days, rows);
    }

    public String toCsv(UtilizationReport report) {
        StringBuilder sb = new StringBuilder();
        sb.append("Standort;Raum;Kapazität;Aktiv;Gebuchte Minuten;Buchbare Minuten;Auslastung %\r\n");
        for (UtilizationRow r : report.rows()) {
            sb.append(csv(r.location())).append(';')
              .append(csv(r.room())).append(';')
              .append(r.capacity()).append(';')
              .append(r.active() ? "ja" : "nein").append(';')
              .append(r.bookedMinutes()).append(';')
              .append(r.bookableMinutes()).append(';')
              .append(r.percent().toPlainString().replace('.', ',')).append("\r\n");
        }
        return sb.toString();
    }

    static int bookableDays(LocalDate from, LocalDate to) {
        int n = 0;
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            if (d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY) n++;
        }
        return n;
    }

    private static UtilizationRow row(Room r, long bookedMinutes, long bookable) {
        BigDecimal pct = bookable == 0 ? BigDecimal.ZERO.setScale(1)
                : BigDecimal.valueOf(bookedMinutes * 100L).divide(BigDecimal.valueOf(bookable), 1, RoundingMode.HALF_UP);
        return new UtilizationRow(r.getId(), r.getName(), r.getLocation().getName(), r.getCapacity(), r.isActive(),
                bookedMinutes, bookable, pct);
    }

    private static String csv(String s) {
        String v = s == null ? "" : s;
        // Schutz vor CSV-/Formel-Injection in Tabellenkalkulationen
        if (!v.isEmpty() && "=+-@".indexOf(v.charAt(0)) >= 0) v = "'" + v;
        if (v.contains(";") || v.contains("\"") || v.contains("\n") || v.contains("\r")) {
            v = "\"" + v.replace("\"", "\"\"") + "\"";
        }
        return v;
    }
}
