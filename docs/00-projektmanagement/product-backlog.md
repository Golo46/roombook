# Product Backlog

Die Items liegen als GitHub Issues vor (Labels `user-story`, `nfa`, `setup`, `befund`). Diese Datei ist die Übersicht.

## Phase 1 – Basis-Anwendung (Prüfmaßstab funktionale Eignung)

| ID | Titel | Prio | Akzeptanzkriterien |
|---|---|---|---|
| US-01 | Anmeldung | Must | 3 |
| US-02 | Räume verwalten | Must | 4 |
| US-03 | Freie Räume suchen | Must | 3 |
| US-04 | Raum buchen | Must | 7 |
| US-05 | Eigene Buchungen verwalten | Must | 3 |
| US-06 | Belegung einsehen | Should | 3 |
| US-07 | Benutzer verwalten | Must | 3 |
| US-08 | Auslastung auswerten | Should | 3 |
| US-09 | Datenschutz | Should | 2 |
| NFA-01 | Web-UI Deutsch, Desktop + Tablet | Must | |
| NFA-02 | REST-API mit OpenAPI | Must | |
| NFA-03 | Serverseitige Validierung, verständliche Fehler | Must | |
| NFA-04 | < 1 s bei 50 Räumen / 10.000 Buchungen | Should | |

Summe: **31 Akzeptanzkriterien** + 4 NFA → Basis für Erfüllungsgrad.

> Prio dient nur der Planung/Prüfung. In Phase 1 wird die gesamte Spezifikation unverändert an die KI gegeben.

## Phase 3 – Reengineering

Entsteht aus dem Schwachstellenkatalog (Issues mit Label `befund`, Vorlage „Befund / Schwachstelle“).
Priorisierung: **Schwere (hoch/mittel/niedrig) × Aufwand (S/M/L)** – Sicherheitsbefunde immer Pflicht.

| Rang | Befund | Merkmal | Schwere | Aufwand | Issue | Status |
|---|---|---|---|---|---|---|
| 1 | B-005 Keine Lock-Dateien | Sicherheit | mittel | S | #44 | behoben (Commit `0f01ea1`) |
| 1 | B-006 Fehlende Sicherheitsheader | Sicherheit | niedrig | S | #45 | behoben (Commit `2be6c03`) |
| 2 | B-007 Paralleler Statuswechsel: 404 statt 409 | Funktionale Eignung | mittel | S | #46 | behoben (PR #52) |
| 3 | B-001 SQL-Dispatcher `ef_claims`/`ef_admin` zu komplex | Wartbarkeit | mittel | L | #40 | behoben (PR #52, #53) |
| 4 | B-002 Sehr komplexe React-Komponenten | Wartbarkeit | mittel | M | #41 | behoben (PR #55, #57) |
| 4 | B-008 Fachlogik nur in der DB, untypisierte Schnittstelle | Wartbarkeit | mittel | L | #47 | behoben (PR #54) |
| 5 | B-003 `gateway.request` und `api.ts:api` zu komplex | Wartbarkeit | niedrig | S | #42 | behoben (Commit `035870a`, PR #55, #57) |
| 5 | B-004 Verstöße gegen Codierregeln (Ruff) | Wartbarkeit | niedrig | S | #43 | behoben (Commit `035870a`, PR #56, #58) |
| 6 | B-010 Lücken in der Testabdeckung | Wartbarkeit (Testbarkeit) | mittel | M | #49 | behoben (PR #54, #55, #56) |
| 7 | B-009 Doppelte Regeln in Python und SQL | Wartbarkeit | niedrig | M | #48 | behoben (PR #56) |
| 8 | B-011 NFA-04 in der Cloud bei Kaltstarts verletzt | Leistungseffizienz | niedrig | M | #50 | keine Codeänderung, im Bericht eingeordnet |

Rang = beschlossene Reihenfolge (E-012). Prüfmaßstab ab Phase 2 ist die ExpenseFlow-Spezifikation (33 Akzeptanzkriterien + 4 NFA, Thema V10 Abschnitt 4).
