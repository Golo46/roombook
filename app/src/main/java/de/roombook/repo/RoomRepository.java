package de.roombook.repo;

import de.roombook.domain.Room;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface RoomRepository extends JpaRepository<Room, Long> {

    @Query("select r from Room r order by r.location.name, r.name")
    List<Room> findAllOrdered();

    @Query("select r from Room r where r.active = true order by r.location.name, r.name")
    List<Room> findActiveOrdered();

    @Query("select r from Room r where r.location.id = :locationId and lower(r.name) = lower(:name)")
    Optional<Room> findByLocationAndName(@Param("locationId") Long locationId, @Param("name") String name);

    /**
     * Aktive Räume, die im gesamten Zeitraum [start, end) frei sind, sortiert nach Kapazität aufsteigend.
     * Ausstattung wird im Service gefiltert.
     */
    @Query("""
            select r from Room r
            where r.active = true
              and (:locationId is null or r.location.id = :locationId)
              and r.capacity >= :minCapacity
              and (:accessibleOnly = false or r.accessible = true)
              and not exists (
                  select b.id from Booking b
                  where b.room = r
                    and b.status = de.roombook.domain.BookingStatus.ACTIVE
                    and b.startTime < :end
                    and b.endTime > :start)
            order by r.capacity asc, r.name asc
            """)
    List<Room> findFree(@Param("start") Instant start,
                        @Param("end") Instant end,
                        @Param("locationId") Long locationId,
                        @Param("minCapacity") int minCapacity,
                        @Param("accessibleOnly") boolean accessibleOnly);
}
