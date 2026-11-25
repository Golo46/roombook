---
title: "RoomBook – Prompt-Protokoll Phase 1"
subtitle: "Programmierprojekt W4WI_302 · Lieferobjekt Phase 1"
author: "Robin Burkert · Ramona Sommerfeld · Luca Bader · Lucas Ringer · Fabian Groß"
date: "Stand: 25.11.2026"
lang: de-DE
---

# 1 Rahmen

| | |
|---|---|
| KI-Werkzeug | Claude (Claude Code), Modell Claude Opus 5.5 |
| Freigabe durch Dozent | noch ausstehend; Generierung erfolgte am 25.11.2026 **vor** der formellen Freigabe |
| Regeln | Code nur durch KI, keine manuelle Änderung, Fehler nur per Prompt, alle Prompts protokolliert, keine Echt- oder Zugangsdaten an die KI |
| Ablage im Repository | `docs/02-prompt-protokoll/` (Prompts wörtlich unter `prompts/`, Sitzungen unter `sessions/`) |

# 2 Übersicht

| Nr. | Datum | Person | Zweck | Ergebnis |
|---|---|---|---|---|
| P-001 | 25.11.2026 | Luca Bader | Initiale Generierung aus der Spezifikation | lauffähige Anwendung, keine weiteren Prompts nötig |

Bis zur Übergabe wurde kein weiterer Prompt gestellt.

# 3 Sitzung 01 – 25.11.2026

| | |
|---|---|
| Start / Ende | ca. 13:13 – 13:35 Uhr |
| Umgebung | frische KI-Sitzung ohne Projektkontext, leeres Arbeitsverzeichnis mit Ordner `app/` |
| Ergebnis | 79 Dateien, übernommen nach `app/` (Commit „feat(baseline) … (P-001)“) |

## 3.1 Prompt P-001 (wörtlich)

Der Prompt besteht aus dem Startprompt, der unveränderten Spezifikation (Abschnitt 3 der Aufgabenstellung) und einem kurzen Hinweis zur Umgebung. Die Umbruchpfeile (↪) entstehen nur beim Druck. Das Original steht in `prompts/P-001.txt`.

```text
Erstelle im Ordner app/ eine lauffähige Webanwendung nach der folgenden Spezifikation.

Technische Rahmenbedingungen (Entscheidung der Projektgruppe):
- Backend: Java 21, Spring Boot 3, Maven
- Datenbank: PostgreSQL 16
- Frontend: serverseitig gerendert mit Thymeleaf
- Start der gesamten Anwendung inkl. Datenbank mit `docker compose up` aus dem Ordner app/
- Lege eine kurze README in app/ mit Start-Anleitung und den Zugangsdaten eines initialen Admin-Kontos an (nur Testdaten)

Spezifikation:

RoomBook ist eine webbasierte Anwendung zur Buchung von Besprechungsräumen.

## 3.1 Kontext

Ein mittelständisches Unternehmen mit rund 300 Mitarbeitenden an zwei Standorten verwaltet 25 Besprechungsräume bisher über eine geteilte Excel-Tabelle. Doppelbuchungen, verwaiste Reservierungen und fehlende Auswertungen sind die Folge. RoomBook soll die Tabelle ablösen.

## 3.2 Rollen

| Rolle | Beschreibung |
|---|---|
| Mitarbeitende | sucht und bucht Räume, verwaltet eigene Buchungen |
| Facility Management | verwaltet Räume, sieht alle Buchungen, erstellt Auswertungen |
| Administration | verwaltet Benutzerkonten und Rollen |

Ein Konto hat genau eine Rolle.

## 3.3 User Stories und Akzeptanzkriterien

**US-01 Anmeldung.** Als Benutzer möchte ich mich mit E-Mail-Adresse und Passwort anmelden, damit nur Berechtigte die Anwendung nutzen.
- Passwörter werden ausschließlich als Hash mit einem dafür vorgesehenen Verfahren gespeichert (z. B. bcrypt oder Argon2).
- Nach fünf aufeinanderfolgenden Fehlversuchen ist das Konto 15 Minuten gesperrt.
- Eine Sitzung endet nach 30 Minuten Inaktivität. Eine Abmeldung ist jederzeit möglich.

**US-02 Räume verwalten.** Als Facility Management möchte ich Räume anlegen, bearbeiten und deaktivieren, damit der Raumbestand aktuell ist.
- Ein Raum hat Name (eindeutig je Standort), Standort, Kapazität (1 bis 200 Personen), Ausstattung (Mehrfachauswahl: Beamer, Videokonferenz, Whiteboard) und Barrierefreiheit (ja/nein).
- Deaktivierte Räume sind nicht buchbar und erscheinen nicht in der Suche.
- Beim Deaktivieren werden alle künftigen Buchungen des Raums storniert. Betroffene sehen beim nächsten Aufruf einen Hinweis.
- Räume werden nie physisch gelöscht, damit Auswertungen erhalten bleiben.

**US-03 Freie Räume suchen.** Als Mitarbeitende möchte ich freie Räume nach meinen Kriterien finden.
- Filter: Datum, Beginn, Ende, Standort, Mindestkapazität, Ausstattung, Barrierefreiheit.
- Es erscheinen nur Räume, die im gesamten Zeitraum frei sind.
- Die Ergebnisse sind nach Kapazität aufsteigend sortiert, damit kleine Räume zuerst vergeben werden.

**US-04 Raum buchen.** Als Mitarbeitende möchte ich einen freien Raum für einen Zeitraum buchen.
- Buchbar sind Montag bis Freitag, 08:00 bis 20:00 Uhr, im 15-Minuten-Raster.
- Eine Buchung dauert mindestens 15 Minuten und höchstens 4 Stunden.
- Gebucht werden kann frühestens ab der nächsten vollen Viertelstunde und höchstens 60 Tage im Voraus.
- Pflichtangaben sind Titel (3 bis 100 Zeichen) und Teilnehmerzahl. Die Teilnehmerzahl darf die Kapazität nicht überschreiten.
- Buchungen desselben Raums dürfen sich nicht überschneiden. Das gilt auch bei gleichzeitigen Anfragen: Von zwei parallelen Anfragen für denselben Slot ist genau eine erfolgreich.
- Mitarbeitende haben höchstens 10 künftige Buchungen gleichzeitig.
- Alle Zeiten gelten in der Zeitzone Europe/Berlin, auch über die Umstellung auf Sommer- oder Winterzeit hinweg.

**US-05 Eigene Buchungen verwalten.** Als Mitarbeitende möchte ich meine Buchungen einsehen, ändern und stornieren.
- Die Übersicht trennt künftige und vergangene Buchungen.
- Ändern und Stornieren ist bis eine Stunde vor Beginn möglich. Für Änderungen gelten alle Regeln aus US-04.
- Mitarbeitende können ausschließlich eigene Buchungen ändern oder stornieren, auch über die API.

**US-06 Belegung einsehen.** Als Benutzer möchte ich die Wochenbelegung eines Raums sehen.
- Die Wochenansicht zeigt pro Raum alle Buchungen von Montag bis Freitag.
- Mitarbeitende sehen bei fremden Buchungen nur „belegt“, weder Titel noch Person.
- Facility Management sieht Titel, buchende Person und Teilnehmerzahl.

**US-07 Benutzer verwalten.** Als Administration möchte ich Benutzerkonten anlegen, Rollen zuweisen und Konten sperren.
- Die E-Mail-Adresse ist eindeutig. Beim Anlegen wird ein Initialpasswort vergeben, das bei der ersten Anmeldung geändert werden muss.
- Gesperrte Konten können sich nicht anmelden. Ihre künftigen Buchungen werden storniert.
- Es muss immer mindestens ein aktives Konto mit der Rolle Administration geben.

**US-08 Auslastung auswerten.** Als Facility Management möchte ich die Auslastung der Räume auswerten, um den Raumbestand zu planen.
- Auslastung je Raum in Prozent für einen wählbaren Zeitraum. Bezugsgröße ist die buchbare Zeit nach US-04.
- Stornierte Buchungen zählen nicht zur Auslastung.
- Die Auswertung lässt sich als CSV-Datei exportieren.

**US-09 Datenschutz.** Als Unternehmen möchte ich personenbezogene Daten DSGVO-konform verarbeiten.
- Zwölf Monate nach Ende einer Buchung werden Titel und buchende Person automatisch entfernt. Die Buchung bleibt für Auswertungen anonym erhalten.
- Benutzer können ihre gespeicherten Daten als JSON-Datei abrufen (Art. 15 und 20 DSGVO).

## 3.4 Nicht-funktionale Anforderungen

| Nr. | Anforderung |
|---|---|
| NFA-01 | Web-Oberfläche auf Deutsch, nutzbar auf Desktop und Tablet |
| NFA-02 | REST-API, dokumentiert als OpenAPI-Spezifikation |
| NFA-03 | Alle Eingaben werden serverseitig validiert. Fehlermeldungen sind für Benutzer verständlich. |
| NFA-04 | Suche und Buchung antworten in unter einer Sekunde bei 50 Räumen und 10.000 Buchungen |

## 3.5 Technische Vorgaben

- Backend: Java mit Spring Boot oder Python oder begründete Alternative. Die Gruppe legt sich vor Phase 1 fest.
- Datenbank: PostgreSQL oder begründete Alternative.
- Frontend: frei wählbar, z. B. serverseitiges Rendering oder eine Single-Page-Anwendung.
- Versionsverwaltung: Git-Repository. Der Dozent erhält Zugriff.


---
Umgebung: Arbeitsverzeichnis ist /home/claude/baseline-gen (Projektordner app/ darin). Arbeite ausschließlich in diesem Verzeichnis. Java 21, Maven 3.9 und Docker (inkl. docker compose) sind installiert; Maven ist bereits auf einen erreichbaren Mirror von Maven Central konfiguriert. Melde am Ende kurz, was du erstellt hast und wie du die Lauffähigkeit geprüft hast.
```

## 3.2 Wesentliche Antwort der KI (zusammengefasst)

- **Erstellt:** Spring-Boot-3.5-Anwendung mit Java 21 und Maven, PostgreSQL 16 mit Flyway-Migration und einer Datenbankregel gegen überlappende Buchungen, Thymeleaf-Oberfläche, REST-API mit OpenAPI und Swagger UI, Dockerfile, `docker-compose.yml` und README mit Testzugängen.
- **Testdaten:** 4 Konten, 2 Standorte, 25 Räume.
- **Selbstprüfung der KI:**
  - `mvn package` mit 12 Unit-Tests
  - Start per Docker Compose
  - Prüfung der User Stories per curl, darunter 30 parallele Buchungsanfragen (genau 1 erfolgreich), das Limit von 10 Buchungen, 403 bei fremden Buchungen und die Anonymisierung nach 12 Monaten
  - Antwortzeiten bei rund 11.500 Buchungen: Suche ca. 85 ms, Buchung ca. 150 ms
- **Während der Sitzung selbst behoben:** zwei Fehler in Templates.
- **Annahmen der KI:** siehe Dokument „KI-Anwendung (Baseline)“, Abschnitt 3.3.
- **Einschränkung laut KI:** In der Generierungsumgebung hatten Container kein direktes Internet. Den Docker-Build hat die KI daher nur in einer Kopie mit Proxy-Einstellungen getestet.

## 3.3 Gegenprüfung durch das Team (ohne Codeänderung)

- `mvn package`: Build erfolgreich, Tests grün.
- App-JAR gegen einen Datenbank-Container gestartet: `/login`, `/v3/api-docs` und `GET /api/rooms` antworten mit HTTP 200.
- `docker compose up --build` mit **unverändertem** Dockerfile auf einem MacBook (25.11.2026, 13:53 Uhr): erfolgreich. Ein erster Versuch scheiterte an zu wenig Speicher auf dem Rechner, das war kein Code-Problem und brauchte keinen Prompt.
