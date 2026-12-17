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

## 3. Import in unser Repo (erledigt 15.12.2026)

- [x] Repo `luzBluemlein/ExpenseFlow-Uebergabe` von Luca lokal geklont (Lesezugriff vorhanden), als Git-Bundle übernommen
- [x] Baseline-Tag geprüft: `expenseflow-baseline-v1.0.0^{commit}` = `325e1a173164c91cf23a69ed6092f58e46d06801` ✔ (Sollwert D01/D06)
- [x] In unserem Repo: Branch `baseline` + Tag `v0-baseline-extern` auf `325e1a1` (volle Historie der anderen Gruppe, 51 Commits auf `main`) → **nie mehr ändern**
- [ ] Transfer des Repos an `Golo46` (D01) steht noch aus – für unsere Arbeit nicht mehr nötig, nur als Herkunftsnachweis
- [ ] Eigene RoomBook-Baseline als Tag `v0-baseline` sichern, dann ExpenseFlow-Code nach `app/` (Entscheidung Ordnerstruktur im Team)

**Achtung:** `main` der anderen Gruppe steht nicht auf der Baseline, sondern 2 Commits weiter (`3798a7a`, PR #2 „docs: Baseline und Übergabe dokumentieren“, 09.12.2026). Der Unterschied betrifft **nur `README.md` und `docs/`** (12 Dateien), keinen Code. Maßgeblich für Bewertung und Vorher-Messung ist der Tag.

**Weitere Branches im Repo** (nicht Teil der Baseline, nur zur Info): `develop`, `fix/final-acceptance`, `fix/domestic-allowance-rates`, `hotfix/cloudflare-supabase-login`, `qa/*`, `release-smoke-20261203`, `docs/*`.

### Was im Repo zur KI-Nutzung steht (für Reflexion und Bewertung)

- KI-Werkzeug: **OpenAI Codex**, Modellversion „nicht verlässlich verfügbar“ (`docs/AI_DEVELOPMENT_LOG.md`).
- Prompt-Protokoll: nur Zusammenfassung je Meilenstein; der vollständige Verlauf werde „separat gesichert“. Die Gruppe bewertet die Lieferung selbst als „teilweise vorhanden“ (`docs/SUBMISSION.md`).
- Die Historie zeigt viele Release-, Hotfix- und QA-Zweige sowie eine „menschliche Abnahme“ durch vier Personen (`docs/PROJECT_STATUS.md`). Ob Korrekturen ausschließlich per Prompt entstanden, ist aus Git nicht prüfbar → F-2.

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

## 6. Start-Test (15.12.2026, Stand `325e1a1`) – **bestanden**

Durchgeführt auf Lucas MacBook (Apple Silicon) mit Docker 29.9.3, Supabase CLI 3.6.0, Node 22.24.0, npm 10.9.9, uv 0.13.15 (Python 3.13). Komplett lokal, keine Cloud-Dienste der anderen Gruppe.
Skript: [`nachweise/starttest-baseline.sh`](../04-bewertungsbericht/nachweise/starttest-baseline.sh) · Log: [`nachweise/starttest-baseline_2026-12-15.log`](../04-bewertungsbericht/nachweise/starttest-baseline_2026-12-15.log) (lokale Schlüssel entfernt)

| Schritt (laut README der Baseline) | Ergebnis |
|---|---|
| Checkout Tag, Commit = Sollwert `325e1a1…` | ✔ |
| `npm install`, `uv sync` | ✔ |
| `supabase start` + `supabase db reset --local` (DB vollständig aus den 7 Migrationen) | ✔ |
| SQL-Testsuite `tests/db.sql` (inkl. `allowance_seed.sql`, Rollback) | ✔ |
| Pauschalen-Seed `supabase/seeds/20261207_domestic_allowance_rates.sql` | ✔ |
| Bootstrap erstes Admin-Konto (synthetisch `admin@expenseflow.test`) | ✔ |
| Python-Unittests | ✔ 21/21 |
| Frontend-Tests `tests/frontend.test.mjs` | ✔ 5/5 |
| `npm run build` (Typecheck + Vite) | ✔ |
| API (Uvicorn): `/api/health`, `/api/openapi.json`, Login Admin | ✔ 200 / 200 / 200 |
| Playwright-Browsertests, Lasttest | offen – folgt mit dem Messaufbau |

Anmerkungen:
- Erster Lauf zeigte bei `tests/db.sql` einen Fehler. Ursache war **unser** Skript (SQL per stdin ohne Ordnerkontext, `\ir`-Includes nicht auflösbar), nicht die Baseline. Skript korrigiert, zweiter Lauf vollständig grün.
- An der Baseline wurde nichts geändert. `.env` und `dist/` entstehen lokal und sind in der Baseline per `.gitignore` ausgeschlossen.
- Die lokale Umgebung bleibt für Messungen bestehen (`supabase stop` beendet sie).

Umfang (Zeilen, ohne Doku): Python `src/` + `worker.py` ≈ 990, Frontend `frontend/` ≈ 1.550, SQL-Migrationen ≈ 1.230, Tests ≈ 790 + QA-Skripte. **Die Fachlogik liegt zu einem großen Teil in PL/pgSQL** – das muss der Bewertungsrahmen bei Wartbarkeit berücksichtigen.

- [ ] Probleme → an die andere Gruppe, **nicht selbst fixen** (Baseline bleibt Baseline)
