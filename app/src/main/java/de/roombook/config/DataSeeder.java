package de.roombook.config;

import de.roombook.domain.Equipment;
import de.roombook.domain.Location;
import de.roombook.domain.Role;
import de.roombook.domain.Room;
import de.roombook.repo.LocationRepository;
import de.roombook.repo.RoomRepository;
import de.roombook.repo.UserRepository;
import de.roombook.service.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;

/**
 * Legt beim ersten Start (leere Datenbank) ein initiales Admin-Konto an und – optional – Testdaten.
 * Nur für Test- und Demozwecke.
 */
@Component
public class DataSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserRepository users;
    private final LocationRepository locations;
    private final RoomRepository rooms;
    private final UserService userService;

    @Value("${roombook.seed.admin-email}")
    private String adminEmail;
    @Value("${roombook.seed.admin-password}")
    private String adminPassword;
    @Value("${roombook.seed.demo-data:true}")
    private boolean demoData;

    public DataSeeder(UserRepository users, LocationRepository locations, RoomRepository rooms, UserService userService) {
        this.users = users;
        this.locations = locations;
        this.rooms = rooms;
        this.userService = userService;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.count() > 0) return;
        userService.createSeedUser(adminEmail, "Initiale Administration", Role.ADMIN, adminPassword);
        log.info("Initiales Admin-Konto {} angelegt.", adminEmail);
        if (!demoData) return;

        userService.createSeedUser("facility@roombook.local", "Frieda Facility", Role.FACILITY, "Facility-2026");
        userService.createSeedUser("mitarbeiter@roombook.local", "Max Mitarbeiter", Role.EMPLOYEE, "Mitarbeiter-2026");
        userService.createSeedUser("kollegin@roombook.local", "Klara Kollegin", Role.EMPLOYEE, "Kollegin-2026");

        Location nord = locations.save(new Location("Standort Nord"));
        Location sued = locations.save(new Location("Standort Süd"));
        int[] caps = {4, 6, 8, 10, 12, 16, 20, 30, 50, 100, 6, 8, 12};
        for (int i = 0; i < 13; i++) {
            rooms.save(new Room("N-" + (101 + i), nord, caps[i], equipment(i), i % 3 != 2));
        }
        for (int i = 0; i < 12; i++) {
            rooms.save(new Room("S-" + (201 + i), sued, caps[i], equipment(i + 1), i % 2 == 0));
        }
        log.info("Testdaten angelegt: 2 Standorte, 25 Räume, 3 weitere Konten.");
    }

    private static EnumSet<Equipment> equipment(int i) {
        EnumSet<Equipment> s = EnumSet.noneOf(Equipment.class);
        if (i % 2 == 0) s.add(Equipment.WHITEBOARD);
        if (i % 3 != 0) s.add(Equipment.BEAMER);
        if (i >= 4) s.add(Equipment.VIDEO_CONFERENCE);
        return s;
    }
}
