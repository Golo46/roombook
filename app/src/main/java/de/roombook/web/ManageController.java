package de.roombook.web;

import de.roombook.domain.Room;
import de.roombook.service.BookingService;
import de.roombook.service.BusinessException;
import de.roombook.service.RoomService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

/** Facility Management: Räume verwalten (US-02) und alle Buchungen einsehen. */
@Controller
@RequestMapping("/manage")
public class ManageController {
    private final RoomService roomService;
    private final BookingService bookingService;
    private final WebSupport web;
    private final Clock clock;

    public ManageController(RoomService roomService, BookingService bookingService, WebSupport web, Clock clock) {
        this.roomService = roomService;
        this.bookingService = bookingService;
        this.web = web;
        this.clock = clock;
    }

    @GetMapping("/rooms")
    public String rooms(Model model) {
        model.addAttribute("rooms", roomService.all());
        return "manage/rooms";
    }

    @GetMapping("/rooms/new")
    public String newRoom(Model model) {
        model.addAttribute("form", new RoomForm());
        model.addAttribute("locations", roomService.locations());
        return "manage/room-form";
    }

    @PostMapping("/rooms")
    public String create(@ModelAttribute("form") RoomForm form, BindingResult binding, Model model, RedirectAttributes ra) {
        model.addAttribute("locations", roomService.locations());
        if (binding.hasErrors()) {
            model.addAttribute("errors", web.errors(binding));
            return "manage/room-form";
        }
        try {
            Room r = roomService.create(toData(form));
            ra.addFlashAttribute("success", "Der Raum " + r.getName() + " wurde angelegt.");
            return "redirect:/manage/rooms";
        } catch (BusinessException e) {
            model.addAttribute("errors", e.getMessages());
            return "manage/room-form";
        }
    }

    @GetMapping("/rooms/{id}/edit")
    public String edit(@PathVariable Long id, Model model) {
        Room r = roomService.get(id);
        RoomForm f = new RoomForm();
        f.setName(r.getName());
        f.setLocationId(r.getLocation().getId());
        f.setCapacity(r.getCapacity());
        f.getEquipment().addAll(r.getEquipment());
        f.setAccessible(r.isAccessible());
        model.addAttribute("form", f);
        model.addAttribute("room", r);
        model.addAttribute("locations", roomService.locations());
        return "manage/room-form";
    }

    @PostMapping("/rooms/{id}")
    public String update(@PathVariable Long id, @ModelAttribute("form") RoomForm form, BindingResult binding,
                         Model model, RedirectAttributes ra) {
        model.addAttribute("room", roomService.get(id));
        model.addAttribute("locations", roomService.locations());
        if (binding.hasErrors()) {
            model.addAttribute("errors", web.errors(binding));
            return "manage/room-form";
        }
        try {
            roomService.update(id, toData(form));
            ra.addFlashAttribute("success", "Der Raum wurde gespeichert.");
            return "redirect:/manage/rooms";
        } catch (BusinessException e) {
            model.addAttribute("errors", e.getMessages());
            return "manage/room-form";
        }
    }

    @PostMapping("/rooms/{id}/deactivate")
    public String deactivate(@PathVariable Long id, RedirectAttributes ra) {
        int n = roomService.deactivate(id);
        ra.addFlashAttribute("success", "Der Raum wurde deaktiviert. " + n + " künftige Buchung(en) wurden storniert.");
        return "redirect:/manage/rooms";
    }

    @PostMapping("/rooms/{id}/activate")
    public String activate(@PathVariable Long id, RedirectAttributes ra) {
        roomService.activate(id);
        ra.addFlashAttribute("success", "Der Raum ist wieder buchbar.");
        return "redirect:/manage/rooms";
    }

    @GetMapping("/bookings")
    public String bookings(@RequestParam(required = false) String from, @RequestParam(required = false) String to,
                           @RequestParam(required = false) Long roomId, Model model) {
        model.addAttribute("rooms", roomService.all());
        LocalDate today = LocalDate.now(clock);
        try {
            LocalDate f = FormParsing.optionalDate(from);
            LocalDate t = FormParsing.optionalDate(to);
            if (f == null) f = today;
            if (t == null) t = f.plusDays(13);
            model.addAttribute("from", f);
            model.addAttribute("to", t);
            model.addAttribute("roomId", roomId);
            model.addAttribute("bookings", bookingService.allBookings(f, t, roomId));
        } catch (BusinessException e) {
            model.addAttribute("from", today);
            model.addAttribute("to", today.plusDays(13));
            model.addAttribute("bookings", List.of());
            model.addAttribute("errors", e.getMessages());
        }
        return "manage/bookings";
    }

    private static RoomService.RoomData toData(RoomForm f) {
        return new RoomService.RoomData(f.getName(), f.getLocationId(), f.getCapacity(), f.getEquipment(), f.isAccessible());
    }
}
