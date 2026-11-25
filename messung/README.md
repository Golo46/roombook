# Messaufbau (Phase 2 + Nachmessung Phase 3)

> **Status:** Entwurf, KI-unterstützt (siehe `docs/ki-nutzung.md`). Welche Maße in den Bewertungsrahmen kommen, entscheidet die Gruppe. Das Skript liefert nur die Rohwerte dafür.

Die Aufgabe verlangt einen Messaufbau, der sich **nach dem Reengineering identisch wiederholen lässt**. Deshalb:
- alle Werkzeuge in **fester Version** (`config/messung.conf`, `tools/pom.xml`)
- fester PMD-Regelsatz (`config/pmd-ruleset.xml`)
- Analysen laufen auf einer **Kopie** der App, die App selbst wird nicht verändert
- jede Messung schreibt App-Commit und Messaufbau-Commit in `meta.txt`
- `tools/vergleich.py` stellt zwei Messungen gegenüber (Vorher/Nachher)

## Voraussetzungen

Java 21, Maven 3.9, Docker (mit Compose), Python 3, Internet (Maven Central, Docker Hub, api.osv.dev).

## Ablauf

```bash
# Vorher: fremde Baseline messen (App-Ordner = Ordner mit docker-compose.yml)
messung/run.sh app baseline-extern

# Nachher: nach dem Reengineering, gleicher Aufruf, anderes Label
messung/run.sh app nachher

# Gegenüberstellung
messung/tools/vergleich.py messung/ergebnisse/baseline-extern messung/ergebnisse/nachher > docs/06-abschluss/vergleich.md

# Optional SonarQube (braucht ~3 GB RAM)
messung/run.sh app baseline-extern sonar summary
```

Einzelne Stufen gehen auch: `static deps app perf zap sonar summary`.

Die Ergebnisse landen in `messung/ergebnisse/<label>/`: `zusammenfassung.md`, `kennzahlen.json` und die Rohberichte. Funktionale Eignung (Akzeptanzkriterien) wird manuell nach `docs/04-bewertungsbericht/abnahme-testfaelle.md` geprüft. Das Ergebnis legst du als `ak-ergebnis.csv` (Spalten `AK;Ergebnis`, Werte E/T/N/A) in den Ergebnisordner. Danach berechnet `summary` den Erfüllungsgrad.

## Was gemessen wird

| Stufe | Werkzeug | Kennzahlen | Mögliches Merkmal (ISO 25010) |
|---|---|---|---|
| static | Maven + JaCoCo | Testanzahl, Zeilen- und Zweigabdeckung | Wartbarkeit → Testbarkeit |
| static | PMD 7 | zyklomatische und kognitive Komplexität je Methode, Anteil Methoden ≤ Schwellwert, God Classes, Kopplung, Verstöße pro 1.000 LOC | Wartbarkeit → Modularität, Analysierbarkeit, Modifizierbarkeit |
| static | PMD-CPD | duplizierte Zeilen (Anteil) | Wartbarkeit → Wiederverwendbarkeit, Modifizierbarkeit |
| static | PMD (security, errorprone) | Verstöße | Sicherheit, Zuverlässigkeit |
| deps | OSV-Datenbank | Abhängigkeiten mit bekannten Schwachstellen | Sicherheit |
| zap | OWASP ZAP Baseline (passiv) | Warnungen nach Risiko | Sicherheit |
| perf | k6 | p95, Mittel und Max je Suche/Buchung, Fehlerquote bei 50 Räumen / 10.000 Buchungen | Leistungseffizienz → Zeitverhalten (NFA-04) |
| sonar | SonarQube Community | Komplexität, Duplikate, Code Smells, technische Schuld, Bugs, Schwachstellen, Hotspots | Wartbarkeit, Zuverlässigkeit, Sicherheit |
| manuell | Abnahme-Testfälle | Erfüllungsgrad der 31 AK | Funktionale Eignung |

Die Zuordnung zu den konkreten Qualitätsmaßen der ISO/IEC 25023 (IDs, Formeln) erfolgt im Bewertungsrahmen (`docs/03-bewertungsrahmen`) und muss am Normtext geprüft werden.

## Anpassung an eine andere Baseline (Adapter)

Allgemein und für jede Java/Maven-App nutzbar: `static`, `deps`, `zap`, `sonar`, `summary`.
**Baseline-spezifisch** ist nur der Ordner `adapter/<name>/`:

| Datei | Inhalt |
|---|---|
| `adapter.conf` | Befehl für SQL auf der App-DB, Testkonto, Startseite |
| `seed.sql` | Testdaten für NFA-04 (50 Räume, 10.000 Buchungen) passend zum Datenbankschema |
| `perf.js` | API-Aufrufe für Suche und Buchung |

Für die fremde Baseline: `adapter/roombook-baseline` kopieren (z. B. `adapter/extern`), anpassen, in `config/messung.conf` `ADAPTER=extern` setzen. **Der Adapter wird dann für Vorher und Nachher identisch verwendet.** Nutzt die fremde Baseline Python statt Java, müssen `static` und `deps` ersetzt werden (z. B. radon, coverage.py, pip-audit). Das ist im Bewertungsrahmen zu begründen.

## Probelauf (25.11.2026)

Der Aufbau wurde an unserer eigenen Baseline getestet. Getestet sind `static`, `deps`, `app` (nur Testdaten), `perf`, `zap`, `summary` und `vergleich.py`. Die statische Messung lieferte bei Wiederholung identische Werte und lief auch aus einem frischen Klon.

**Die Messwerte stehen bewusst nicht im Repo.** Unsere Baseline wird von der anderen Gruppe bewertet, und deren Messung soll unabhängig bleiben. Ergebnisse landen deshalb nur lokal unter `messung/ergebnisse/` (per `.gitignore` ausgeschlossen). Die Bewertungsergebnisse zur fremden Baseline kommen als Bericht nach `docs/04-bewertungsbericht`.

**Nicht getestet:** `sonar`. SonarQube startete in der Probelauf-Umgebung nicht, weil zu wenig freier Speicher da war (es braucht 25 GB frei). Das Skript überspringt die Stufe dann mit einer Meldung. Auf einem Rechner mit genug Platz erneut probieren.
