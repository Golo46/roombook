package de.roombook.web;

import de.roombook.service.BusinessException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;

/** Wandelt Formularangaben mit verständlichen Fehlermeldungen um (NFA-03). */
public final class FormParsing {
    private FormParsing() { }

    public static LocalDate date(String s, String label) {
        if (s == null || s.isBlank()) throw new BusinessException("Bitte " + label + " angeben.");
        try {
            return LocalDate.parse(s.strip());
        } catch (DateTimeParseException e) {
            throw new BusinessException("Bitte ein gültiges Datum für " + label + " angeben.");
        }
    }

    public static LocalDate optionalDate(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return LocalDate.parse(s.strip());
        } catch (DateTimeParseException e) {
            throw new BusinessException("Bitte ein gültiges Datum angeben.");
        }
    }

    public static LocalTime time(String s, String label) {
        if (s == null || s.isBlank()) throw new BusinessException("Bitte " + label + " angeben.");
        try {
            return LocalTime.parse(s.strip());
        } catch (DateTimeParseException e) {
            throw new BusinessException("Bitte eine gültige Uhrzeit (HH:MM) für " + label + " angeben.");
        }
    }
}
