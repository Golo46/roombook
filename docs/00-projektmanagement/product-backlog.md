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

| Befund | Merkmal | Schwere | Aufwand | Issue | Status |
|---|---|---|---|---|---|
| B-001 | | | | | |
