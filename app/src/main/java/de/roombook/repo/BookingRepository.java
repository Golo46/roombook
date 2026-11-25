package de.roombook.repo;

import de.roombook.domain.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @Query("""
            select count(b) > 0 from Booking b
            where b.room.id = :roomId
              and b.status = de.roombook.domain.BookingStatus.ACTIVE
              and b.startTime < :end and b.endTime > :start
              and (:excludeId is null or b.id <> :excludeId)
            """)
    boolean existsOverlap(@Param("roomId") Long roomId, @Param("start") Instant start,
                          @Param("end") Instant end, @Param("excludeId") Long excludeId);

    @Query("""
            select count(b) from Booking b
            where b.user.id = :userId
              and b.status = de.roombook.domain.BookingStatus.ACTIVE
              and b.startTime > :now
              and (:excludeId is null or b.id <> :excludeId)
            """)
    long countFutureActive(@Param("userId") Long userId, @Param("now") Instant now, @Param("excludeId") Long excludeId);

    @Query("select b from Booking b where b.user.id = :userId and b.endTime > :now order by b.startTime asc")
    List<Booking> findUpcomingOfUser(@Param("userId") Long userId, @Param("now") Instant now);

    @Query("select b from Booking b where b.user.id = :userId and b.endTime <= :now order by b.startTime desc")
    List<Booking> findPastOfUser(@Param("userId") Long userId, @Param("now") Instant now);

    @Query("select b from Booking b where b.user.id = :userId order by b.startTime asc")
    List<Booking> findAllOfUser(@Param("userId") Long userId);

    @Query("""
            select b from Booking b
            where b.room.id = :roomId
              and b.status = de.roombook.domain.BookingStatus.ACTIVE
              and b.startTime < :to and b.endTime > :from
            order by b.startTime
            """)
    List<Booking> findActiveInRange(@Param("roomId") Long roomId, @Param("from") Instant from, @Param("to") Instant to);

    @Query("""
            select b from Booking b
            where b.startTime < :to and b.endTime > :from
              and (:roomId is null or b.room.id = :roomId)
            order by b.startTime
            """)
    List<Booking> findAllInRange(@Param("from") Instant from, @Param("to") Instant to, @Param("roomId") Long roomId);

    @Query("""
            select b from Booking b
            where b.room.id = :roomId and b.status = de.roombook.domain.BookingStatus.ACTIVE and b.startTime > :now
            """)
    List<Booking> findFutureActiveOfRoom(@Param("roomId") Long roomId, @Param("now") Instant now);

    @Query("""
            select b from Booking b
            where b.user.id = :userId and b.status = de.roombook.domain.BookingStatus.ACTIVE and b.startTime > :now
            """)
    List<Booking> findFutureActiveOfUser(@Param("userId") Long userId, @Param("now") Instant now);

    @Query("select b from Booking b where b.user.id = :userId and b.cancellationNotified = false order by b.startTime")
    List<Booking> findUnnotified(@Param("userId") Long userId);

    /** US-09: entfernt Titel und buchende Person bei Buchungen, die vor dem Stichtag geendet haben. */
    @Modifying
    @Query(value = """
            UPDATE bookings SET title = NULL, user_id = NULL, anonymized = TRUE,
                                cancellation_notified = TRUE, updated_at = now()
            WHERE anonymized = FALSE AND end_time < CAST(:cutoff AS timestamptz)
            """, nativeQuery = true)
    int anonymizeEndedBefore(@Param("cutoff") Instant cutoff);

    /** Gebuchte Sekunden je Raum im Zeitraum (an den Zeitraumgrenzen abgeschnitten), nur aktive Buchungen. */
    @Query(value = """
            SELECT room_id AS roomId,
                   COALESCE(SUM(EXTRACT(EPOCH FROM (LEAST(end_time, CAST(:to AS timestamptz))
                                                   - GREATEST(start_time, CAST(:from AS timestamptz))))), 0) AS seconds
            FROM bookings
            WHERE status = 'ACTIVE' AND start_time < CAST(:to AS timestamptz) AND end_time > CAST(:from AS timestamptz)
            GROUP BY room_id
            """, nativeQuery = true)
    List<Object[]> bookedSecondsPerRoom(@Param("from") Instant from, @Param("to") Instant to);
}
