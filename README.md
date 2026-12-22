# RoomBook – Reengineering KI-generierter Software

Programmierprojekt (W4WI_302) · DHBW Mosbach · Wintersemester 2026/27 · Dozent: Prof. Dr. Christian Schalles

Die Gruppe hat in Phase 1 die Anwendung **RoomBook** (Raumbuchung) ausschließlich per KI erstellen lassen. Am 15.12.2026 wurde
getauscht: Bewertet (ISO/IEC 25010/25023) und reengineert wird seitdem **ExpenseFlow** (Reisekostenabrechnung), die KI-generierte
Baseline der anderen Gruppe.

## Wo liegt was?

| Inhalt | Ort |
|---|---|
| **Reengineerte Anwendung ExpenseFlow** | Branch [`reengineering`](https://github.com/Golo46/roombook/tree/reengineering) |
| ExpenseFlow vor dem Umbau (unverändert) | Branch [`baseline`](https://github.com/Golo46/roombook/tree/baseline), Tag `v0-baseline-extern` |
| Eigene Phase-1-Anwendung RoomBook | `app/` in `main`, Tag `v0-baseline` |
| Dokumente und Abgabe-PDFs | `docs/`, `docs/abgabe/` in `main` |
| Messaufbau und Messergebnisse | `messung/`, `docs/04-bewertungsbericht/messung-vorher/`, `docs/05-reengineering/messungen/` |
| Unterschied vorher/nachher im Code | [`baseline...reengineering`](https://github.com/Golo46/roombook/compare/baseline...reengineering) |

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
app/                         RoomBook, eigene KI-generierte Anwendung aus Phase 1 (unverändert)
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
- Branches: `main` (nur per PR) · `baseline` (eingefrorener Stand der übernommenen Baseline) · `reengineering` (Umbau) · `feature/<issue>-<kurz>` bzw. `fix/B-<nr>-<kurz>`.
- Commits: `<typ>(<bereich>): <beschreibung> (#issue)` – z. B. `fix(auth): Login-Sperre nach 5 Fehlversuchen (#42)`.

## Team

| Name | Rolle | Verantwortungsbereich |
|---|---|---|
| Robin Burkert | Teamsprecher (Scrum Master), Doku | Kommunikation Dozent, Meetings, PM-Dokumentation, Präsentation, **Bewertungsrahmen/-bericht (Text)** (seit 15.12.2026) |
| Luca Bader | Development | Datenbank und Python-API (B-001, B-003 Gateway, B-005 – B-008), Messaufbau |
| Lucas Ringer | Development | Oberfläche React (B-002, B-003 `api.ts`) |
| Fabian Groß | Finisher (QA), Product Owner | Priorisierung, Abnahme Akzeptanzkriterien, Tests (B-004, B-009, B-010), Endkontrolle aller Lieferobjekte, **technische Doku + Benutzerdoku** (seit 15.12.2026) |

Ramona Sommerfeld ist am 15.12.2026 aus der Gruppe ausgeschieden (E-013); ihre Doku-Aufgaben haben Robin und Fabian übernommen. An Phase 0/1 hat sie mitgewirkt.

KI-Werkzeug: **Claude Code** (Abstimmung mit Dozent: offen). Entscheidungen: [Entscheidungslog](docs/00-projektmanagement/entscheidungen.md)

Dozent erhält Zugriff auf das Repository (Vorgabe 3.5).
