package de.roombook.api;

import de.roombook.api.ApiDtos.*;
import de.roombook.security.AppUserPrincipal;
import de.roombook.service.PrivacyService;
import de.roombook.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@Tag(name = "Benutzer", description = "Eigenes Konto, Datenauskunft und Benutzerverwaltung (Administration)")
public class UserApi {
    private final UserService userService;
    private final PrivacyService privacyService;

    public UserApi(UserService userService, PrivacyService privacyService) {
        this.userService = userService;
        this.privacyService = privacyService;
    }

    @GetMapping("/me")
    @Operation(summary = "Eigenes Konto")
    public UserDto me(@AuthenticationPrincipal AppUserPrincipal me) {
        return UserDto.of(userService.get(me.getId()));
    }

    @PostMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Eigenes Passwort ändern")
    public void changePassword(@AuthenticationPrincipal AppUserPrincipal me, @RequestBody PasswordInput in) {
        userService.changeOwnPassword(me.getId(), in.currentPassword(), in.newPassword(), in.confirmPassword());
    }

    @GetMapping("/me/export")
    @Operation(summary = "Gespeicherte Daten als JSON-Datei (Art. 15 und 20 DSGVO)")
    public ResponseEntity<Map<String, Object>> export(@AuthenticationPrincipal AppUserPrincipal me) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("roombook-meine-daten.json").build().toString())
                .body(privacyService.exportUserData(me.getId()));
    }

    @GetMapping("/users")
    @Operation(summary = "Alle Benutzerkonten (Administration)")
    public List<UserDto> users() {
        return userService.findAll().stream().map(UserDto::of).toList();
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Konto anlegen (Administration)", description = "Liefert einmalig das Initialpasswort, das bei der ersten Anmeldung geändert werden muss.")
    public UserCreatedDto create(@RequestBody UserCreateInput in) {
        UserService.CreatedUser c = userService.create(in.email(), in.displayName(), in.role());
        return new UserCreatedDto(UserDto.of(c.user()), c.initialPassword());
    }

    @PutMapping("/users/{id}")
    @Operation(summary = "Name und Rolle ändern (Administration)")
    public UserDto update(@PathVariable Long id, @RequestBody UserUpdateInput in) {
        return UserDto.of(userService.update(id, in.displayName(), in.role()));
    }

    @PostMapping("/users/{id}/lock")
    @Operation(summary = "Konto sperren (storniert künftige Buchungen)")
    public Map<String, Object> lock(@PathVariable Long id) {
        int n = userService.lock(id);
        return Map.of("userId", id, "cancelledBookings", n);
    }

    @PostMapping("/users/{id}/unlock")
    @Operation(summary = "Konto entsperren")
    public UserDto unlock(@PathVariable Long id) {
        userService.unlock(id);
        return UserDto.of(userService.get(id));
    }

    @PostMapping("/users/{id}/reset-password")
    @Operation(summary = "Neues Initialpasswort vergeben")
    public Map<String, String> reset(@PathVariable Long id) {
        return Map.of("initialPassword", userService.resetPassword(id));
    }
}
