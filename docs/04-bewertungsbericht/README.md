# Bewertungsbericht Baseline ExpenseFlow (Phase 2)

> **Status:** in Arbeit. Alle 11 Maße sind erhoben (15.12.2026), Ist-Architektur siehe [ist-architektur.md](ist-architektur.md), Schwachstellenkatalog als Issues #40–#50. **Offen:** sauberer finaler Vorher-Lauf `vorher` (der Lauf um 11:00 lief gegen API-Prozesse eines abgebrochenen Vorlaufs – gleicher Code-Stand, aber nicht sauber; Wiederholung ausstehend), danach Werte unten aktualisieren.
> KI-unterstützt (Claude), siehe `docs/ki-nutzung.md`. Bewertung und Priorisierung entscheidet die Gruppe.

Gliederung:
1. Erhobene Metriken (alle Maße aus dem [Bewertungsrahmen](../03-bewertungsrahmen/README.md))
2. Rekonstruierte Ist-Architektur (Diagramm)
3. Prüfung aller Akzeptanzkriterien: erfüllt / teilweise / nicht erfüllt / abweichend ([Testfälle](abnahme-testfaelle.md))
4. Schwachstellenkatalog, priorisiert nach Schwere und Aufwand → GitHub Issues mit Label `befund`

## 1. Vorher-Messung `baseline-extern` (15.12.2026)

| Angabe | Wert |
|---|---|
| App-Stand | `325e1a1` (Tag `expenseflow-baseline-v1.0.0`), Kopie per `git archive` |
| Messaufbau | `messung/` Stand Commit `b8ea410` + Korrektur Stopp-Stufe; Fingerabdruck `messung_sha256` siehe [meta.txt](messung-baseline-extern/meta.txt) |
| Rechner | MacBook (Apple Silicon) von Luca, Docker Desktop, lokal (keine Cloud) |
| Rohdaten | [`messung-baseline-extern/`](messung-baseline-extern/) (Zusammenfassung, Kennzahlen, Logs von k6/ZAP, SQL-Komplexität, Kopplung, Ruff) |

Ablauf-Hinweise (ehrlich dokumentiert):
- Zwei vorherige Läufe am selben Vormittag waren **ungültig** (Fehler im Messaufbau, nicht in der Baseline): 10:21 k6-Skript-Fehler; 10:28 Oberfläche über `vite preview` lehnte Docker-Host ab → alle Lasttest- und ZAP-Anfragen 403. Behoben durch `messung/tools/webserver.py`, Rauchtest und Gültigkeitsprüfung. Gültig ist der Lauf ab 10:32.
- Der gültige Lauf endete nach dem ZAP-Scan ohne Zusammenfassung (Fehler in der Stopp-Stufe des Messaufbaus, inzwischen behoben). Die Zusammenfassung wurde aus denselben Rohdaten mit `tools/auswertung.py` erzeugt – die Werte sind davon nicht betroffen.

### Werte der Maße aus dem Bewertungsrahmen

| # | Maß | Ergebnis | Zielwert (Vorschlag) | Bewertung |
|---|---|---|---|---|
| 1 | FCp-1-G Funktionale Abdeckung | **1,0** (33 von 33 AK erfüllt, automatisiert) * | ≥ 0,95 | erfüllt |
| 2 | FCr-1-G Funktionale Korrektheit | **1,0** (19 von 19 Rechen-/Regelfällen) * | 1,0 | erfüllt |
| 3 | MMo-1-G Kopplung | **0,923** (12 von 13 Modulen; Ausreißer `frontend/main.tsx` mit Fan-out 6), keine Zyklen | ≥ 0,9 | erfüllt |
| 4 | MMo-2-S Angemessenheit der zyklomatischen Komplexität | **0,953** (325 von 341 Funktionen CCN ≤ 10). Je Sprache: Python 0,976 · TypeScript 0,961 · **SQL 0,792** | ≥ 0,95, keine Funktion > 20 | teilweise: 6 Funktionen > 20 (s. u.) |
| 5 | MRe-2-S Konformität mit Codierregeln | **0,769** (10 von 13 Modulen ohne Verstoß; 8 Ruff-Verstöße in `api.py`, `gateway.py`, `models.py`; ESLint 0) | ≥ 0,9 | nicht erfüllt |
| 6 | SCo-1-G Zugriffskontrollierbarkeit | **1,0** (20 von 20 unberechtigten Zugriffen abgewiesen) * | 1,0 | erfüllt |
| 7 | SAu-1-G Authentifizierungsmechanismen | **1,0** (15 von 15 Prüfpunkten) * | 1,0 | erfüllt |
| 8 | SAc-1-G Audit-Trail | **1,0** (27 von 27 Statuswechseln protokolliert, mit Zeit/Person/Begründung) * | 1,0 | erfüllt |
| 9 | PTb-1-G Mittlere Antwortzeit | **30–38 ms** je Vorgang (Übersichten 30–38 ms, Statuswechsel 32–38 ms) | < 500 ms | erfüllt |
| 10 | PTb-2-G Angemessenheit der Antwortzeit | **1,0** (100 % ≤ 1.000 ms; Maximum 364 ms, Auswertung) | 1,0 | erfüllt (lokal) |
| 11 | PTb-5-G Durchsatz | **151,7 Anfragen/s** bei 5 parallelen Nutzern, 9.122 Anfragen in 60 s | – | dokumentiert |

\* Maße 1, 2, 6, 7, 8 aus der automatisierten Abnahmeprüfung (`ak_tests.py`), identisch in drei Läufen am 15.12.2026 (zuletzt Lauf-ID 4df4d4). Info AK-02.2: 30 Kalendertage + 1 min über den Sommerzeitbeginn werden angenommen, weil die Dauer absolut (720 h) gemessen wird – Auslegungsfrage, im Bericht nennen.

**Komplexeste Funktionen (CCN > 20):** `frontend/main.tsx:Workspace` 48 · `frontend/claims.tsx:ClaimDetail` 44 · SQL `ef_claims` 37 · `frontend/organization.tsx:Organization` 34 · `src/gateway.py:request` 31 · SQL `ef_admin` 26. (Ruff zählt für `request` nach McCabe ohne Boolesche Operatoren 17; lizard zählt `and`/`or` mit. Maßgeblich für MMo-2-S ist lizard, da einheitlich für alle Sprachen.)

### Ergänzende Kennzahlen

| Kennzahl | Wert |
|---|---|
| Größe | 2.826 Zeilen: Python 770 · TypeScript 1.433 · SQL-Funktionen 623; 13 Module, 24 SQL-Funktionen |
| Tests | Python 21/21 grün · Frontend 5/5 grün · SQL-Suite `tests/db.sql` grün |
| Abdeckung | Python Zeilen 80,4 % / Zweige 62,5 % · Frontend Zeilen 78,3 % (nur von Tests geladene Module) |
| Duplikate (Python + TS) | 0,6 % (2 Blöcke, 16 Zeilen) |
| Abhängigkeiten | 259 Pakete (PyPI + npm), 0 mit bekannter Schwachstelle (OSV, 15.12.2026) |
| Bandit (Python) | 0 Befunde |
| ZAP Baseline (passiv) | 0 hoch · 0 mittel · 3 niedrig · 3 Info. Relevant: *Permissions Policy Header Not Set*, *Insufficient Site Isolation Against Spectre* (fehlende COOP/COEP/CORP-Header). „ZAP is Out of Date“ betrifft das Werkzeug, nicht die App. |
| Lasttest-Gültigkeit | 99,9 % Checks ok, Fehlerquote 0,1 % (9 von 9.122), 6× 409 bei parallelen Statuswechseln (fachlich korrekt) |

### Beobachtungen für den Schwachstellenkatalog (vorläufig, Gruppe priorisiert)

| Nr. | Beobachtung | Merkmal | Quelle |
|---|---|---|---|
| V-01 | Sehr komplexe UI-Komponenten und SQL-RPCs (6 Funktionen CCN > 20), Fachlogik in wenigen großen Funktionen `ef_claims`/`ef_admin` gebündelt | Wartbarkeit | lizard, `sql_komplexitaet.py` |
| V-02 | Keine Lock-Dateien (`uv.lock`, `package-lock.json`) im Repo → Builds nicht reproduzierbar, Lieferkette nicht fixiert | Wartbarkeit, Sicherheit | Repo-Inhalt |
| V-03 | Parallele Genehmigung desselben Vorgangs liefert teils **404** statt **409** (9× im Lasttest 10:32; im Lauf 11:00 nicht aufgetreten → sporadisch, im finalen Lauf prüfen): Vorgang verschwindet aus dem Zuständigkeitsbereich, bevor der Konflikt gemeldet wird → uneinheitliches Fehlerverhalten | Funktionale Eignung (NFA-03), Zuverlässigkeit | `k6.log`, `api.log` |
| V-04 | Fehlende Sicherheitsheader Permissions-Policy, Cross-Origin-Opener/Embedder/Resource-Policy | Sicherheit | ZAP |
| V-05 | Codierregel-Verstöße: zu lange Zeilen, `gateway.request` zu komplex | Wartbarkeit | Ruff |
| V-06 | NFA-04 lokal klar erfüllt (max. 364 ms); die Erstellergruppe meldet in der Cloud Kaltstarts bis 1,3 s → Abweichung liegt an der Betriebsumgebung (Cloudflare Python Worker), nicht am Code. Im Bericht einordnen | Leistungseffizienz | Testbericht D-NFA-04 |
| V-07 | Prompt-Protokoll nur zusammengefasst, KI-Werkzeug OpenAI Codex ohne Modellversion | Projekt / Reflexion | `docs/AI_DEVELOPMENT_LOG.md` der Baseline |

## 2. Ist-Architektur

Siehe [ist-architektur.md](ist-architektur.md) (aus dem Code rekonstruiert, Mermaid-Diagramm, Beobachtungen IA-1 – IA-7).

## Schwachstellenkatalog

Issues mit Label `befund`, Milestone Sprint 3: #40 B-001 SQL-Dispatcher · #41 B-002 React-Komponenten · #42 B-003 Gateway/API-Client · #43 B-004 Codierregeln · #44 B-005 Lock-Dateien (Sicherheit) · #45 B-006 Sicherheitsheader (Sicherheit) · #46 B-007 404 statt 409 · #47 B-008 Fachlogik nur in DB · #48 B-009 doppelte Regeln · #49 B-010 Testabdeckung · #50 B-011 NFA-04 Cloud-Kaltstarts. Schwere × Aufwand sind Vorschläge, Priorisierung durch PO.

## 3. AK-Prüfung

Testfälle: [abnahme-testfaelle.md](abnahme-testfaelle.md) · Ergebnisvorlage: [ak-ergebnis-vorlage.csv](ak-ergebnis-vorlage.csv). Ergebnis als `ak-ergebnis.csv` in den Ergebnisordner der Messung legen, dann `messung/run.sh … baseline-extern summary`.
