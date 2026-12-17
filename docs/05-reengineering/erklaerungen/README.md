# Erklärungen zum Reengineering – wer erklärt was

> Stand 17.12.2026, KI-unterstützt (Claude). Laut Aufgabenstellung (Abschnitt 5) muss **jedes Teammitglied den Code seines Verantwortungsbereichs in der Abschlusspräsentation erklären können**. Diese Seiten sind dafür gemacht: erst das Bild im Kopf, dann der Code zum Zeigen, dann typische Fragen mit Antworten.

| Person | Bereich | Datei | Befunde |
|---|---|---|---|
| Luca | Datenbank, Python-API, Messung | [luca-backend.md](luca-backend.md) | #40 B-001, #46 B-007, #47 B-008, #42 B-003 (Gateway), #44, #45 |
| Lucas | Oberfläche (React) | [lucas-frontend.md](lucas-frontend.md) | #41 B-002, #42 B-003 (`api.ts`) |
| Fabian | Tests, Qualität, Doku | [fabian-tests.md](fabian-tests.md) | #49 B-010, #48 B-009, #43 B-004 |
| Robin | Bericht, Bewertung, Projekt | [robin-bericht.md](robin-bericht.md) | #50 B-011, Vorher/Nachher, Reflexion |

## So nutzt ihr die Seiten

1. **Lesen** (20 Minuten): Abschnitt „Das Bild in einem Satz“ und „Vorher → Nachher“.
2. **Im Code mitlesen** (30 Minuten): Die Tabelle „Zeigen“ nennt Datei und Stelle. Öffnet sie im Branch `reengineering` bzw. im genannten PR.
3. **Laut üben**: Den Absatz „In 2 Minuten erklärt“ einmal frei vortragen.
4. **Fragen durchgehen**: Die Antworten zu den „Fragen des Dozenten“ in eigenen Worten sagen können.

## Gemeinsame Grundbegriffe

| Begriff | Bedeutung bei uns |
|---|---|
| **Baseline** | Unveränderter Code der anderen Gruppe, Tag `v0-baseline-extern` (`325e1a1`). Wird nie geändert. |
| **Befund (B-0xx)** | Ein Eintrag im Schwachstellenkatalog = GitHub-Issue mit Label `befund`. Jede Änderung verweist auf einen Befund. |
| **CCN** | Zyklomatische Komplexität: Anzahl unabhängiger Wege durch eine Funktion (jedes `if`, `&&`, `?:` … zählt). ≤ 10 gilt als gut wartbar. |
| **MMo-2-S** | Maß aus ISO 25023: Anteil der Funktionen mit CCN ≤ 10. |
| **MMo-1-G** | Maß aus ISO 25023 (Kopplung): Anteil der Module mit höchstens 5 Abhängigkeiten und ohne Zyklus. |
| **AK** | Akzeptanzkriterium aus der Spezifikation (33 Stück), automatisch über die API geprüft. |
| **Refactoring** | Struktur ändern, Verhalten gleich lassen (Fowler 2018). Genau das haben wir gemacht – **keine Neuentwicklung**. |
| **Nachweis „Verhalten gleich“** | Gleiche Tests vorher/nachher grün: 33 AK, SQL-Suite, Browser-Tests, OpenAPI-Schema byte-gleich. |

## Die drei Pflicht-Patterns auf einen Blick

| Pattern | Wo | Problem davor | Erklärt bei |
|---|---|---|---|
| **Chain of Responsibility** | `src/gateway.py` (Fehlerübersetzung) | eine Methode mit CCN 31 entschied alles | Luca |
| **Command** | SQL: eine Funktion je Operation; Python: `src/commands.py` | eine SQL-Funktion mit 10 Aktionen über `if p_action = …` | Luca |
| **Repository** | `src/repositories.py` | Aufrufe als Text (`rpc("claims", "create", …)`) ohne Typen | Luca |
| Container/Presentational + Custom Hooks (zusätzlich) | `frontend/` | Komponenten mit CCN 34–48 | Lucas |
