package de.roombook.web;

import de.roombook.domain.Equipment;
import de.roombook.domain.Room;
import de.roombook.service.BookingRules;
import de.roombook.service.BusinessException;
import de.roombook.service.RoomService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;

import java.time.*;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

@Controller
public class SearchController {
    private final RoomService roomService;
    private final BookingRules rules;
    private final WebSupport web;
    private final Clock clock;

    public SearchController(RoomService roomService, BookingRules rules, WebSupport web, Clock clock) {
        this.roomService = roomService;
        this.rules = rules;
        this.web = web;
        this.clock = clock;
    }

    public static class SearchForm {
        private String date;
        private String start;
        private String end;
        private Long locationId;
        private Integer minCapacity;
        private Set<Equipment> equipment = EnumSet.noneOf(Equipment.class);
        private boolean accessible;

        public String getDate() { return date; }
        public void setDate(String date) { this.date = date; }
        public String getStart() { return start; }
        public void setStart(String start) { this.start = start; }
        public String getEnd() { return end; }
        public void setEnd(String end) { this.end = end; }
        public Long getLocationId() { return locationId; }
        public void setLocationId(Long locationId) { this.locationId = locationId; }
        public Integer getMinCapacity() { return minCapacity; }
        public void setMinCapacity(Integer minCapacity) { this.minCapacity = minCapacity; }
        public Set<Equipment> getEquipment() { return equipment; }
        public void setEquipment(Set<Equipment> equipment) { this.equipment = equipment; }
        public boolean isAccessible() { return accessible; }
        public void setAccessible(boolean accessible) { this.accessible = accessible; }
    }

    @GetMapping("/search")
    public String search(@ModelAttribute("form") SearchForm form, BindingResult binding, Model model) {
        model.addAttribute("locations", roomService.locations());
        if (form.getDate() == null) {
            // Vorbelegung: nächster freier Viertelstunden-Slot an einem Werktag
            ZonedDateTime next = rules.nextQuarterHour(Instant.now(clock)).atZone(clock.getZone());
            LocalDate d = next.toLocalDate();
            LocalTime t = next.toLocalTime();
            if (t.isBefore(BookingRules.OPENING)) t = BookingRules.OPENING;
            if (!t.isBefore(LocalTime.of(19, 0))) { d = d.plusDays(1); t = BookingRules.OPENING; }
            while (d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY) d = d.plusDays(1);
            form.setDate(d.toString());
            form.setStart(t.toString());
            form.setEnd(t.plusHours(1).toString());
            return "search";
        }
        if (binding.hasErrors()) {
            model.addAttribute("errors", web.errors(binding));
            return "search";
        }
        try {
            List<Room> result = roomService.search(new RoomService.SearchCriteria(
                    FormParsing.date(form.getDate(), "ein Datum"),
                    FormParsing.time(form.getStart(), "eine Beginnzeit"),
                    FormParsing.time(form.getEnd(), "eine Endzeit"),
                    form.getLocationId(), form.getMinCapacity(), form.getEquipment(), form.isAccessible()));
            model.addAttribute("results", result);
        } catch (BusinessException e) {
            model.addAttribute("errors", e.getMessages());
        }
        return "search";
    }
}
