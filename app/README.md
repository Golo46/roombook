# RoomBook

Webanwendung zur Buchung von Besprechungsräumen (Java 21, Spring Boot 3, PostgreSQL 16, Thymeleaf).

## Start

Voraussetzung: Docker mit Docker Compose.

```bash
cd app
docker compose up --build
```

Der erste Start dauert einige Minuten, weil Maven die Abhängigkeiten im Container lädt.
Danach ist die Anwendung erreichbar unter:

| Was | URL |
|---|---|
| Web-Oberfläche | http://localhost:8080 |
| OpenAPI-Spezifikation (JSON) | http://localhost:8080/v3/api-docs |
| Swagger UI | http://localhost:8080/swagger-ui.html |

Stoppen: `docker compose down`. Datenbank zurücksetzen: `docker compose down -v`.

## Zugangsdaten (nur Testdaten)

Beim ersten Start mit leerer Datenbank werden diese Konten angelegt:

| Rolle | E-Mail | Passwort |
|---|---|---|
| **Administration (initiales Admin-Konto)** | `admin@roombook.local` | `Admin-RoomBook-2026` |
| Facility Management | `facility@roombook.local` | `Facility-2026` |
| Mitarbeitende | `mitarbeiter@roombook.local` | `Mitarbeiter-2026` |
| Mitarbeitende | `kollegin@roombook.local` | `Kollegin-2026` |

Außerdem werden 2 Standorte und 25 Räume angelegt. Die Zugangsdaten des Admin-Kontos und die Testdaten
lassen sich in `docker-compose.yml` über `ROOMBOOK_ADMIN_EMAIL`, `ROOMBOOK_ADMIN_PASSWORD` und
`ROOMBOOK_DEMO_DATA` ändern. Neu angelegte Konten bekommen ein Initialpasswort, das bei der ersten Anmeldung
geändert werden muss.

## REST-API

Die API liegt unter `/api` und nutzt HTTP Basic mit denselben Konten (gleiche Sperrlogik). Beispiel:

```bash
curl -u mitarbeiter@roombook.local:Mitarbeiter-2026 \
  "http://localhost:8080/api/rooms/search?date=2026-12-01&start=09:00&end=10:00&minCapacity=4&equipment=BEAMER"

curl -u mitarbeiter@roombook.local:Mitarbeiter-2026 -H 'Content-Type: application/json' \
  -d '{"roomId":1,"date":"2026-12-01","start":"09:00","end":"10:00","title":"Abstimmung","participants":3}' \
  http://localhost:8080/api/bookings
```

Fehler kommen als JSON mit deutscher Meldung zurück (`422` Regelverstoß, `409` Konflikt bzw. Überschneidung,
`403` fehlende Berechtigung).

## Umsetzung der Anforderungen (Kurzüberblick)

- **US-01:** bcrypt-Hashes. Nach 5 Fehlversuchen in Folge 15 Minuten Sperre. Die Sitzung läuft nach
  30 Minuten Inaktivität ab (`server.servlet.session.timeout`). Abmelden geht über die Navigation.
- **US-02:** Räume werden nie gelöscht, nur deaktiviert. Beim Deaktivieren werden künftige Buchungen
  storniert, und Betroffene sehen beim nächsten Seitenaufruf einen Hinweis.
- **US-04:** Überschneidungen verhindert eine PostgreSQL-Exclusion-Constraint (`btree_gist`). Damit ist auch
  bei parallelen Anfragen genau eine erfolgreich. Das Limit von 10 künftigen Buchungen ist über eine Zeilensperre
  auf dem Benutzerkonto gegen parallele Anfragen abgesichert. Zeiten werden als `timestamptz` gespeichert und in
  Europe/Berlin geprüft, auch über die Zeitumstellung hinweg.
- **US-06:** Mitarbeitende (und Administration) sehen bei fremden Buchungen nur „belegt“. Facility Management
  sieht Titel, Person und Teilnehmerzahl.
- **US-07:** Mindestens ein aktives Admin-Konto bleibt immer erhalten, auch bei parallelen Änderungen.
  Wird ein Konto gesperrt, werden seine Sitzungen sofort beendet und seine künftigen Buchungen storniert.
- **US-08:** Auslastung = gebuchte Zeit / (Werktage Mo–Fr × 12 h) je Raum. Export als CSV (Semikolon, UTF-8).
- **US-09:** Ein Job läuft beim Start und danach stündlich. Er entfernt Titel und Person aus Buchungen, deren
  Ende mehr als 12 Monate zurückliegt. Die Datenauskunft gibt es als JSON unter „Mein Konto“ bzw. `GET /api/me/export`.

### Getroffene Annahmen

- Alle Rollen dürfen Räume suchen und buchen. Die Buchungsregeln (auch das Limit von 10) gelten für alle.
- „Künftige Buchung“ heißt: Der Beginn liegt in der Zukunft.
- „Höchstens 60 Tage im Voraus“ heißt: Das Buchungsdatum liegt höchstens 60 Kalendertage nach dem heutigen Tag.
- Feiertage zählen in der Auslastung als buchbare Zeit, weil die Spezifikation keinen Feiertagskalender vorsieht.
- Passwortrichtlinie: mindestens 10 Zeichen, mindestens ein Buchstabe und eine Ziffer.

## Entwicklung ohne Docker

```bash
docker compose up -d db          # nur die Datenbank (Port intern; ggf. "ports: ['5432:5432']" ergänzen)
mvn spring-boot:run              # nutzt jdbc:postgresql://localhost:5432/roombook
mvn test                         # Unit-Tests (Zeitregeln inkl. Sommer-/Winterzeit, Auslastung)
```
