package de.roombook.web;

import de.roombook.config.TimeConfig;
import de.roombook.domain.Booking;
import de.roombook.domain.Room;
import de.roombook.security.AppUserPrincipal;
import de.roombook.service.BookingRules;
import de.roombook.service.BookingService;
import de.roombook.service.BusinessException;
import de.roombook.service.RoomService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.time.Clock;
import java.time.Instant;
import java.time.ZonedDateTime;

@Controller
@RequestMapping("/bookings")
public class BookingController {
    private final BookingService bookingService;
    private final RoomService roomService;
    private final BookingRules rules;
    private final WebSupport web;
    private final Clock clock;

    public BookingController(BookingService bookingService, RoomService roomService, BookingRules rules,
                             WebSupport web, Clock clock) {
        this.bookingService = bookingService;
        this.roomService = roomService;
        this.rules = rules;
        this.web = web;
        this.clock = clock;
    }

    @GetMapping
    public String list(@AuthenticationPrincipal AppUserPrincipal me, Model model) {
        BookingService.MyBookings my = bookingService.myBookings(me.getId());
        model.addAttribute("upcoming", my.upcoming());
        model.addAttribute("past", my.past());
        model.addAttribute("now", Instant.now(clock));
        model.addAttribute("rules", rules);
        return "bookings/list";
    }

    @GetMapping("/new")
    public String newForm(@ModelAttribute("form") BookingForm form, Model model) {
        if (form.getRoomId() == null) return "redirect:/search";
        Room room = roomService.get(form.getRoomId());
        if (form.getParticipants() == null) form.setParticipants(1);
        model.addAttribute("room", room);
        return "bookings/form";
    }

    @PostMapping
    public String create(@AuthenticationPrincipal AppUserPrincipal me, @ModelAttribute("form") BookingForm form,
                         BindingResult binding, Model model, RedirectAttributes ra) {
        Room room = roomService.get(form.getRoomId() == null ? -1L : form.getRoomId());
        model.addAttribute("room", room);
        if (binding.hasErrors()) {
            model.addAttribute("errors", web.errors(binding));
            return "bookings/form";
        }
        try {
            Booking b = bookingService.create(me.getId(), toRequest(form));
            ra.addFlashAttribute("success", "Der Raum " + room.getName() + " wurde gebucht.");
            return "redirect:/bookings#b" + b.getId();
        } catch (BusinessException e) {
            model.addAttribute("errors", e.getMessages());
            return "bookings/form";
        }
    }

    @GetMapping("/{id}/edit")
    public String editForm(@AuthenticationPrincipal AppUserPrincipal me, @PathVariable Long id, Model model) {
        Booking b = bookingService.getOwn(me.getId(), id);
        BookingForm form = new BookingForm();
        ZonedDateTime s = b.getStartTime().atZone(TimeConfig.ZONE);
        form.setRoomId(b.getRoom().getId());
        form.setDate(s.toLocalDate().toString());
        form.setStart(s.toLocalTime().toString());
        form.setEnd(b.getEndTime().atZone(TimeConfig.ZONE).toLocalTime().toString());
        form.setTitle(b.getTitle());
        form.setParticipants(b.getParticipants());
        model.addAttribute("form", form);
        model.addAttribute("room", b.getRoom());
        model.addAttribute("booking", b);
        if (!b.isActive() || !rules.isChangeable(b.getStartTime(), Instant.now(clock))) {
            model.addAttribute("errors", java.util.List.of(
                    "Diese Buchung kann nicht mehr geändert werden (bis eine Stunde vor Beginn möglich)."));
        }
        return "bookings/form";
    }

    @PostMapping("/{id}")
    public String update(@AuthenticationPrincipal AppUserPrincipal me, @PathVariable Long id,
                         @ModelAttribute("form") BookingForm form, BindingResult binding, Model model,
                         RedirectAttributes ra) {
        Booking b = bookingService.getOwn(me.getId(), id);
        model.addAttribute("room", b.getRoom());
        model.addAttribute("booking", b);
        form.setRoomId(b.getRoom().getId());
        if (binding.hasErrors()) {
            model.addAttribute("errors", web.errors(binding));
            return "bookings/form";
        }
        try {
            bookingService.update(me.getId(), id, toRequest(form));
            ra.addFlashAttribute("success", "Die Buchung wurde geändert.");
            return "redirect:/bookings";
        } catch (BusinessException e) {
            model.addAttribute("errors", e.getMessages());
            return "bookings/form";
        }
    }

    @PostMapping("/{id}/cancel")
    public String cancel(@AuthenticationPrincipal AppUserPrincipal me, @PathVariable Long id, RedirectAttributes ra) {
        try {
            bookingService.cancel(me.getId(), id);
            ra.addFlashAttribute("success", "Die Buchung wurde storniert.");
        } catch (BusinessException e) {
            ra.addFlashAttribute("errors", e.getMessages());
        }
        return "redirect:/bookings";
    }

    private BookingService.BookingRequest toRequest(BookingForm f) {
        return new BookingService.BookingRequest(f.getRoomId(),
                FormParsing.date(f.getDate(), "ein Datum"),
                FormParsing.time(f.getStart(), "eine Beginnzeit"),
                FormParsing.time(f.getEnd(), "eine Endzeit"),
                f.getTitle(), f.getParticipants());
    }
}
