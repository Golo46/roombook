# RoomBook – Reengineering KI-generierter Software

Programmierprojekt (W4WI_302) · DHBW Mosbach · Wintersemester 2026/27 · Dozent: Prof. Dr. Christian Schalles

RoomBook ist eine webbasierte Anwendung zur Buchung von Besprechungsräumen (25 Räume, 2 Standorte, ~300 Mitarbeitende).
In diesem Projekt wird die Anwendung **ausschließlich per KI** generiert (Phase 1), anhand von ISO/IEC 25010/25023 bewertet
und anschließend messbar reengineert.

> ⚠️ Nach Phase 1 (15.12.2026) wird die Baseline mit der anderen Gruppe **getauscht**. Bewertung und Reengineering laufen auf der Baseline der anderen Gruppe.

## Phasen & Termine

| Phase | Zeitraum | Inhalt | Ergebnis |
|---|---|---|---|
| Kick-off | 23.11.2026 | Aufgabe, Gruppen, Themenwahl | – |
| **0** | 24.11. – 29.11.2026 | Recherche, Setup, Kommunikation, Projektorga, Product Backlog | Repo, Backlog, Projektplan |
| **1** | 30.11. – 14.12.2026 | KI-gestützte Erstellung der Basis-Anwendung | Baseline + Prompt-Protokoll |
| **2** | 15.12.2026 – 10.01.2027 | Bewertungsrahmen (ISO 25010/25023) + Bewertung Baseline | Bewertungsrahmen, Bewertungsbericht |
| **3** | 11.01. – 25.01.2027 | Zielarchitektur, Reengineering, Nachmessung | Prototyp v1, Vorher-Nachher-Vergleich |
| Abschluss | tba | Präsentation + Live-Demo | Folien, Doku, Review |

**Dozententermine:** 30.11.2026 (Setup) · 15.12.2026 (Vorstellung KI-Anwendung + Übergabe) · 13.01.2027 (Bewertungsergebnisse)
**Gruppeneinteilung** in Moodle bis **Do, 26.11.2026**.

Details: [Projektplan](docs/00-projektmanagement/projektplan.md) · [Product Backlog](docs/00-projektmanagement/product-backlog.md) · [Entscheidungen](docs/00-projektmanagement/entscheidungen.md) · [Fragen an Dozent](docs/00-projektmanagement/fragen-dozent-30-11.md) · [KI-Nutzung](docs/ki-nutzung.md)

## Repo-Struktur

```
app/                         KI-generierte Anwendung (Phase 1: KEINE manuellen Änderungen!)
docs/
  00-projektmanagement/      Projektplan, Backlog, Meeting-Protokolle, Rollen
  01-spezifikation/          RoomBook-Spezifikation = einzige KI-Eingabe in Phase 1
  02-prompt-protokoll/       Alle Prompts + wesentliche Antworten (Phase 1)
  03-bewertungsrahmen/       ISO 25010/25023, Merkmale, Maße, Werkzeuge, Messaufbau
  04-bewertungsbericht/      Metriken Baseline, Ist-Architektur, AK-Prüfung, Schwachstellenkatalog
  05-reengineering/          Zielarchitektur, Design Patterns, Maßnahmen
  06-abschluss/              Nachmessung, Vorher-Nachher, Reflexion, Projekt-Review
  07-dokumentation/          Technische Doku + Benutzerdoku
```

## Arbeitsregeln

- **Phase 1:** Code entsteht nur durch das KI-Werkzeug. Fehler werden nur per Prompt behoben. Jeder Prompt landet im [Prompt-Protokoll](docs/02-prompt-protokoll/README.md). Keine Echtdaten, keine Zugangsdaten in die KI.
- **Ab Phase 2:** KI erlaubt, aber offenzulegen. KI-recherchierte Quellen selbst prüfen und Original zitieren.
- **Reengineering:** Jede Maßnahme ist über einen PR auf einen Befund (Issue mit Label `befund`) zurückführbar. Keine Neuentwicklung von Grund auf.
- Branches: `main` (geschützt) · `baseline` (eingefrorener Stand der übernommenen Baseline) · `feature/<issue>-<kurz>` bzw. `fix/B-<nr>-<kurz>`.
- Commits: `<typ>(<bereich>): <beschreibung> (#issue)` – z. B. `fix(auth): Login-Sperre nach 5 Fehlversuchen (#42)`.

## Team

| Name | Rolle | Verantwortungsbereich |
|---|---|---|
| Robin Burkert | Teamsprecher (Scrum Master), Doku | Kommunikation Dozent, Meetings, PM-Dokumentation, Präsentation, **Bewertungsrahmen/-bericht (Text)** (seit 15.12.2026) |
| Luca Bader | Development | Auth, Benutzer, Datenschutz, Security, Infrastruktur (US-01, US-07, US-09, NFA-02) |
| Lucas Ringer | Development | Räume, Suche, Buchung, Belegung, Auswertung (US-02 – US-06, US-08, NFA-04) |
| Fabian Groß | Finisher (QA), Product Owner | Abnahme Akzeptanzkriterien, Tests, Messaufbau, Endkontrolle aller Lieferobjekte, **technische Doku + Benutzerdoku** (seit 15.12.2026) |

Ramona Sommerfeld ist am 15.12.2026 aus der Gruppe ausgeschieden (E-013); ihre Doku-Aufgaben haben Robin und Fabian übernommen. An Phase 0/1 hat sie mitgewirkt.

KI-Werkzeug: **Claude Code** (Abstimmung mit Dozent: offen). Entscheidungen: [Entscheidungslog](docs/00-projektmanagement/entscheidungen.md)

Dozent erhält Zugriff auf das Repository (Vorgabe 3.5).
