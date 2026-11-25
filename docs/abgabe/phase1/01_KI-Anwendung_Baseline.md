---
title: "RoomBook – KI-Anwendung (Baseline)"
subtitle: "Programmierprojekt W4WI_302 · Lieferobjekt Phase 1"
author: "Robin Burkert · Ramona Sommerfeld · Luca Bader · Lucas Ringer · Fabian Groß"
date: "Stand: 25.11.2026"
lang: de-DE
---

# 1 Überblick

| | |
|---|---|
| Anwendung | RoomBook – Buchung von Besprechungsräumen |
| Grundlage | Spezifikation „RoomBook“ (Aufgabenstellung, Abschnitt 3), unverändert |
| KI-Werkzeug | Claude (Claude Code), Modell Claude Opus 5.5 |
| Generiert am | 25.11.2026, ca. 13:13–13:35 Uhr |
| Manuelle Codeänderungen | keine |
| Repository | `github.com/Golo46/roombook`, Ordner `app/`, Tag `v0-baseline` |
| Prompt-Protokoll | separates Dokument „Prompt-Protokoll Phase 1“ |

**Hinweis:** Die Baseline wurde vor der formellen Freigabe des KI-Werkzeugs durch den Dozenten generiert. Wird Claude Code nicht freigegeben, generieren wir die Baseline mit dem freigegebenen Werkzeug neu.

# 2 Vorgehen

1. Das Team hat vor der Generierung den Tech-Stack festgelegt: Java 21, Spring Boot 3, PostgreSQL 16, Thymeleaf, Docker Compose.
2. Eine frische KI-Sitzung ohne Projektkontext erhielt genau einen Prompt (P-001). Er enthielt die Spezifikation, den Stack und die Vorgabe, die App mit `docker compose up` startbar zu machen. Hinweise zu Architektur, Tests oder Sicherheit gab es bewusst nicht.
3. Die KI arbeitete in einem leeren Verzeichnis. Sie hat die Anwendung erzeugt, gebaut und selbst getestet.
4. Das Team hat die Anwendung ohne Codeänderung gegengeprüft: Build, Tests und Start per Docker Compose auf einem MacBook.

# 3 Ergebnis

## 3.1 Technischer Umfang

| | |
|---|---|
| Sprache / Framework | Java 21, Spring Boot 3.5, Maven |
| Datenbank | PostgreSQL 16, Schema per Flyway-Migration (`V1__schema.sql`) |
| Oberfläche | Thymeleaf, 15 Templates, eigenes CSS (Desktop und Tablet) |
| Schnittstelle | REST-API unter `/api` (HTTP Basic), OpenAPI unter `/v3/api-docs`, Swagger UI |
| Umfang | 54 Java-Klassen, rund 3.300 Zeilen Java-Code inkl. Tests |
| Tests | 12 Unit-Tests, erzeugt von der KI |
| Betrieb | `Dockerfile` (mehrstufig) und `docker-compose.yml` (App und Datenbank) |

Die KI hat den Code in die Pakete `api`, `config`, `domain`, `repo`, `security`, `service` und `web` gegliedert. Eine Bewertung der Architektur folgt laut Aufgabenstellung erst in Phase 2 bzw. 3. Sie ist nicht Teil dieses Dokuments.

## 3.2 Start

```
cd app
docker compose up --build
```

Die Anwendung ist danach unter `http://localhost:8080` erreichbar. Testkonten (nur Testdaten):

| Rolle | E-Mail | Passwort |
|---|---|---|
| Administration | `admin@roombook.local` | `Admin-RoomBook-2026` |
| Facility Management | `facility@roombook.local` | `Facility-2026` |
| Mitarbeitende | `mitarbeiter@roombook.local` | `Mitarbeiter-2026` |
| Mitarbeitende | `kollegin@roombook.local` | `Kollegin-2026` |

Beim ersten Start legt die Anwendung außerdem 2 Standorte und 25 Räume an.

## 3.3 Von der KI getroffene Annahmen

Die KI hat Lücken der Spezifikation selbst geschlossen und das in der README dokumentiert:

- Alle Rollen dürfen suchen und buchen, das Limit von 10 Buchungen gilt für alle.
- „Künftige Buchung“ heißt: Der Beginn liegt in der Zukunft.
- „60 Tage im Voraus“ zählt in Kalendertagen ab heute.
- Feiertage gelten in der Auslastung als buchbare Zeit.
- Passwörter brauchen mindestens 10 Zeichen mit Buchstabe und Ziffer. Das ist eine eigene Regel der KI, die Spezifikation verlangt das nicht.

# 4 Prüfung der Lauffähigkeit

| Prüfung | Durch | Ergebnis |
|---|---|---|
| `mvn package` inkl. 12 Tests | KI und Team | erfolgreich |
| Start per Docker Compose | KI (mit Proxy-Anpassung in einer Kopie) | erfolgreich |
| Start per Docker Compose, unverändertes Dockerfile | Team, MacBook, 25.11.2026 | erfolgreich, Start in ca. 7 s |
| Login, Suche, Buchung über die Oberfläche | Team | funktioniert |
| `/v3/api-docs`, `GET /api/rooms` | Team | HTTP 200 |

Die KI hat in ihrer Sitzung zusätzlich mehrere Akzeptanzkriterien per curl geprüft. Sie meldete zum Beispiel, dass von 30 parallelen Buchungsanfragen auf denselben Termin genau eine erfolgreich war. Diese Angaben stammen von der KI und sind noch nicht unabhängig überprüft. Die systematische Prüfung aller Akzeptanzkriterien erfolgt in Phase 2.
