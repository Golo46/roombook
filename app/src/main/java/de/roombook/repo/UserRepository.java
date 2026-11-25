package de.roombook.repo;

import de.roombook.domain.AppUser;
import de.roombook.domain.Role;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Long> {

    @Query("select u from AppUser u where lower(u.email) = lower(:email)")
    Optional<AppUser> findByEmailIgnoreCase(@Param("email") String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from AppUser u where u.id = :id")
    Optional<AppUser> findByIdForUpdate(@Param("id") Long id);

    /** Sperrt alle Administrationskonten, damit die Regel "mindestens ein aktiver Admin" nebenläufig sicher bleibt. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from AppUser u where u.role = :role order by u.id")
    List<AppUser> lockAllByRole(@Param("role") Role role);

    long countByRoleAndActiveTrue(Role role);

    List<AppUser> findAllByOrderByEmailAsc();

    @Modifying
    @Query(value = """
            UPDATE users SET
              failed_attempts = CASE WHEN failed_attempts + 1 >= :max THEN 0 ELSE failed_attempts + 1 END,
              locked_until    = CASE WHEN failed_attempts + 1 >= :max THEN CAST(:lockUntil AS timestamptz) ELSE locked_until END
            WHERE lower(email) = lower(:email)
            """, nativeQuery = true)
    int registerFailedLogin(@Param("email") String email, @Param("max") int max, @Param("lockUntil") Instant lockUntil);

    @Modifying
    @Query("update AppUser u set u.failedAttempts = 0, u.lockedUntil = null where lower(u.email) = lower(:email)")
    int resetFailedLogins(@Param("email") String email);
}
