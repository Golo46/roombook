# Bewertungsrahmen (Phase 2) – ExpenseFlow

> **Status:** Entwurf 15.12.2026, KI-unterstützt (Claude, siehe `docs/ki-nutzung.md`).
> **Von der Gruppe zu entscheiden und zu begründen** (Aufgabenstellung Abschnitt 5): Auswahl des vierten Merkmals, Auswahl der Maße, Zielwerte.
> **Alle Maß-IDs, Bezeichnungen und Formeln am Normtext ISO/IEC 25023:2016 prüfen und mit Seitenangabe zitieren.** Die IDs unten stammen aus der Vorrecherche und sind nicht gegen das Original geprüft.

Bewertungsgegenstand: übernommene Baseline **ExpenseFlow**, Tag `expenseflow-baseline-v1.0.0` (Commit `325e1a1`), in unserem Repo `baseline` / `v0-baseline-extern`.
Prüfmaßstab für die funktionale Eignung: Spezifikation Abschnitt 4 (Thema V10), 33 Akzeptanzkriterien + 4 NFA.

## 1. Normen: Qualitätsmodell und Messmodell

| Ebene | Norm | Beispiel |
|---|---|---|
| Qualitätsmerkmal | ISO/IEC 25010 | Wartbarkeit |
| Teilmerkmal | ISO/IEC 25010 | Modularität |
| Qualitätsmaß (QM), mit ID, Formel, Messfunktion | ISO/IEC 25023 | MMo-1-G Kopplung von Komponenten, X = A/B |
| Qualitätsmaßelement (QME), Rohgröße | ISO/IEC 25021 / 25023 | A = Anzahl Komponenten ohne Auswirkung auf andere |

- 25010 legt fest, **was** Qualität ist (Merkmale, Teilmerkmale). 25023 legt fest, **wie** sie gemessen wird (Maße als Formeln aus QMEs, meist normiert auf 0…1, höher = besser).
- Suffix der Maß-ID: **G** = allgemein (Generic), **S** = speziell (Specific).
- Versionsproblem: 25023:2016 baut auf 25010:**2011** auf. 25010:2023 hat Merkmale umbenannt/ergänzt (u. a. Usability → Interaction Capability, Portability → Flexibility, neu Safety). Für die hier gewählten Merkmale (funktionale Eignung, Wartbarkeit, Sicherheit, Leistungseffizienz) ist die Zuordnung in beiden Ausgaben gleich. → Antwort Dozent zur gültigen Ausgabe eintragen: ______

## 2. Auswahl der Merkmale

| Merkmal | Pflicht? | Begründung |
|---|---|---|
| Funktionale Eignung | Pflicht | Prüfmaßstab = Akzeptanzkriterien der Spezifikation |
| Wartbarkeit | Pflicht | Kernfrage des Projekts: Wie wartbar ist KI-generierter Code? Grundlage für Refactoring/Patterns in Phase 3 |
| Sicherheit | Pflicht | Personen- und Finanzdaten, Rollen- und Objektrechte; alle Sicherheitsmängel müssen in Phase 3 behoben werden |
| **Leistungseffizienz** (eigene Wahl, Vorschlag) | – | 1) direkt durch NFA-04 gefordert und objektiv messbar; 2) die Erstellergruppe meldet selbst Überschreitungen (Kaltstarts bis 1,3 s), d. h. ein realer Befund ist zu erwarten; 3) Lasttest ist vollständig werkzeuggestützt und identisch wiederholbar; 4) Reengineering der Datenbank-/Gateway-Schicht wirkt direkt auf das Zeitverhalten – Vorher/Nachher wird sichtbar. Alternative wäre Zuverlässigkeit (Fehlertoleranz bei Datendienst-Ausfall), aber schwer reproduzierbar zu messen. |

## 3. Qualitätsmaße und Operationalisierung

W = werkzeuggestützt, M = manuell (Testfall-Protokoll). Zielwerte sind **Vorschläge**.

| # | Merkmal / Teilmerkmal | Maß (ISO/IEC 25023) | Operationalisierung (Formel, Datenquelle) | Erhebung | Zielwert |
|---|---|---|---|---|---|
| 1 | Funktionale Eignung / Vollständigkeit | **FCp-1-G** Funktionale Abdeckung | X = (E + 0,5·T) / 33 über alle AK; E/T/N/A nach [Abnahme-Testfällen](../04-bewertungsbericht/abnahme-testfaelle.md); A (abweichend) zählt 0 | W `ak_tests.py` | ≥ 0,95 |
| 2 | Funktionale Eignung / Korrektheit | **FCr-1-G** Funktionale Korrektheit | X = 1 − A/B; B = Testfälle mit festem Sollwert (Beträge, Pauschalen, Rundung, Fristen: AK-03.4, AK-04.1–04.4, AK-06.3, AK-08.1–08.2, AK-09.2), A = davon mit falschem Ergebnis | W `ak_tests.py` (19 Prüfpunkte) | 1,0 |
| 3 | Wartbarkeit / Modularität | **MMo-1-G** Kopplung von Komponenten | X = A/B; B = Module (Python + TypeScript), A = Module ohne Abhängigkeitszyklus und mit Fan-out ≤ 5 (Import-Graph) | W `kopplung.py` | ≥ 0,9 |
| 4 | Wartbarkeit / Modularität | **MMo-2-S** Angemessenheit der zyklomatischen Komplexität | X = 1 − A/B; B = Funktionen (Python, TypeScript **und SQL-Funktionen**), A = Funktionen mit CCN > 10 | W lizard + `sql_komplexitaet.py` | ≥ 0,95 und keine Funktion > 20 |
| 5 | Wartbarkeit / Wiederverwendbarkeit | **MRe-2-S** Konformität mit Codierregeln | X = A/B; B = Quellmodule, A = Module ohne Verstoß gegen festen Regelsatz (Ruff `config/ruff.toml`, ESLint `tools/node/eslint.config.mjs`) | W Ruff, ESLint | ≥ 0,9 |
| 6 | Sicherheit / Vertraulichkeit | **SCo-1-G** Zugriffskontrollierbarkeit | X = A/B; B = Berechtigungsprüfungen per API (fremde Abrechnung lesen/ändern/genehmigen/freigeben, fremde Belegdatei, fremder Datenexport, Admin-Funktionen ohne Rolle, Selbstgenehmigung), A = korrekt abgewiesen | W `ak_tests.py` (20 Prüfpunkte) | 1,0 |
| 7 | Sicherheit / Authentizität | **SAu-1-G** Hinlänglichkeit der Authentifizierungsmechanismen | X = A/B; B = geforderte Mechanismen (Hash bcrypt/Argon2, Sperre nach 5 Fehlversuchen/15 min, Timeout 30 min, Abmeldung, Initialpasswortwechsel, Sperre gesperrter Konten), A = korrekt umgesetzt | W `ak_tests.py` (15 Prüfpunkte) | 1,0 |
| 8 | Sicherheit / Verantwortlichkeit | **SAc-1-G** Vollständigkeit des Audit-Trails | X = A/B; B = durchgeführte Statuswechsel im Testlauf, A = davon in `claim_history` mit Zeit, Person, ggf. Begründung | W `ak_tests.py` (SQL-Abgleich) | 1,0 |
| 9 | Leistungseffizienz / Zeitverhalten | **PTb-1-G** Mittlere Antwortzeit | X = Σ Antwortzeiten / n je Vorgang (Übersichten, Statuswechsel) bei 300 Konten / 10.000 Abrechnungen | W k6 | < 500 ms |
| 10 | Leistungseffizienz / Zeitverhalten | **PTb-2-G** Angemessenheit der Antwortzeit | X = Anteil Antworten ≤ 1.000 ms (NFA-04) je Vorgang und gesamt | W k6 | 1,0 (jede Antwort < 1 s, wie DoD der Erstellergruppe) |
| 11 | Leistungseffizienz / Kapazität | **PTb-5-G** Mittlerer Durchsatz | X = erfolgreiche Anfragen / s bei 5 parallelen Nutzern | W k6 | dokumentieren, keine Vorgabe |

**Anteil werkzeuggestützt: 11 von 11 Maßen (100 %)** → Vorgabe „mindestens die Hälfte“ erfüllt. Die zunächst manuell geplanten Maße 1, 2, 6, 7, 8 werden seit 15.12.2026 durch die automatisierte Abnahmeprüfung `messung/adapter/expenseflow/ak_tests.py` erhoben (E-011): Sie prüft alle 33 AK über die REST-API, wie ein Client; Zeitabläufe (15-min-Sperre, 30-min-Timeout, Aufbewahrungsfrist) werden durch gezieltes Zurücksetzen von Zeitstempeln in der lokalen Test-DB geprüft statt durch Warten. Ausnahme: Öffnen der CSV in Excel (AK-08.3) und NFA-01 (Darstellung Tablet) bleiben Sichtprüfungen.

### Ergänzende Kennzahlen (Werkzeuge, kein eigenes 25023-Maß, dienen dem Schwachstellenkatalog)

| Kennzahl | Werkzeug | Bezug |
|---|---|---|
| Testanzahl/-ergebnis (Python, Frontend, SQL-Suite), Zeilen-/Zweigabdeckung | unittest + coverage.py, node:test, `tests/db.sql` | Wartbarkeit / Testbarkeit |
| Anteil duplizierter Zeilen | jscpd | Wartbarkeit / Modifizierbarkeit |
| Abhängigkeiten mit bekannten Schwachstellen | OSV-Datenbank (PyPI + npm) | Sicherheit |
| Sicherheitsregel-Verstöße Python | Bandit | Sicherheit / Integrität |
| Warnungen passiver Webscan (Header, Cookies, CSP) | OWASP ZAP Baseline | Sicherheit / Vertraulichkeit, Integrität |
| Fehlende Lock-Dateien (`uv.lock`, `package-lock.json` nicht im Repo) | Beobachtung | Wartbarkeit, Sicherheit (Lieferkette) |

## 4. Werkzeugrecherche und -vergleich

Kriterien: kostenlos, lokal lauffähig (keine Cloud), **fest versionierbar**, maschinenlesbare Ausgabe (JSON/CSV), deckt den Stack ab (Python, TypeScript/TSX, PL/pgSQL).

| Zweck | Gewählt | Verglichen mit | Begründung |
|---|---|---|---|
| Komplexität Python/TS | **lizard 1.26.1** | radon (nur Python), SonarQube (Server, 3 GB RAM, nicht stabil gestartet im Probelauf) | eine Messmethode für beide Sprachen inkl. TSX, CSV-Ausgabe |
| Komplexität SQL | **eigenes Skript `sql_komplexitaet.py`** | sqlfluff (Stil, keine Komplexität), SonarQube PL/SQL (nur kommerziell, Oracle) | kein freies Werkzeug für PL/pgSQL-Komplexität gefunden; gut ein Fünftel des Codes (623 von 2.826 Zeilen) und die zentrale Fachlogik liegt in SQL und darf nicht fehlen. Verfahren offen dokumentiert, deterministisch |
| Kopplung | **eigenes Skript `kopplung.py`** (Import-Graph) | pydeps / madge (je nur eine Sprache), SonarQube | eine Methode für Python + TS; liefert direkt A und B für MMo-1-G |
| Codierregeln | **Ruff 0.17.7**, **ESLint 10.17 + typescript-eslint 8.76** | pylint, flake8; Biome | De-facto-Standards, schnelle CLI, JSON, fester Regelsatz im Repo |
| Duplikate | **jscpd 5.4.3** | PMD-CPD (Python ja, TSX nein), SonarQube | Python + TS/TSX in einem Lauf |
| Testabdeckung | **coverage.py 7.18**, node:test (lcov) | pytest-cov (setzt pytest voraus, Baseline nutzt unittest) | passt zu den vorhandenen Test-Runnern der Baseline |
| Abhängigkeiten | **OSV-API** (`osv_lock.py`) | pip-audit, npm audit, OWASP Dependency-Check | eine Datenbank für PyPI und npm, gleiche Auswertung wie im Probelauf (Maven) |
| Sicherheitsregeln Code | **Bandit 1.9.4** | Semgrep (Regelsätze aus dem Netz, Version schwer zu fixieren) | lokal, versionsfest |
| Webscan | **OWASP ZAP 2.16.1 Baseline** (passiv) | Burp Community, Nikto | Standard, Docker-Image fest versioniert, keine Datenänderung |
| Last | **k6 0.57** | Locust, JMeter, das Python-Skript der Erstellergruppe | Skript im Repo, Schwellwerte und Teilmetriken je Vorgang, Docker-Image fest versioniert |

## 5. Messaufbau (identisch wiederholbar)

Skript: [`messung/run.sh`](../../messung/README.md) mit Adapter `messung/adapter/expenseflow`.

```bash
messung/run.sh <expenseflow-ordner> baseline-extern      # Vorher (Tag v0-baseline-extern)
messung/run.sh <expenseflow-ordner> nachher              # Nachher (Phase 3), gleicher Aufruf
messung/tools/vergleich.py messung/ergebnisse/baseline-extern messung/ergebnisse/nachher
```

Festlegungen, die Vorher und Nachher gleich halten:
- Werkzeugversionen fest in `messung/config/messung.conf` und `messung/tools/node/package-lock.json`.
- Regelsätze fest im Repo (`config/ruff.toml`, `tools/node/eslint.config.mjs`), CCN-Schwellwert 10, Fan-out-Grenze 5.
- Analysen laufen auf einer **Kopie** der App. Die Baseline hat keine Lock-Dateien; die Paketauflösung vom 15.12.2026 ist eingefroren (`adapter/expenseflow/lock/`) und wird genutzt, solange die App keine eigenen Lock-Dateien mitbringt (vermerkt in `meta.txt`).
- Laufumgebung **lokal**: Supabase CLI (Datenbank frisch aus den Migrationen, `supabase db reset`), API mit Uvicorn, Oberfläche als Build über `messung/tools/webserver.py` (bildet die Cloudflare-Auslieferung nach: statische Dateien mit `_headers`, `/api` an die API). **Nicht** die Cloudflare-Instanz der anderen Gruppe (Kaltstarts und wechselnde Edge-Standorte wären nicht wiederholbar). Abweichung zur Produktivumgebung wird im Bericht genannt.
- Testdaten NFA-04: `adapter/expenseflow/seed.sql` (300 Konten, 10.000 Abrechnungen, eingefrorene Kopie aus der Baseline), Lastprofil `perf.js`: 5 parallele Nutzer, 60 s, Vorgänge eigene Liste, Postfach Vorgesetzte, Postfach Buchhaltung, Auswertung, Einreichen, Genehmigen, Freigeben.
- Jede Messung schreibt App-Commit, Messaufbau-Commit, Datum und Werkzeugversionen in `meta.txt` / `werkzeuge.txt`.
- Wiederholbarkeit geprüft: zwei statische Läufe am 15.12.2026 lieferten identische Werte. Ausnahme bewusst: OSV-Datenbank wächst mit der Zeit (Messdatum angeben).
- Maße 1, 2, 6, 7, 8: Stufe `ak` (`ak_tests.py`), schreibt `ak-ergebnis.csv` und `ak-masse.json` in den Ergebnisordner; Testkonten pro Lauf mit eigener Lauf-ID, nur synthetische Daten.

Bekannte Grenzen: Kopplung zwischen Python und SQL-Funktionen (Aufruf per RPC-Name) erfasst der Import-Graph nicht. Frontend-Abdeckung bezieht sich nur auf die von `tests/frontend.test.mjs` geladenen Module. Die Messung läuft auf einem Entwicklerrechner (Apple Silicon); absolute Zeiten sind nur innerhalb desselben Rechners vergleichbar → Vorher und Nachher auf demselben Gerät messen.
