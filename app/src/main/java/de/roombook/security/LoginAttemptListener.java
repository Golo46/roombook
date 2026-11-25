package de.roombook.security;

import de.roombook.service.UserService;
import org.springframework.context.event.EventListener;
import org.springframework.security.authentication.event.AuthenticationFailureBadCredentialsEvent;
import org.springframework.security.authentication.event.AuthenticationSuccessEvent;
import org.springframework.stereotype.Component;

/** US-01: zählt aufeinanderfolgende Fehlversuche und sperrt nach dem fünften für 15 Minuten. */
@Component
public class LoginAttemptListener {
    private final UserService userService;

    public LoginAttemptListener(UserService userService) { this.userService = userService; }

    @EventListener
    public void onFailure(AuthenticationFailureBadCredentialsEvent event) {
        Object name = event.getAuthentication().getPrincipal();
        if (name != null) {
            userService.registerFailedLogin(name.toString());
        }
    }

    @EventListener
    public void onSuccess(AuthenticationSuccessEvent event) {
        if (event.getAuthentication().getPrincipal() instanceof AppUserPrincipal p) {
            userService.registerSuccessfulLogin(p.getEmail());
        }
    }
}
