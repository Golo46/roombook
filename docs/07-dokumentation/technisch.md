# Technische Dokumentation ExpenseFlow (nach dem Reengineering)

> Stand 17.12.2026, Entwurf (KI-unterstützt: Claude), verantwortlich: Fabian (E-013). Bezieht sich auf Branch `reengineering` im Repository `Golo46/roombook`. Ergänzt die technische Übergabe der Erstellergruppe (`docs/HANDOVER.md` im App-Stand).

## 1. Überblick

ExpenseFlow ist eine Webanwendung zur Reisekostenabrechnung (Spezifikation: Aufgabenstellung Abschnitt 4). Rollen: Mitarbeitende, Vorgesetzte, Buchhaltung, Administration.

| Schicht | Technik | Ordner |
|---|---|---|
| Oberfläche | React 19, TypeScript, Vite | `frontend/` |
| API | Python 3.13, FastAPI, Pydantic | `src/`, Einstieg Cloudflare `worker.py` |
| Daten und Fachregeln | Supabase (PostgreSQL 17, PostgREST, Storage) | `supabase/migrations/` |
| Tests | unittest, node:test, Playwright, SQL-Skripte | `tests/` |

## 2. Architektur

```mermaid
flowchart TB
    subgraph Browser["React-Oberfläche (frontend/)"]
        main["main.tsx · App"] --> session["appSession.ts · Sitzung, 30-min-Timeout"]
        main --> ws["workspace.tsx · Container"]
        ws --> hooks["workspaceHooks.ts · Route, Listen, Laden"]
        ws --> layout["layout.tsx · Seitenleiste, Kopfzeile"]
        ws --> pages["pages.tsx / claimPages.tsx · Inhalt je Adresse"]
        pages --> detail["claimDetail.tsx · Abrechnung"]
        pages --> org["organization.tsx · Verwaltung"]
        detail --> rules["claimRules.ts · Rechte, Einreichsperren"]
        hooks & detail & org --> endpoints["endpoints.ts · typisierte Funktion je Endpunkt"]
        endpoints --> client["api.ts · HTTP-Client, Typen, Formatierung"]
    end
    subgraph API["FastAPI (src/)"]
        routes["api.py · Routen, Origin-Prüfung, Fehlerformat"] --> cmds["commands.py · Anwendungsfälle"]
        routes --> repo["repositories.py · eine Methode je SQL-Operation"]
        cmds --> repo
        repo --> gw["gateway.py · Transport, Fehlerübersetzung (Chain of Responsibility)"]
        models["models.py · Eingabeprüfung"] --> rulespy["rules.py · Grenzwerte (= SQL)"]
    end
    subgraph DB["Supabase / PostgreSQL"]
        ops["public.ef_claim_* · ef_admin_* · ef_identity · ef_reports · ef_retention"]
        helpers["expenseflow.claim_for_change, submission_allowances, … · actor(), may_read()"]
        tables[("Tabellen expenseflow.* mit CHECK, Sperren, Exclusion-Constraint")]
        ops --> helpers --> tables
    end
    client -- "/api/*" --> routes
    gw -- "POST /rest/v1/rpc/<funktion>" --> ops
    gw -- "/storage/v1/…" --> storage[("privater Bucket expenseflow-receipts")]
```

**Grundsätze**
- Fachregeln und Berechtigungen prüft verbindlich die Datenbank (Transaktion, Zeilensperre, Constraints). Python prüft Eingaben vorab, um verständliche Feldmeldungen zu liefern (NFA-03).
- Jede öffentliche Datenbankfunktion ist nur für `service_role` ausführbar; die Anwendungsdaten liegen im Schema `expenseflow`.
- Die Sitzung ist ein HttpOnly-Cookie; die Datenbank speichert nur dessen Hash. Schreibende Anfragen prüfen den Origin.

## 3. Module

### Datenbank (`supabase/migrations/`)

| Migration | Inhalt |
|---|---|
| `20261130145908_identity.sql` | Konten, Passwörter (bcrypt), Sitzungen, `ef_identity` (Anmeldung, Sperre nach 5 Fehlversuchen) |
| `20261130150246_claims.sql` | Reisen/Abrechnungen, Verlauf, Belege, Pauschalen, Hilfsfunktionen `may_read`, `may_approve`, `allowances` |
| `20261130150317_administration.sql`, `…150332_reports.sql` | Verwaltung, Auswertung, Export, Aufbewahrung |
| `20261203150632_…`, `20261203150727_…` | Nachträge der Erstellergruppe (Pauschalentage, Revision) |
| **`20261217120000_claim_operations.sql`** | Reengineering B-001/B-007: `ef_claims` → zehn Funktionen `ef_claim_<aktion>` |
| **`20261217130000_admin_operations.sql`** | Reengineering B-001: `ef_admin` → zehn Funktionen `ef_admin_<aktion>` |

Neue Änderungen immer als **neue** Migration, bestehende nie ändern.

### API (`src/`)

| Datei | Aufgabe |
|---|---|
| `api.py` | Routen (`/api/...`), Größenbegrenzung, Origin-Prüfung, Sicherheitsheader, einheitliches Fehlerformat, OpenAPI |
| `commands.py` | Anwendungsfälle mit eigener Logik: `ListClaims`, `SaveReceipt`, `SaveCenter`, `SaveRate` |
| `repositories.py` | `ClaimRepository`, `AdminRepository`: typisierte Methode je SQL-Operation |
| `gateway.py` | HTTP zu PostgREST/Storage, Übersetzung der Datenbankfehler in HTTP-Status |
| `models.py` | Pydantic-Modelle der Ein- und Ausgaben |
| `rules.py` | Grenzwerte, die auch in SQL stehen (Gleichlauf-Test `tests/test_rule_sync.py`) |
| `domain.py` | Zeitzone Berlin, Dateityp-Erkennung, CSV mit Formelschutz |

### Oberfläche (`frontend/`)

| Datei | Aufgabe |
|---|---|
| `main.tsx`, `appSession.ts`, `account.tsx` | Start, Sitzung/Timeout, Anmeldung, Passwort |
| `workspace.tsx`, `workspaceHooks.ts`, `workspaceRules.ts`, `layout.tsx`, `pages.tsx` | Arbeitsbereich: Route, Navigation je Rolle, Laden, Seitenaufbau |
| `claims.tsx`, `claimPages.tsx`, `claimDetail.tsx`, `claimRules.ts`, `tripForm.tsx`, `receiptForm.tsx` | Abrechnungen: Liste, Neuanlage, Detail, Formulare, Regeln |
| `organization.tsx`, `adminForms.tsx` | Verwaltung, Pauschalensätze, Auswertung und Export |
| `endpoints.ts` | typisierte Funktion je API-Endpunkt (`claimsApi`, `adminApi` …), Gegenstück zum Repository im Backend |
| `api.ts`, `forms.ts`, `navigation.ts`, `session.ts` | HTTP-Client und Typen, Formularzustand, Adressen, Sitzungsfrist |

## 4. Lokale Entwicklung

Voraussetzungen: Docker, Supabase CLI, uv, Node 22.

```bash
supabase start                                   # lokale Datenbank, PostgREST, Storage
cp .env.example .env                             # SUPABASE_URL, SUPABASE_SECRET_KEY (aus "supabase status"), APP_ORIGIN
uv run --env-file .env uvicorn src.api:app       # API auf :8000
npm ci && npm run dev                            # Oberfläche auf :5173, /api wird an :8000 weitergeleitet
```

Erstes Administrationskonto: `uv run python -m scripts.bootstrap` (siehe `docs/DEPLOYMENT.md`). Testdaten: `tests/benchmark_seed.sql` und `supabase/seeds/20261207_domestic_allowance_rates.sql`.

## 5. Tests

| Befehl | Prüft |
|---|---|
| `uv run python -m unittest discover -s tests` | Python: Modelle, Gateway, Commands, Routen, Regel-Gleichlauf (49 Tests) |
| `node --experimental-transform-types --test tests/frontend.test.mjs` | Regeln der Oberfläche (11 Tests) |
| `psql … -f tests/db.sql` | Fachregeln, Rechte, Sperren in der Datenbank |
| `bash tests/parallel_transition.sh` | gleichzeitige Genehmigungen: 200 + 409 |
| `npx playwright test` | Browser-Abläufe auf Desktop und Tablet |
| `messung/run.sh <app> <label>` | vollständige Messung inkl. 33 AK, Last, ZAP (Messaufbau Phase 2) |

## 6. API

OpenAPI unter `/api/docs` bzw. `/api/openapi.json`. Bereiche: `/api/session`, `/api/claims` (inkl. `/transitions`, `/receipts`), `/api/cost-centers`, `/api/accounts`, `/api/allowance-rates`, `/api/retention`, `/api/reports`, `/api/privacy`. Fehler einheitlich als `{"detail": "...", "fields": [{"field": "...", "message": "..."}]}`. Statuscodes: 401 Anmeldung, 403 Recht/Origin, 404 nicht gefunden, 409 Konflikt mit aktuellem Stand (auch parallele Bearbeitung), 422 ungültige Eingabe.

## 7. Betrieb

Die Erstellergruppe betreibt ExpenseFlow als Cloudflare Worker mit gehostetem Supabase (`docs/DEPLOYMENT.md`). Unsere Bewertung und unser Reengineering laufen lokal (E-008). Kaltstarts des Python Workers können NFA-04 in der Cloud verletzen (B-011, Betriebsthema).
