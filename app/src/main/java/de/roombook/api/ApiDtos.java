package de.roombook.api;

import de.roombook.config.TimeConfig;
import de.roombook.domain.*;
import de.roombook.service.BookingService;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;

/** Datentransferobjekte der REST-API. Zeiten werden mit Offset in Europe/Berlin ausgegeben. */
public final class ApiDtos {
    private ApiDtos() { }

    static OffsetDateTime berlin(Instant i) { return i == null ? null : i.atZone(TimeConfig.ZONE).toOffsetDateTime(); }

    public record LocationDto(Long id, String name) {
        static LocationDto of(Location l) { return new LocationDto(l.getId(), l.getName()); }
    }

    public record RoomDto(Long id, String name, LocationDto location, int capacity, Set<Equipment> equipment,
                          boolean accessible, boolean active) {
        static RoomDto of(Room r) {
            return new RoomDto(r.getId(), r.getName(), LocationDto.of(r.getLocation()), r.getCapacity(),
                    r.getEquipment(), r.isAccessible(), r.isActive());
        }
    }

    public record RoomInput(
            @Schema(example = "N-120") String name,
            @Schema(example = "1") Long locationId,
            @Schema(example = "8", minimum = "1", maximum = "200") Integer capacity,
            Set<Equipment> equipment,
            Boolean accessible) { }

    public record BookingInput(
            @Schema(description = "Nur beim Anlegen; beim Ändern wird der Raum beibehalten.", example = "1") Long roomId,
            @Schema(example = "2026-12-01") LocalDate date,
            @Schema(type = "string", example = "09:00", description = "HH:mm, Europe/Berlin") LocalTime start,
            @Schema(type = "string", example = "10:30", description = "HH:mm, Europe/Berlin") LocalTime end,
            @Schema(example = "Sprint-Planung") String title,
            @Schema(example = "6") Integer participants) {
        BookingService.BookingRequest toRequest(Long room) {
            return new BookingService.BookingRequest(room, date, start, end, title, participants);
        }
    }

    public record BookingDto(Long id, RoomDto room, String title, int participants, OffsetDateTime start,
                             OffsetDateTime end, BookingStatus status, CancelReason cancelReason,
                             String bookedByEmail, String bookedByName, boolean anonymized) {
        static BookingDto of(Booking b) {
            return new BookingDto(b.getId(), RoomDto.of(b.getRoom()), b.getTitle(), b.getParticipants(),
                    berlin(b.getStartTime()), berlin(b.getEndTime()), b.getStatus(), b.getCancelReason(),
                    b.getUser() == null ? null : b.getUser().getEmail(),
                    b.getUser() == null ? null : b.getUser().getDisplayName(), b.isAnonymized());
        }
    }

    public record MyBookingsDto(List<BookingDto> upcoming, List<BookingDto> past) { }

    @Schema(description = "Eintrag der Wochenansicht. Für Mitarbeitende sind bei fremden Buchungen nur Zeiten und \"belegt\" sichtbar.")
    public record WeekEntryDto(Long bookingId, OffsetDateTime start, OffsetDateTime end, boolean own, String label,
                               String title, String bookedBy, Integer participants) {
        static WeekEntryDto of(BookingService.WeekEntry e) {
            String label = e.title() != null ? e.title() : "belegt";
            return new WeekEntryDto(e.bookingId(), berlin(e.start()), berlin(e.end()), e.own(), label,
                    e.title(), e.bookedBy(), e.participants());
        }
    }

    public record WeekDayDto(LocalDate date, List<WeekEntryDto> bookings) { }

    public record WeekDto(RoomDto room, LocalDate monday, List<WeekDayDto> days) {
        static WeekDto of(BookingService.WeekView w) {
            return new WeekDto(RoomDto.of(w.room()), w.monday(), w.days().stream()
                    .map(d -> new WeekDayDto(d.date(), d.entries().stream().map(WeekEntryDto::of).toList()))
                    .toList());
        }
    }

    public record UserDto(Long id, String email, String displayName, Role role, boolean active,
                          boolean mustChangePassword, OffsetDateTime temporarilyLockedUntil) {
        static UserDto of(AppUser u) {
            Instant lu = u.getLockedUntil() != null && u.getLockedUntil().isAfter(Instant.now()) ? u.getLockedUntil() : null;
            return new UserDto(u.getId(), u.getEmail(), u.getDisplayName(), u.getRole(), u.isActive(),
                    u.isMustChangePassword(), berlin(lu));
        }
    }

    public record UserCreateInput(@Schema(example = "neu@roombook.local") String email,
                                  @Schema(example = "Nina Neu") String displayName, Role role) { }

    public record UserUpdateInput(String displayName, Role role) { }

    public record UserCreatedDto(UserDto user, String initialPassword) { }

    public record PasswordInput(String currentPassword, String newPassword, String confirmPassword) { }

    public record ErrorDto(int status, String message, List<String> errors) { }
}
