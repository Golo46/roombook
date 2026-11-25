package de.roombook.web;

import de.roombook.security.AppUserPrincipal;
import de.roombook.service.BookingService;
import de.roombook.service.BusinessException;
import de.roombook.service.RoomService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import java.time.LocalDate;

@Controller
public class RoomViewController {
    private final RoomService roomService;
    private final BookingService bookingService;

    public RoomViewController(RoomService roomService, BookingService bookingService) {
        this.roomService = roomService;
        this.bookingService = bookingService;
    }

    @GetMapping("/rooms")
    public String rooms(Model model) {
        model.addAttribute("rooms", roomService.active());
        return "rooms/list";
    }

    @GetMapping("/rooms/{id}/week")
    public String week(@AuthenticationPrincipal AppUserPrincipal me, @PathVariable Long id,
                       @RequestParam(required = false) String date, Model model) {
        LocalDate d;
        try {
            d = FormParsing.optionalDate(date);
        } catch (BusinessException e) {
            d = null;
            model.addAttribute("errors", e.getMessages());
        }
        BookingService.WeekView view = bookingService.week(id, d, me.getId(), me.getRole());
        model.addAttribute("week", view);
        model.addAttribute("rooms", roomService.active());
        return "rooms/week";
    }
}
