package de.roombook.api;

import de.roombook.api.ApiDtos.*;
import de.roombook.domain.Equipment;
import de.roombook.security.AppUserPrincipal;
import de.roombook.service.BookingService;
import de.roombook.service.RoomService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api")
@Tag(name = "Räume", description = "Standorte, Räume, Suche und Wochenbelegung")
public class RoomApi {
    private final RoomService roomService;
    private final BookingService bookingService;

    public RoomApi(RoomService roomService, BookingService bookingService) {
        this.roomService = roomService;
        this.bookingService = bookingService;
    }

    @GetMapping("/locations")
    @Operation(summary = "Alle Standorte")
    public List<LocationDto> locations() {
        return roomService.locations().stream().map(LocationDto::of).toList();
    }

    @GetMapping("/rooms")
    @Operation(summary = "Räume auflisten", description = "Aktive Räume; Facility Management kann mit includeInactive=true auch deaktivierte Räume abrufen.")
    public List<RoomDto> rooms(@AuthenticationPrincipal AppUserPrincipal me,
                               @RequestParam(defaultValue = "false") boolean includeInactive) {
        boolean all = includeInactive && me.getRole() == de.roombook.domain.Role.FACILITY;
        return (all ? roomService.all() : roomService.active()).stream().map(RoomDto::of).toList();
    }

    @GetMapping("/rooms/{id}")
    @Operation(summary = "Einzelnen Raum abrufen")
    public RoomDto room(@PathVariable Long id) {
        return RoomDto.of(roomService.get(id));
    }

    @GetMapping("/rooms/search")
    @Operation(summary = "Freie Räume suchen (US-03)",
            description = "Liefert aktive Räume, die im gesamten Zeitraum frei sind, aufsteigend nach Kapazität sortiert.")
    public List<RoomDto> search(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam @DateTimeFormat(pattern = "HH:mm") @Parameter(example = "09:00") LocalTime start,
            @RequestParam @DateTimeFormat(pattern = "HH:mm") @Parameter(example = "10:00") LocalTime end,
            @RequestParam(required = false) Long locationId,
            @RequestParam(required = false) Integer minCapacity,
            @RequestParam(required = false) Set<Equipment> equipment,
            @RequestParam(required = false) Boolean accessible) {
        return roomService.search(new RoomService.SearchCriteria(date, start, end, locationId, minCapacity, equipment, accessible))
                .stream().map(RoomDto::of).toList();
    }

    @GetMapping("/rooms/{id}/week")
    @Operation(summary = "Wochenbelegung Mo–Fr (US-06)",
            description = "Mitarbeitende sehen bei fremden Buchungen nur „belegt“; Facility Management sieht Titel, Person und Teilnehmerzahl.")
    public WeekDto week(@AuthenticationPrincipal AppUserPrincipal me, @PathVariable Long id,
                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return WeekDto.of(bookingService.week(id, date, me.getId(), me.getRole()));
    }

    @PostMapping("/rooms")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('FACILITY')")
    @Operation(summary = "Raum anlegen (Facility Management)")
    public RoomDto create(@RequestBody RoomInput in) {
        return RoomDto.of(roomService.create(toData(in)));
    }

    @PutMapping("/rooms/{id}")
    @PreAuthorize("hasRole('FACILITY')")
    @Operation(summary = "Raum bearbeiten (Facility Management)")
    public RoomDto update(@PathVariable Long id, @RequestBody RoomInput in) {
        return RoomDto.of(roomService.update(id, toData(in)));
    }

    @PostMapping("/rooms/{id}/deactivate")
    @PreAuthorize("hasRole('FACILITY')")
    @Operation(summary = "Raum deaktivieren (storniert alle künftigen Buchungen)")
    public Map<String, Object> deactivate(@PathVariable Long id) {
        int n = roomService.deactivate(id);
        return Map.of("roomId", id, "cancelledBookings", n);
    }

    @PostMapping("/rooms/{id}/activate")
    @PreAuthorize("hasRole('FACILITY')")
    @Operation(summary = "Raum wieder aktivieren")
    public RoomDto activate(@PathVariable Long id) {
        roomService.activate(id);
        return RoomDto.of(roomService.get(id));
    }

    private static RoomService.RoomData toData(RoomInput in) {
        return new RoomService.RoomData(in.name(), in.locationId(), in.capacity(), in.equipment(), in.accessible());
    }
}
