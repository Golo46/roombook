package de.roombook.web;

import org.springframework.context.MessageSource;
import org.springframework.stereotype.Component;
import org.springframework.validation.BindingResult;

import java.util.List;
import java.util.Locale;

@Component
public class WebSupport {
    private final MessageSource messages;

    public WebSupport(MessageSource messages) { this.messages = messages; }

    /** Übersetzt Bindungsfehler (z. B. Buchstaben im Zahlenfeld) in deutsche Meldungen. */
    public List<String> errors(BindingResult result) {
        return result.getAllErrors().stream()
                .map(e -> messages.getMessage(e, Locale.GERMANY))
                .distinct()
                .toList();
    }
}
