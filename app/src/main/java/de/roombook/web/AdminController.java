package de.roombook.web;

import de.roombook.domain.AppUser;
import de.roombook.domain.Role;
import de.roombook.service.BusinessException;
import de.roombook.service.UserService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

/** US-07: Benutzerverwaltung für die Administration. */
@Controller
@RequestMapping("/admin/users")
public class AdminController {
    private final UserService userService;

    public AdminController(UserService userService) { this.userService = userService; }

    @GetMapping
    public String list(Model model) {
        model.addAttribute("users", userService.findAll());
        model.addAttribute("roles", Role.values());
        model.addAttribute("now", java.time.Instant.now());
        return "admin/users";
    }

    @PostMapping
    public String create(@RequestParam(required = false) String email, @RequestParam(required = false) String displayName,
                         @RequestParam(required = false) Role role, RedirectAttributes ra) {
        try {
            UserService.CreatedUser c = userService.create(email, displayName, role);
            ra.addFlashAttribute("success", "Konto " + c.user().getEmail() + " angelegt.");
            ra.addFlashAttribute("initialPassword", c.initialPassword());
            ra.addFlashAttribute("initialPasswordFor", c.user().getEmail());
        } catch (BusinessException e) {
            ra.addFlashAttribute("errors", e.getMessages());
            ra.addFlashAttribute("newEmail", email);
            ra.addFlashAttribute("newName", displayName);
            ra.addFlashAttribute("newRole", role);
        }
        return "redirect:/admin/users";
    }

    @PostMapping("/{id}")
    public String update(@PathVariable Long id, @RequestParam(required = false) String displayName,
                         @RequestParam(required = false) Role role, RedirectAttributes ra) {
        try {
            AppUser u = userService.update(id, displayName, role);
            ra.addFlashAttribute("success", "Konto " + u.getEmail() + " gespeichert.");
        } catch (BusinessException e) {
            ra.addFlashAttribute("errors", e.getMessages());
        }
        return "redirect:/admin/users";
    }

    @PostMapping("/{id}/lock")
    public String lock(@PathVariable Long id, RedirectAttributes ra) {
        try {
            int n = userService.lock(id);
            ra.addFlashAttribute("success", "Konto gesperrt. " + n + " künftige Buchung(en) wurden storniert.");
        } catch (BusinessException e) {
            ra.addFlashAttribute("errors", e.getMessages());
        }
        return "redirect:/admin/users";
    }

    @PostMapping("/{id}/unlock")
    public String unlock(@PathVariable Long id, RedirectAttributes ra) {
        userService.unlock(id);
        ra.addFlashAttribute("success", "Konto entsperrt.");
        return "redirect:/admin/users";
    }

    @PostMapping("/{id}/reset-password")
    public String reset(@PathVariable Long id, RedirectAttributes ra) {
        String pw = userService.resetPassword(id);
        AppUser u = userService.get(id);
        ra.addFlashAttribute("success", "Neues Initialpasswort für " + u.getEmail() + " vergeben.");
        ra.addFlashAttribute("initialPassword", pw);
        ra.addFlashAttribute("initialPasswordFor", u.getEmail());
        return "redirect:/admin/users";
    }
}
