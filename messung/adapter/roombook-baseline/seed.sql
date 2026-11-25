-- Testdaten für NFA-04: 50 Räume und genau 10.000 Buchungen.
-- Läuft gegen eine FRISCHE Datenbank (nach dem ersten App-Start mit Demo-Daten: 2 Standorte, 25 Räume).
-- Künftige Seed-Buchungen liegen nur in den nächsten 30 Tagen; der Lasttest bucht ab Tag 31,
-- damit er nicht mit Seed-Daten kollidiert.

BEGIN;

-- 25 zusätzliche Räume (insgesamt 50), verteilt auf die vorhandenen Standorte
INSERT INTO rooms (name, location_id, capacity, accessible, active)
SELECT 'Mess-' || lpad(g::text, 2, '0'),
       (SELECT id FROM locations ORDER BY id LIMIT 1 OFFSET (g % (SELECT count(*) FROM locations))),
       4 + (g * 7) % 40,
       g % 3 = 0,
       TRUE
FROM generate_series(1, 25) AS g;

INSERT INTO room_equipment (room_id, equipment)
SELECT r.id, e
FROM rooms r
CROSS JOIN unnest(ARRAY['BEAMER', 'VIDEO_CONFERENCE', 'WHITEBOARD']) AS e
WHERE r.name LIKE 'Mess-%' AND (r.id + length(e)) % 2 = 0;

-- 100 Seed-Konten (können sich nicht anmelden: ungültiger Hash)
INSERT INTO users (email, display_name, password_hash, role, active, must_change_password)
SELECT 'seed' || g || '@messung.local', 'Seed ' || g, '!seed-kein-login', 'EMPLOYEE', TRUE, FALSE
FROM generate_series(1, 100) AS g;

-- 10.000 Buchungen: je Raum 200 Werktage (rückwärts ab heute+30 Tage), 1 Buchung pro Tag und Raum
WITH tage AS (
    SELECT d::date AS tag, row_number() OVER (ORDER BY d DESC) AS nr
    FROM generate_series(current_date + 30, current_date - 400, interval '-1 day') AS d
    WHERE extract(isodow FROM d) < 6
),
raeume AS (
    SELECT id, row_number() OVER (ORDER BY id) AS rnr FROM rooms WHERE active
    ORDER BY id LIMIT 50
),
seed_user AS (
    SELECT id, row_number() OVER (ORDER BY id) AS unr FROM users WHERE email LIKE 'seed%@messung.local'
)
INSERT INTO bookings (room_id, user_id, title, participants, start_time, end_time, status)
SELECT r.id,
       u.id,
       'Messung ' || t.tag,
       1,
       (t.tag + time '08:00' + ((r.rnr % 8) * interval '1 hour')) AT TIME ZONE 'Europe/Berlin',
       (t.tag + time '09:00' + ((r.rnr % 8) * interval '1 hour')) AT TIME ZONE 'Europe/Berlin',
       'ACTIVE'
FROM raeume r
JOIN tage t ON t.nr <= 200
JOIN seed_user u ON u.unr = ((r.rnr * 200 + t.nr) % 100) + 1;

COMMIT;

SELECT (SELECT count(*) FROM rooms) AS raeume, (SELECT count(*) FROM bookings) AS buchungen;
