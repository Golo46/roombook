package de.roombook.domain;

public enum Role {
    EMPLOYEE("Mitarbeitende"),
    FACILITY("Facility Management"),
    ADMIN("Administration");

    private final String label;

    Role(String label) { this.label = label; }

    public String getLabel() { return label; }
}
