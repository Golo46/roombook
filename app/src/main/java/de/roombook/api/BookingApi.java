package de.roombook.api;

import de.roombook.api.ApiDtos.*;
import de.roombook.domain.Booking;
import de.roombook.domain.Role;
import de.roombook.security.AppUserPrincipal;
import de.roombook.service.BookingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
@Tag(name = "Buchungen", description = "Eigene Buchungen anlegen, ändern, stornieren; Gesamtübersicht für Facility Management")
public class BookingApi {
    private final BookingService bookingService;

    public BookingApi(BookingService bookingService) { this.bookingService = bookingService; }

    @GetMapping("/bookings")
    @Operation(summary = "Eigene Buchungen, getrennt nach künftig und vergangen (US-05)")
    public MyBookingsDto mine(@AuthenticationPrincipal AppUserPrincipal me) {
        BookingService.MyBookings my = bookingService.myBookings(me.getId());
        return new MyBookingsDto(my.upcoming().stream().map(BookingDto::of).toList(),
                my.past().stream().map(BookingDto::of).toList());
    }

    @GetMapping("/bookings/{id}")
    @Operation(summary = "Einzelne Buchung", description = "Nur eigene Buchungen; Facility Management sieht alle.")
    public BookingDto get(@AuthenticationPrincipal AppUserPrincipal me, @PathVariable Long id) {
        Booking b = me.getRole() == Role.FACILITY ? bookingService.getAny(id) : bookingService.getOwn(me.getId(), id);
        return BookingDto.of(b);
    }

    @PostMapping("/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Raum buchen (US-04)",
            description = "Mo–Fr 08:00–20:00 im 15-Minuten-Raster, 15 Minuten bis 4 Stunden, frühestens ab der nächsten "
                    + "vollen Viertelstunde, höchstens 60 Tage im Voraus. 409 bei Überschneidung.")
    public BookingDto create(@AuthenticationPrincipal AppUserPrincipal me, @RequestBody BookingInput in) {
        return BookingDto.of(bookingService.create(me.getId(), in.toRequest(in.roomId())));
    }

    @PutMapping("/bookings/{id}")
    @Operation(summary = "Eigene Buchung ändern (bis 1 Stunde vor Beginn)")
    public BookingDto update(@AuthenticationPrincipal AppUserPrincipal me, @PathVariable Long id, @RequestBody BookingInput in) {
        return BookingDto.of(bookingService.update(me.getId(), id, in.toRequest(null)));
    }

    @DeleteMapping("/bookings/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Eigene Buchung stornieren (bis 1 Stunde vor Beginn)")
    public void cancel(@AuthenticationPrincipal AppUserPrincipal me, @PathVariable Long id) {
        bookingService.cancel(me.getId(), id);
    }

    @GetMapping("/manage/bookings")
    @PreAuthorize("hasRole('FACILITY')")
    @Operation(summary = "Alle Buchungen in einem Zeitraum (Facility Management)")
    public List<BookingDto> all(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                @RequestParam(required = false) Long roomId) {
        return bookingService.allBookings(from, to, roomId).stream().map(BookingDto::of).toList();
    }
}
