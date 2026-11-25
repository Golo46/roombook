package de.roombook.web;

public class BookingForm {
    private Long roomId;
    private String date;
    private String start;
    private String end;
    private String title;
    private Integer participants;

    public Long getRoomId() { return roomId; }
    public void setRoomId(Long roomId) { this.roomId = roomId; }
    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }
    public String getStart() { return start; }
    public void setStart(String start) { this.start = start; }
    public String getEnd() { return end; }
    public void setEnd(String end) { this.end = end; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public Integer getParticipants() { return participants; }
    public void setParticipants(Integer participants) { this.participants = participants; }
}
