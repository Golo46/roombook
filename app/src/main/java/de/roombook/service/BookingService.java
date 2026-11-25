package de.roombook.service;

import de.roombook.config.TimeConfig;
import de.roombook.domain.*;
import de.roombook.repo.BookingRepository;
import de.roombook.repo.RoomRepository;
import de.roombook.repo.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;

@Service
public class BookingService {
    private static final Logger log = LoggerFactory.getLogger(BookingService.class);
    private static final String OCCUPIED = "Der Raum ist im gewählten Zeitraum bereits belegt. Bitte wählen Sie einen anderen Zeitraum oder Raum.";

    private final BookingRepository bookings;
    private final RoomRepository rooms;
    private final UserRepository users;
    private final BookingRules rules;
    private final Clock clock;

    public BookingService(BookingRepository bookings, RoomRepository rooms, UserRepository users,
                          BookingRules rules, Clock clock) {
        this.bookings = bookings;
        this.rooms = rooms;
        this.users = users;
        this.rules = rules;
        this.clock = clock;
    }

    public record BookingRequest(Long roomId, LocalDate date, LocalTime start, LocalTime end,
                                 String title, Integer participants) { }

    public record MyBookings(List<Booking> upcoming, List<Booking> past) { }

    public record WeekEntry(Long bookingId, Instant start, Instant end, boolean own,
                            String title, String bookedBy, Integer participants) {
        public boolean detailsVisible() { return title != null || bookedBy != null; }
    }

    public record WeekDay(LocalDate date, List<WeekEntry> entries) { }

    public record WeekView(Room room, LocalDate monday, List<WeekDay> days) { }

    // ---------------------------------------------------------------- Buchen / Ändern / Stornieren

    @Transactional
    public Booking create(Long userId, BookingRequest req) {
        Instant now = Instant.now(clock);
        // Sperrt die Benutzerzeile: serialisiert parallele Buchungen derselben Person (Limit von 10).
        AppUser user = users.findByIdForUpdate(userId)
                .orElseThrow(() -> new NotFoundException("Benutzerkonto nicht gefunden."));
        if (req.roomId() == null) throw new BusinessException("Bitte einen Raum auswählen.");
        Room room = rooms.findById(req.roomId())
                .orElseThrow(() -> new NotFoundException("Raum nicht gefunden."));
        if (!room.isActive()) throw new BusinessException("Dieser Raum ist deaktiviert und kann nicht gebucht werden.");

        BookingRules.Slot slot = validate(req, room, now);
        if (bookings.countFutureActive(userId, now, null) >= BookingRules.MAX_FUTURE_BOOKINGS) {
            throw new BusinessException("Sie haben bereits 10 künftige Buchungen. Bitte stornieren Sie zuerst eine Buchung.");
        }
        if (bookings.existsOverlap(room.getId(), slot.start(), slot.end(), null)) {
            throw BusinessException.conflict(OCCUPIED);
        }
        Booking b = new Booking(room, user, req.title().strip(), req.participants(), slot.start(), slot.end());
        try {
            // Die Exclusion-Constraint in PostgreSQL garantiert, dass von zwei parallelen Anfragen genau eine gewinnt.
            return bookings.saveAndFlush(b);
        } catch (DataIntegrityViolationException e) {
            log.info("Parallele Buchung abgewiesen: Raum {} {}–{}", room.getId(), slot.start(), slot.end());
            throw BusinessException.conflict(OCCUPIED);
        }
    }

    @Transactional
    public Booking update(Long userId, Long bookingId, BookingRequest req) {
        Instant now = Instant.now(clock);
        users.findByIdForUpdate(userId).orElseThrow(() -> new NotFoundException("Benutzerkonto nicht gefunden."));
        Booking b = getOwnActive(userId, bookingId);
        if (!rules.isChangeable(b.getStartTime(), now)) {
            throw new BusinessException("Buchungen können nur bis eine Stunde vor Beginn geändert werden.");
        }
        Room room = b.getRoom();
        if (!room.isActive()) throw new BusinessException("Dieser Raum ist deaktiviert und kann nicht gebucht werden.");
        BookingRules.Slot slot = validate(req, room, now);
        if (bookings.countFutureActive(userId, now, b.getId()) >= BookingRules.MAX_FUTURE_BOOKINGS) {
            throw new BusinessException("Sie haben bereits 10 künftige Buchungen.");
        }
        if (bookings.existsOverlap(room.getId(), slot.start(), slot.end(), b.getId())) {
            throw BusinessException.conflict(OCCUPIED);
        }
        b.setStartTime(slot.start());
        b.setEndTime(slot.end());
        b.setTitle(req.title().strip());
        b.setParticipants(req.participants());
        b.setUpdatedAt(now);
        try {
            return bookings.saveAndFlush(b);
        } catch (DataIntegrityViolationException e) {
            throw BusinessException.conflict(OCCUPIED);
        } catch (ObjectOptimisticLockingFailureException e) {
            throw BusinessException.conflict("Die Buchung wurde zwischenzeitlich geändert. Bitte laden Sie die Seite neu.");
        }
    }

    @Transactional
    public void cancel(Long userId, Long bookingId) {
        Instant now = Instant.now(clock);
        Booking b = getOwnActive(userId, bookingId);
        if (!rules.isChangeable(b.getStartTime(), now)) {
            throw new BusinessException("Buchungen können nur bis eine Stunde vor Beginn storniert werden.");
        }
        b.cancel(CancelReason.BY_USER, now);
    }

    /** US-02: storniert alle künftigen Buchungen eines Raums. */
    @Transactional
    public int cancelFutureOfRoom(Long roomId, CancelReason reason) {
        Instant now = Instant.now(clock);
        List<Booking> list = bookings.findFutureActiveOfRoom(roomId, now);
        list.forEach(b -> b.cancel(reason, now));
        return list.size();
    }

    /** US-07: storniert alle künftigen Buchungen eines Kontos. */
    @Transactional
    public int cancelFutureOfUser(Long userId, CancelReason reason) {
        Instant now = Instant.now(clock);
        List<Booking> list = bookings.findFutureActiveOfUser(userId, now);
        list.forEach(b -> b.cancel(reason, now));
        return list.size();
    }

    // ---------------------------------------------------------------- Lesen

    @Transactional(readOnly = true)
    public Booking getOwn(Long userId, Long bookingId) {
        Booking b = bookings.findById(bookingId).orElseThrow(() -> new NotFoundException("Buchung nicht gefunden."));
        if (b.getUser() == null || !b.getUser().getId().equals(userId)) {
            throw new ForbiddenException("Sie können nur eigene Buchungen einsehen und ändern.");
        }
        return b;
    }

    @Transactional(readOnly = true)
    public Booking getAny(Long bookingId) {
        return bookings.findById(bookingId).orElseThrow(() -> new NotFoundException("Buchung nicht gefunden."));
    }

    @Transactional(readOnly = true)
    public MyBookings myBookings(Long userId) {
        Instant now = Instant.now(clock);
        return new MyBookings(bookings.findUpcomingOfUser(userId, now), bookings.findPastOfUser(userId, now));
    }

    @Transactional(readOnly = true)
    public List<Booking> allBookings(LocalDate from, LocalDate to, Long roomId) {
        if (from == null || to == null) throw new BusinessException("Bitte einen Zeitraum angeben.");
        if (to.isBefore(from)) throw new BusinessException("Das Ende des Zeitraums liegt vor dem Beginn.");
        if (from.plusDays(366).isBefore(to)) throw new BusinessException("Der Zeitraum darf höchstens ein Jahr umfassen.");
        Instant f = from.atStartOfDay(TimeConfig.ZONE).toInstant();
        Instant t = to.plusDays(1).atStartOfDay(TimeConfig.ZONE).toInstant();
        return bookings.findAllInRange(f, t, roomId);
    }

    /** US-06: Wochenbelegung Mo–Fr; Details abhängig von der Rolle des Betrachters. */
    @Transactional(readOnly = true)
    public WeekView week(Long roomId, LocalDate anyDayOfWeek, Long viewerId, Role viewerRole) {
        Room room = rooms.findById(roomId).orElseThrow(() -> new NotFoundException("Raum nicht gefunden."));
        LocalDate monday = (anyDayOfWeek == null ? LocalDate.now(clock) : anyDayOfWeek)
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        Instant from = monday.atStartOfDay(TimeConfig.ZONE).toInstant();
        Instant to = monday.plusDays(5).atStartOfDay(TimeConfig.ZONE).toInstant();
        List<Booking> list = bookings.findActiveInRange(roomId, from, to);
        boolean facility = viewerRole == Role.FACILITY;
        List<WeekDay> days = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            LocalDate day = monday.plusDays(i);
            List<WeekEntry> entries = new ArrayList<>();
            for (Booking b : list) {
                if (!LocalDate.ofInstant(b.getStartTime(), TimeConfig.ZONE).equals(day)) continue;
                boolean own = b.getUser() != null && b.getUser().getId().equals(viewerId);
                if (facility) {
                    entries.add(new WeekEntry(b.getId(), b.getStartTime(), b.getEndTime(), own,
                            b.getTitle(), b.getUser() == null ? null : b.getUser().getDisplayName(), b.getParticipants()));
                } else if (own) {
                    entries.add(new WeekEntry(b.getId(), b.getStartTime(), b.getEndTime(), true,
                            b.getTitle(), b.getUser().getDisplayName(), b.getParticipants()));
                } else {
                    entries.add(new WeekEntry(null, b.getStartTime(), b.getEndTime(), false, null, null, null));
                }
            }
            days.add(new WeekDay(day, entries));
        }
        return new WeekView(room, monday, days);
    }

    /** US-02: liefert systemseitige Stornierungen, die der Person noch nicht angezeigt wurden, und markiert sie. */
    @Transactional
    public List<Booking> consumeCancellationNotices(Long userId) {
        List<Booking> list = bookings.findUnnotified(userId);
        list.forEach(b -> b.setCancellationNotified(true));
        return list;
    }

    // ---------------------------------------------------------------- Hilfen

    /** Prüft alle Regeln aus US-04 und meldet sämtliche Verstöße gemeinsam. */
    private BookingRules.Slot validate(BookingRequest req, Room room, Instant now) {
        List<String> errors = new ArrayList<>();
        BookingRules.Slot slot = null;
        try {
            slot = rules.validateSlot(req.date(), req.start(), req.end(), now);
        } catch (BusinessException e) {
            errors.addAll(e.getMessages());
        }
        try {
            rules.validateTitleAndParticipants(req.title(), req.participants(), room.getCapacity());
        } catch (BusinessException e) {
            errors.addAll(e.getMessages());
        }
        if (!errors.isEmpty()) throw new BusinessException(errors);
        return slot;
    }

    private Booking getOwnActive(Long userId, Long bookingId) {
        Booking b = getOwn(userId, bookingId);
        if (!b.isActive()) throw new BusinessException("Diese Buchung ist bereits storniert.");
        return b;
    }
}
