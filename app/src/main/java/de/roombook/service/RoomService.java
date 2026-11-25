package de.roombook.service;

import de.roombook.domain.CancelReason;
import de.roombook.domain.Equipment;
import de.roombook.domain.Location;
import de.roombook.domain.Room;
import de.roombook.repo.LocationRepository;
import de.roombook.repo.RoomRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Service
public class RoomService {
    public static final int MIN_CAPACITY = 1;
    public static final int MAX_CAPACITY = 200;

    private final RoomRepository rooms;
    private final LocationRepository locations;
    private final BookingService bookingService;
    private final BookingRules rules;
    private final Clock clock;

    public RoomService(RoomRepository rooms, LocationRepository locations, BookingService bookingService,
                       BookingRules rules, Clock clock) {
        this.rooms = rooms;
        this.locations = locations;
        this.bookingService = bookingService;
        this.rules = rules;
        this.clock = clock;
    }

    public record RoomData(String name, Long locationId, Integer capacity, Set<Equipment> equipment, Boolean accessible) { }

    public record SearchCriteria(LocalDate date, LocalTime start, LocalTime end, Long locationId,
                                 Integer minCapacity, Set<Equipment> equipment, Boolean accessible) { }

    @Transactional(readOnly = true)
    public List<Location> locations() { return locations.findAllByOrderByNameAsc(); }

    @Transactional(readOnly = true)
    public List<Room> all() { return rooms.findAllOrdered(); }

    @Transactional(readOnly = true)
    public List<Room> active() { return rooms.findActiveOrdered(); }

    @Transactional(readOnly = true)
    public Room get(Long id) {
        return rooms.findById(id).orElseThrow(() -> new NotFoundException("Raum nicht gefunden."));
    }

    @Transactional
    public Room create(RoomData data) {
        Validated v = validate(data, null);
        Room r = new Room(v.name, v.location, v.capacity, data.equipment(), v.accessible);
        return save(r);
    }

    @Transactional
    public Room update(Long id, RoomData data) {
        Room r = get(id);
        Validated v = validate(data, id);
        r.setName(v.name);
        r.setLocation(v.location);
        r.setCapacity(v.capacity);
        r.setEquipment(data.equipment());
        r.setAccessible(v.accessible);
        return save(r);
    }

    /** US-02: Deaktivieren storniert alle künftigen Buchungen; Räume werden nie gelöscht. */
    @Transactional
    public int deactivate(Long id) {
        Room r = get(id);
        if (!r.isActive()) return 0;
        r.setActive(false);
        rooms.flush();
        return bookingService.cancelFutureOfRoom(id, CancelReason.ROOM_DEACTIVATED);
    }

    @Transactional
    public void activate(Long id) {
        get(id).setActive(true);
    }

    /** US-03: nur Räume, die im gesamten Zeitraum frei sind; aufsteigend nach Kapazität. */
    @Transactional(readOnly = true)
    public List<Room> search(SearchCriteria c) {
        BookingRules.Slot slot = rules.validateSlot(c.date(), c.start(), c.end(), Instant.now(clock));
        int minCap = c.minCapacity() == null ? 1 : c.minCapacity();
        if (minCap < MIN_CAPACITY || minCap > MAX_CAPACITY) {
            throw new BusinessException("Die Mindestkapazität muss zwischen 1 und 200 liegen.");
        }
        List<Room> result = rooms.findFree(slot.start(), slot.end(), c.locationId(), minCap,
                Boolean.TRUE.equals(c.accessible()));
        if (c.equipment() != null && !c.equipment().isEmpty()) {
            result = result.stream().filter(r -> r.getEquipment().containsAll(c.equipment())).toList();
        }
        return result;
    }

    private record Validated(String name, Location location, int capacity, boolean accessible) { }

    private Validated validate(RoomData d, Long currentId) {
        List<String> errors = new ArrayList<>();
        String name = d.name() == null ? "" : d.name().strip();
        if (name.isEmpty() || name.length() > 100) {
            errors.add("Der Raumname muss zwischen 1 und 100 Zeichen lang sein.");
        }
        Location loc = null;
        if (d.locationId() == null) {
            errors.add("Bitte einen Standort auswählen.");
        } else {
            loc = locations.findById(d.locationId()).orElse(null);
            if (loc == null) errors.add("Der gewählte Standort existiert nicht.");
        }
        if (d.capacity() == null || d.capacity() < MIN_CAPACITY || d.capacity() > MAX_CAPACITY) {
            errors.add("Die Kapazität muss zwischen 1 und 200 Personen liegen.");
        }
        if (errors.isEmpty()) {
            rooms.findByLocationAndName(loc.getId(), name)
                    .filter(other -> !other.getId().equals(currentId))
                    .ifPresent(other -> errors.add("Am Standort " + other.getLocation().getName()
                            + " gibt es bereits einen Raum mit dem Namen „" + name + "“."));
        }
        if (!errors.isEmpty()) throw new BusinessException(errors);
        return new Validated(name, loc, d.capacity(), Boolean.TRUE.equals(d.accessible()));
    }

    private Room save(Room r) {
        try {
            return rooms.saveAndFlush(r);
        } catch (DataIntegrityViolationException e) {
            throw BusinessException.conflict("Am gewählten Standort gibt es bereits einen Raum mit diesem Namen.");
        }
    }
}
