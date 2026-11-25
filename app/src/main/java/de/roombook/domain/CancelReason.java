package de.roombook.domain;

public enum CancelReason {
    BY_USER("durch Sie storniert"),
    ROOM_DEACTIVATED("Raum wurde deaktiviert"),
    USER_LOCKED("Konto wurde gesperrt");

    private final String label;

    CancelReason(String label) { this.label = label; }

    public String getLabel() { return label; }
}
