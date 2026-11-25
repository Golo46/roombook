package de.roombook.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "bookings")
public class Booking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.EAGER)
    @JoinColumn(name = "room_id")
    private Room room;

    /** Null nach Anonymisierung (US-09). */
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id")
    private AppUser user;

    /** Null nach Anonymisierung (US-09). */
    @Column(length = 100)
    private String title;

    @Column(nullable = false)
    private int participants;

    @Column(name = "start_time", nullable = false)
    private Instant startTime;

    @Column(name = "end_time", nullable = false)
    private Instant endTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BookingStatus status = BookingStatus.ACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "cancel_reason", length = 30)
    private CancelReason cancelReason;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancellation_notified", nullable = false)
    private boolean cancellationNotified = true;

    @Column(nullable = false)
    private boolean anonymized;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Version
    private long version;

    protected Booking() { }

    public Booking(Room room, AppUser user, String title, int participants, Instant startTime, Instant endTime) {
        this.room = room;
        this.user = user;
        this.title = title;
        this.participants = participants;
        this.startTime = startTime;
        this.endTime = endTime;
    }

    public void cancel(CancelReason reason, Instant now) {
        this.status = BookingStatus.CANCELLED;
        this.cancelReason = reason;
        this.cancelledAt = now;
        this.updatedAt = now;
        // Systemseitige Stornierungen werden dem Betroffenen beim nächsten Aufruf angezeigt.
        this.cancellationNotified = reason == CancelReason.BY_USER;
    }

    public boolean isActive() { return status == BookingStatus.ACTIVE; }

    public Long getId() { return id; }
    public Room getRoom() { return room; }
    public void setRoom(Room room) { this.room = room; }
    public AppUser getUser() { return user; }
    public void setUser(AppUser user) { this.user = user; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public int getParticipants() { return participants; }
    public void setParticipants(int participants) { this.participants = participants; }
    public Instant getStartTime() { return startTime; }
    public void setStartTime(Instant startTime) { this.startTime = startTime; }
    public Instant getEndTime() { return endTime; }
    public void setEndTime(Instant endTime) { this.endTime = endTime; }
    public BookingStatus getStatus() { return status; }
    public CancelReason getCancelReason() { return cancelReason; }
    public Instant getCancelledAt() { return cancelledAt; }
    public boolean isCancellationNotified() { return cancellationNotified; }
    public void setCancellationNotified(boolean cancellationNotified) { this.cancellationNotified = cancellationNotified; }
    public boolean isAnonymized() { return anonymized; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    public long getVersion() { return version; }
}
