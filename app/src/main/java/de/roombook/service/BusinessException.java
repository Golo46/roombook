package de.roombook.service;

import java.util.List;

/** Fachlicher Fehler mit verständlicher deutscher Meldung (NFA-03). */
public class BusinessException extends RuntimeException {
    private final List<String> messages;
    private final boolean conflict;

    public BusinessException(String message) {
        this(List.of(message), false);
    }

    public BusinessException(List<String> messages) {
        this(messages, false);
    }

    private BusinessException(List<String> messages, boolean conflict) {
        super(String.join(" ", messages));
        this.messages = List.copyOf(messages);
        this.conflict = conflict;
    }

    public static BusinessException conflict(String message) {
        return new BusinessException(List.of(message), true);
    }

    public List<String> getMessages() { return messages; }

    public boolean isConflict() { return conflict; }
}
