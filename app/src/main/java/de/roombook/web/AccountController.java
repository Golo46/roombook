package de.roombook.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import de.roombook.security.AppUserPrincipal;
import de.roombook.service.BusinessException;
import de.roombook.service.PrivacyService;
import de.roombook.service.UserService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
public class AccountController {
    private final UserService userService;
    private final PrivacyService privacyService;
    private final ObjectMapper mapper;

    public AccountController(UserService userService, PrivacyService privacyService, ObjectMapper mapper) {
        this.userService = userService;
        this.privacyService = privacyService;
        this.mapper = mapper.copy().enable(SerializationFeature.INDENT_OUTPUT);
    }

    @GetMapping("/account")
    public String account(@AuthenticationPrincipal AppUserPrincipal me, Model model) {
        model.addAttribute("user", userService.get(me.getId()));
        return "account/account";
    }

    @GetMapping("/account/password")
    public String passwordForm() { return "account/password"; }

    @PostMapping("/account/password")
    public String changePassword(@AuthenticationPrincipal AppUserPrincipal me,
                                 @RequestParam(required = false) String currentPassword,
                                 @RequestParam(required = false) String newPassword,
                                 @RequestParam(required = false) String confirmPassword,
                                 Model model, RedirectAttributes ra) {
        try {
            userService.changeOwnPassword(me.getId(), currentPassword, newPassword, confirmPassword);
            ra.addFlashAttribute("success", "Ihr Passwort wurde geändert.");
            return "redirect:/";
        } catch (BusinessException e) {
            model.addAttribute("errors", e.getMessages());
            return "account/password";
        }
    }

    /** US-09: Datenauskunft als JSON-Datei (Art. 15 und 20 DSGVO). */
    @GetMapping("/account/export")
    public ResponseEntity<byte[]> export(@AuthenticationPrincipal AppUserPrincipal me) throws Exception {
        byte[] json = mapper.writeValueAsBytes(privacyService.exportUserData(me.getId()));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("roombook-meine-daten.json").build().toString())
                .contentType(MediaType.APPLICATION_JSON)
                .body(json);
    }
}
