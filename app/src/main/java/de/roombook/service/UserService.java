package de.roombook.service;

import de.roombook.domain.AppUser;
import de.roombook.domain.CancelReason;
import de.roombook.domain.Role;
import de.roombook.repo.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

@Service
public class UserService {
    public static final int MAX_FAILED_ATTEMPTS = 5;
    public static final Duration LOCK_DURATION = Duration.ofMinutes(15);

    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final String PW_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final BookingService bookingService;
    private final Clock clock;

    public UserService(UserRepository users, PasswordEncoder encoder, BookingService bookingService, Clock clock) {
        this.users = users;
        this.encoder = encoder;
        this.bookingService = bookingService;
        this.clock = clock;
    }

    public record CreatedUser(AppUser user, String initialPassword) { }

    @Transactional(readOnly = true)
    public List<AppUser> findAll() { return users.findAllByOrderByEmailAsc(); }

    @Transactional(readOnly = true)
    public AppUser get(Long id) {
        return users.findById(id).orElseThrow(() -> new NotFoundException("Benutzerkonto nicht gefunden."));
    }

    @Transactional
    public CreatedUser create(String email, String displayName, Role role) {
        String normalized = validateEmail(email);
        String name = validateName(displayName);
        if (role == null) throw new BusinessException("Bitte eine Rolle auswählen.");
        if (users.findByEmailIgnoreCase(normalized).isPresent()) {
            throw BusinessException.conflict("Es gibt bereits ein Konto mit dieser E-Mail-Adresse.");
        }
        String initial = generatePassword();
        AppUser u = new AppUser(normalized, name, encoder.encode(initial), role);
        u.setMustChangePassword(true);
        try {
            users.saveAndFlush(u);
        } catch (DataIntegrityViolationException e) {
            throw BusinessException.conflict("Es gibt bereits ein Konto mit dieser E-Mail-Adresse.");
        }
        return new CreatedUser(u, initial);
    }

    /** Legt ein Konto mit bekanntem Passwort an (nur für Testdaten beim ersten Start). */
    @Transactional
    public AppUser createSeedUser(String email, String displayName, Role role, String password) {
        AppUser u = new AppUser(email, displayName, encoder.encode(password), role);
        u.setMustChangePassword(false);
        return users.save(u);
    }

    @Transactional
    public AppUser update(Long id, String displayName, Role role) {
        if (role == null) throw new BusinessException("Bitte eine Rolle auswählen.");
        String name = validateName(displayName);
        List<AppUser> admins = users.lockAllByRole(Role.ADMIN);
        AppUser u = get(id);
        if (u.getRole() == Role.ADMIN && role != Role.ADMIN && u.isActive()) {
            ensureAnotherActiveAdmin(admins, u);
        }
        u.setDisplayName(name);
        u.setRole(role);
        return u;
    }

    /** US-07: Gesperrte Konten können sich nicht anmelden; künftige Buchungen werden storniert. */
    @Transactional
    public int lock(Long id) {
        List<AppUser> admins = users.lockAllByRole(Role.ADMIN);
        AppUser u = get(id);
        if (!u.isActive()) return 0;
        if (u.getRole() == Role.ADMIN) {
            ensureAnotherActiveAdmin(admins, u);
        }
        u.setActive(false);
        return bookingService.cancelFutureOfUser(u.getId(), CancelReason.USER_LOCKED);
    }

    @Transactional
    public void unlock(Long id) {
        AppUser u = get(id);
        u.setActive(true);
        u.setFailedAttempts(0);
        u.setLockedUntil(null);
    }

    @Transactional
    public String resetPassword(Long id) {
        AppUser u = get(id);
        String initial = generatePassword();
        u.setPasswordHash(encoder.encode(initial));
        u.setMustChangePassword(true);
        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        return initial;
    }

    @Transactional
    public void changeOwnPassword(Long id, String current, String newPassword, String confirm) {
        AppUser u = get(id);
        List<String> errors = new ArrayList<>();
        if (current == null || !encoder.matches(current, u.getPasswordHash())) {
            errors.add("Das aktuelle Passwort ist nicht korrekt.");
        }
        errors.addAll(passwordPolicyErrors(newPassword));
        if (newPassword != null && !newPassword.equals(confirm)) {
            errors.add("Die Wiederholung stimmt nicht mit dem neuen Passwort überein.");
        }
        if (newPassword != null && current != null && newPassword.equals(current)) {
            errors.add("Das neue Passwort muss sich vom bisherigen unterscheiden.");
        }
        if (!errors.isEmpty()) throw new BusinessException(errors);
        u.setPasswordHash(encoder.encode(newPassword));
        u.setMustChangePassword(false);
    }

    @Transactional
    public void registerFailedLogin(String email) {
        users.registerFailedLogin(email.strip(), MAX_FAILED_ATTEMPTS, Instant.now(clock).plus(LOCK_DURATION));
    }

    @Transactional
    public void registerSuccessfulLogin(String email) {
        users.resetFailedLogins(email.strip());
    }

    public static List<String> passwordPolicyErrors(String pw) {
        List<String> errors = new ArrayList<>();
        if (pw == null || pw.length() < 10) {
            errors.add("Das neue Passwort muss mindestens 10 Zeichen lang sein.");
        } else {
            if (pw.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
                errors.add("Das neue Passwort darf höchstens 72 Zeichen lang sein.");
            }
            if (!pw.matches(".*[A-Za-zÄÖÜäöüß].*") || !pw.matches(".*\\d.*")) {
                errors.add("Das neue Passwort muss mindestens einen Buchstaben und eine Ziffer enthalten.");
            }
        }
        return errors;
    }

    private void ensureAnotherActiveAdmin(List<AppUser> admins, AppUser target) {
        boolean another = admins.stream().anyMatch(a -> a.isActive() && !a.getId().equals(target.getId()));
        if (!another) {
            throw BusinessException.conflict(
                    "Es muss immer mindestens ein aktives Konto mit der Rolle Administration geben.");
        }
    }

    private static String validateEmail(String email) {
        String e = email == null ? "" : email.strip().toLowerCase();
        if (e.isEmpty() || e.length() > 254 || !EMAIL.matcher(e).matches()) {
            throw new BusinessException("Bitte eine gültige E-Mail-Adresse angeben.");
        }
        return e;
    }

    private static String validateName(String name) {
        String n = name == null ? "" : name.strip();
        if (n.length() < 2 || n.length() > 100) {
            throw new BusinessException("Der Name muss zwischen 2 und 100 Zeichen lang sein.");
        }
        return n;
    }

    static String generatePassword() {
        while (true) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 12; i++) {
                sb.append(PW_CHARS.charAt(RANDOM.nextInt(PW_CHARS.length())));
            }
            String pw = sb.toString();
            if (passwordPolicyErrors(pw).isEmpty()) return pw;
        }
    }
}
