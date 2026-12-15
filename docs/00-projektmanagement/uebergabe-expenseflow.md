# Übernahme der Baseline ExpenseFlow (Phase 2)

Stand: 15.12.2026 (Übergabe-Termin, Videokonferenz). Grundlage: E-007, Projektplan Sprint 2.
Abgebend: Gruppe ExpenseFlow, Ansprechpartner Luzian Blümlein. Übernehmend: Gruppe RoomBook.

## 1. Erhaltenes Übergabepaket (Ordner „Übergabe – ExpenseFlow“)

| Nr. | Dokument | Inhalt | Bewertung für uns |
|---|---|---|---|
| D00 | Übersicht | Liste der Dokumente | – |
| D01 | GitHub-Repository spiegeln | Private Kopie `luzBluemlein/ExpenseFlow-Uebergabe`, Transfer an uns **nach** dem Termin | Wir brauchen den Transfer, vorher kein Zugriff |
| D02 | Supabase-Projekt übertragen | Transfer des Cloud-Projekts (DB + Beleg-Bucket) in eine Organisation von uns | Nur für Live-Betrieb nötig, nicht für Messung (s. 4) |
| D03 | Cloudflare Worker bereitstellen | Deployment in eigenem Cloudflare-Konto, Cron 02:17 UTC | dito |
| D04 | Benutzerhandbuch | Workflows aller Rollen | Hilft bei AK-Prüfung |
| D05 | Technische Systemdokumentation | Ist-Architektur, Schema, RPCs, REST-API, Sicherheitsregeln | Sicht der Erstellergruppe – Ist-Architektur trotzdem selbst aus dem Code rekonstruieren |
| D06 | Übergabeprotokoll | Baseline, Commit, 5 Testkonten mit Passwörtern | Zugangsdaten **nicht** ins Repo übernehmen |
| D07 | Cron-Nachweis | 2 erfolgreiche Läufe der Löschroutine (08./09.12.) | Löschung von Dateien selbst nicht nachgewiesen (sagen sie selbst) |
| NFA-04 | Performance-Testbericht | 380 warme Anfragen < 1 s (max. 663 ms), 6 von 20 Kaltstarts ≥ 1 s (max. 1.300 ms) | Eigenes Urteil: **nicht erfüllt**. Widerspricht D00/D06 („vollständig eingehalten“) |

**Baseline:** Tag `expenseflow-baseline-v1.0.0`, Commit `325e1a173164c91cf23a69ed6092f58e46d06801` (Sollwert laut D01/D06). Original-Repo `luzBluemlein/ExpenseFlow` bleibt Abgabestand für den Dozenten.

## 2. Tech-Stack der Baseline (laut D05, am Code prüfen)

| Schicht | Technik |
|---|---|
| Frontend | React 19 + TypeScript 5.9, Vite 7 (SPA) |
| Backend | Python ≥ 3.13, FastAPI 0.135, Pydantic, läuft als **Cloudflare Python Worker** (lokal: Uvicorn) |
| Datenbank | Supabase / PostgreSQL 17, Schema `expenseflow`, RLS; **Fachlogik größtenteils in SQL-RPCs** (`ef_identity`, `ef_claims`, `ef_admin`, `ef_reports`, `ef_retention`) |
| Dateien | Supabase Storage, privater Bucket `expenseflow-receipts` |
| Tests | unittest, node:test, Playwright, SQL-Suite; CI über GitHub Actions |

**Folge für den Messaufbau:** Unser Skript ist auf Java/Maven/Docker Compose ausgelegt. Für ExpenseFlow müssen ersetzt werden:
- `static`: PMD/JaCoCo → Python (radon/lizard, coverage.py), TypeScript (lizard/ESLint), **SQL-RPCs** (Komplexität der PL/pgSQL-Funktionen gesondert erheben, sonst fehlt der Großteil der Fachlogik in der Wartbarkeitsmessung)
- `deps`: Maven-Liste → `uv.lock`/`pyproject.toml` und `package-lock`/`bun.lock` gegen OSV
- `app`: Docker Compose → **lokale Umgebung** (`supabase start` + Uvicorn + Vite‑Build). Messung gegen die Cloud ist nicht identisch wiederholbar (Kaltstarts, Edge-Standort LAS/AMS/PRG schwankt) → im Bewertungsrahmen begründen.
- `perf`, `zap`, `summary`: bleiben, nur Adapter anpassen.

## 3. Import in unser Repo (einmalig, dann eingefroren)

- [ ] GitHub-Benutzername `Golo46` an Luzian geben → Transfer von `ExpenseFlow-Uebergabe`, E-Mail **innerhalb eines Tages** bestätigen
- [ ] Nach Transfer prüfen: `git rev-parse "expenseflow-baseline-v1.0.0^{commit}"` = `325e1a17…6801`
- [ ] Code nach `app/` unseres Repos (eigene RoomBook-Baseline vorher als Tag `v0-baseline` sichern)
- [ ] Branch `baseline` + Tag `v0-baseline-extern` auf den unveränderten Import → nie mehr ändern
- [ ] Prompt-Protokoll der anderen Gruppe nach `docs/02-prompt-protokoll/extern/`
- [ ] Herkunftsvermerk im README

## 4. Infrastruktur (Supabase/Cloudflare) – Entscheidung offen

Für Bewertung und Reengineering reicht eine **lokale** Installation (Neuinstallation laut D05: Migrationen + Bootstrap + Pauschalen-Seed). Cloud-Übernahme nur, wenn wir eine Live-Instanz für die Demo wollen.

| Option | Pro | Contra |
|---|---|---|
| A: Supabase + Cloudflare übernehmen (D02/D03) | Live-Demo-URL, Daten bleiben | Konten nötig, ggf. Tarifkosten, Kaltstarts verfälschen NFA-04, Abhängigkeit von anderer Gruppe beim Transfer |
| B: Nur lokal | reproduzierbar, kostenlos, unabhängig | Demo lokal; Cloudflare-spezifischer Code (Worker, Cron) nur lokal testbar |

→ Entscheidung im Team als E-008 festhalten.

## 5. Offene Punkte / Fragen an die andere Gruppe

| Nr. | Frage | Antwort | Datum |
|---|---|---|---|
| F-1 | **Prompt-Protokoll fehlt im Übergabepaket.** Wo liegt es (Pflicht-Lieferobjekt, brauchen wir für die Reflexion)? | | |
| F-2 | Laut D05 gibt es PRs (#3, #6), einen QA-Zweig und „Laufzeitfix“. Wurde in Phase 1 ausschließlich per Prompt geändert? | | |
| F-3 | D00/D06 sagen NFA-04 „eingehalten“, der Testbericht sagt „nicht erfüllt“. Welcher Stand gilt? | | |
| F-4 | Welche Teile der Spezifikation sind bewusst abweichend umgesetzt? (D05 nennt z. B. 720 h statt 30 Tage, Gleichstandsregel Mitternacht, Löschen von Konten mit Unterstellten) | | |
| F-5 | Wann erfolgt der Repo-Transfer, wer ist Ansprechpartner bei Startproblemen? | | |

## 6. Start-Test (nach Erhalt des Codes)

- [ ] Lokaler Start aus frischem Klon nach Projekt-README möglich? ja / nein, Abweichungen:
- [ ] Mitgelieferte Tests: Anzahl grün/rot
- [ ] Probleme → an die andere Gruppe, **nicht selbst fixen** (Baseline bleibt Baseline)
