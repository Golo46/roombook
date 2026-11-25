package de.roombook.domain;

public enum Equipment {
    BEAMER("Beamer"),
    VIDEO_CONFERENCE("Videokonferenz"),
    WHITEBOARD("Whiteboard");

    private final String label;

    Equipment(String label) { this.label = label; }

    public String getLabel() { return label; }
}
