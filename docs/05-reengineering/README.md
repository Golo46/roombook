# Reengineeringkonzept ExpenseFlow (Phase 3)

> **Status:** Entwurf 15.12.2026, Stand 17.12.2026, KI-unterstützt (Claude). Strategie beschlossen (E-014, 17.12.2026), Umsetzung läuft. Grundlage: [Bewertungsbericht](../04-bewertungsbericht/README.md), [Ist-Architektur](../04-bewertungsbericht/ist-architektur.md), Befunde #40 – #50.
> Regeln aus der Aufgabenstellung: **keine Neuentwicklung von Grund auf**, **alle Sicherheitsmängel beheben**, jede Maßnahme ist über einen PR auf einen Befund zurückführbar, Wirkung wird mit demselben Messaufbau nachgewiesen.

## 1. Ziel in einem Satz

Die Fachlogik bleibt in der Datenbank (dort sichern Constraints, Sperren und Transaktionen die Integrität – eine Stärke der Baseline), aber sie wird **in kleine, einzeln aufrufbare Operationen zerlegt** und auf Anwendungsseite **typisiert** angesprochen; die Oberfläche wird in testbare Bausteine geteilt.

Begründung gegen „Fachlogik nach Python verschieben“: würde Statusautomat, Rechte, Pauschalen und Fristen neu schreiben (Neuentwicklung), Integrität und Parallelitätssicherheit der DB-Lösung gefährden und Regeln verdoppeln (B-009 verschärft). Die Messung zeigt, dass die Logik **funktional korrekt** ist (33/33 AK) – das Problem ist ihre **Form** (Wartbarkeit).

## 2. Zielarchitektur

```mermaid
flowchart TB
    subgraph Browser["React SPA"]
        pages["Container: Workspace, ClaimDetail, Organization"]
        hooks["Hooks: useAppSession, useWorkspaceRoute,<br/>useClaimRows, useClaimLoader, useAdminSave …"]
        views["Darstellung: Sidebar, TripSection, ReceiptsSection,<br/>DecisionAction, AccountTable … · Regeln: claimRules.ts"]
        client["api-Client: endpoints.ts (typisierte Funktion je Endpunkt) + api.ts"]
        pages --> hooks & views
        hooks --> client
    end

    subgraph API["FastAPI (src/)"]
        routes["api.py · Routen (unverändert nach außen)"]
        cmds["commands.py · Commands für Anwendungsfälle mit eigener Logik<br/>ListClaims, SaveReceipt, SaveCenter, SaveRate"]
        repo["repositories.py · ClaimRepository, AdminRepository<br/>(typisierte Methode je SQL-Operation)"]
        gw["gateway.py · Transport + Fehlerübersetzung<br/>(Chain of Responsibility)"]
        routes --> cmds --> repo --> gw
    end

    subgraph DB["Supabase / PostgreSQL"]
        ops["je Operation eine Funktion:<br/>ef_claim_list, ef_claim_create, ef_claim_transition,<br/>ef_claim_add_receipt, ef_admin_create_account, ef_admin_add_rate …"]
        shared["gemeinsame Regeln (bestehend):<br/>actor(), may_read(), may_approve(), allowances(), assert_editable()"]
        data[("Tabellen + Constraints + Sperren (unverändert)")]
        ops --> shared --> data
    end

    client -- "/api/* (unverändert)" --> routes
    gw -- "rpc/ef_<operation>" --> ops
```

### Abweichungen Ist → Soll (begründet)

| Bereich | Ist | Soll | Befund | Begründung |
|---|---|---|---|---|
| SQL-Fachlogik | 5 Dispatcher-Funktionen, `ef_claims`/`ef_admin` mit je 10 Aktionen (CCN 37/26) | eine Funktion je Operation, Dispatcher `ef_claims`/`ef_admin` entfallen | B-001 #40, B-007 #46 | Komplexität je Funktion ≤ 10, Änderungen lokal, Fehlerbehandlung je Operation eindeutig. **umgesetzt** (PR #52, #53); `ef_identity` (16), `ef_reports` (11), `ef_retention` bleiben bewusst (unter 20, sicherheitskritische Anmeldung) |
| Python ↔ SQL | `rpc(area, action, **jsonb)` als Text | Repository-Methoden mit typisierter Eingabe (Pydantic, UUID) | B-008 #47 | Vertragsfehler beim Test statt zur Laufzeit; Kopplung sichtbar. **umgesetzt** (PR #54) |
| API-Schicht | Routen rufen Gateway direkt | Commands kapseln Anwendungsfälle mit eigener Prüflogik; einfache Routen rufen das Repository direkt | B-008 #47 | ein Ort je Anwendungsfall, unit-testbar mit Fake-Gateway. **umgesetzt** (PR #54) |
| Gateway | `request()` CCN 31 | Transport + Übersetzerkette | B-003 #42 | **umgesetzt** (s. u.) |
| Oberfläche | 3 Komponenten mit CCN 34 – 48 | Seiten + Hooks + Präsentationskomponenten | B-002 #41, B-010 #49 | testbar, Komplexität ≤ 10 |
| Build/Lieferkette | keine Lock-Dateien | `uv.lock`, `package-lock.json`, `bun.lock`, CI frozen | B-005 #44 | **umgesetzt** |
| Sicherheitsheader | ohne Permissions-/Cross-Origin-Policy | ergänzt | B-006 #45 | **umgesetzt** |
| Doppelte Regeln | 30 Tage in Python **und** SQL | SQL = Quelle der Wahrheit, Python nur Eingabeform; Test prüft Gleichlauf | B-009 #48 | eine Stelle zum Ändern |

Unverändert bleiben bewusst: REST-API nach außen (OpenAPI-Pfade), Datenmodell/Tabellen, Statusautomat-Regeln, Sicherheitsmodell (`actor()`/RLS), Cloudflare-Betrieb.

## 3. Design Patterns (≥ 3)

| # | Pattern | Problem / Befund | Ort im Code | Nutzen (messbar) |
|---|---|---|---|---|
| P1 | **Command** | eine Funktion mit 10 Aktionen über Text-Schalter (B-001, B-008) | Python `src/commands.py` (`Command.execute()`: `ListClaims`, `SaveReceipt`, `SaveCenter`, `SaveRate`); SQL je Operation eine Funktion | **umgesetzt** (PR #52–#54): SQL-Anteil CCN ≤ 10 0,792 → 0,944 (lokal), `save_receipt` CCN 11 entfällt; Commands ohne DB getestet |
| P2 | **Repository** | untypisierte RPC-Schnittstelle (B-008, IA-3) | `src/repositories.py`: `ClaimRepository`, `AdminRepository` | **umgesetzt** (PR #54): Nutzdaten in Tests gegen das alte Format geprüft; OpenAPI byte-gleich; Kopplung 0 Zyklen |
| P3 | **Chain of Responsibility** | Fehlerübersetzung in einer Methode (B-003) | `src/gateway.py`: `_business_error` → `_constraint_error` → `_storage_error` → Fallback | **umgesetzt**: CCN 31 → ≤ 10, Verhalten nachweislich gleich |
| P4 | **Container/Presentational + Custom Hooks** | UI-Komponenten mischen Laden, Zustand, Darstellung (B-002) | geplant `frontend/hooks/*.ts`, `frontend/components/*.tsx`; **umgesetzt** als fachlich benannte Module (`workspaceHooks.ts`, `claimDetail.tsx`, `adminForms.tsx` …), siehe Abweichungen | **umgesetzt** (PR #55): keine TS-Funktion > 10; Regeln per node:test, Hooks über Browser-Tests abgesichert |
| P5 | **State** (optional) | erlaubte Folgeaktionen werden in UI und SQL getrennt hergeleitet | `frontend/claimStatus.ts`: je Status erlaubte Aktionen/Beschriftung | **nicht umgesetzt** (optional): `claimRules.ts` bündelt die Regeln bereits an einer Stelle, siehe Abweichungen |

## 4. Maßnahmenplan (Reihenfolge, Vorschlag)

Jede Maßnahme = eigener Branch `fix/B-<nr>-<kurz>` bzw. `refactor/B-<nr>-<kurz>` vom Arbeitsbranch `reengineering` (basiert auf `baseline`), PR mit Verweis auf das Issue, AK-Prüfung grün vor dem Merge.

| Schritt | Befund | Maßnahme | Aufwand | Verantwortlich (Vorschlag) | Status |
|---|---|---|---|---|---|
| 1 | B-005 #44 | Lock-Dateien + CI frozen | S | Luca | ✅ umgesetzt (`0f01ea1`) |
| 2 | B-006 #45 | Sicherheitsheader | S | Luca | ✅ umgesetzt (`2be6c03`) |
| 3 | B-003 #42, B-004 #43 | Gateway zerlegen, Ruff-Verstöße | S | Luca | ✅ umgesetzt (`035870a`), Regressionstests `tests/test_gateway.py` |
| 4 | B-001 #40 + B-007 #46 | `ef_claims` in Einzelfunktionen (neue Migration, alte bleibt als Historie); `transition` meldet 409 bei bereits bearbeitetem Vorgang | L | Luca | gemergt (PR #52) |
| 5 | B-001 #40 | `ef_admin` analog | M | Luca | gemergt (PR #53) |
| 6 | B-008 #47 | Repositories + Commands in Python | M | Luca | gemergt (PR #54) |
| 7 | B-002 #41 | `Workspace`, `ClaimDetail`, `Organization` zerlegen (Hooks + Komponenten) | M | Lucas | gemergt (PR #55) |
| 8 | B-010 #49 | Tests für Hooks, Commands, parallele Statuswechsel | M | Fabian (QA) + Lucas | gemergt (PR #54–#56) |
| 9 | B-009 #48 | doppelte Regeln dokumentieren/abgleichen, Gleichlauf-Test | S | Fabian | gemergt (PR #56) |
| 10 | B-011 #50 | im Bericht einordnen (Betrieb), keine Codeänderung | S | Robin | Textbaustein in `06-abschluss`, Issue nach Teamfreigabe schließen |
| 11 | – | Nachher-Messung + Vergleich | S | Fabian | ✅ 17.12.: `nachher-1..3` (`9edb9f9`), nach Nachzügen endgültig `abschluss-1..3` (`bbc9d7b`), Vergleich in `06-abschluss` |

## 5. Teststrategie

| Ebene | Werkzeug | Wann |
|---|---|---|
| Abnahme (alle 33 AK, Rechte, Audit) | `messung/adapter/expenseflow/ak_tests.py` | vor jedem Merge in `reengineering`; Regressionstest gegen die Baseline-Ergebnisse (33 × E) |
| SQL-Regeln | `tests/db.sql` der Baseline (erweitern um neue Funktionen) | jede SQL-Änderung |
| Python-Einheit | `unittest` (+ neue Tests für Gateway, Commands mit Fake-Repository) | jede Änderung |
| Frontend-Einheit | `node:test` (+ Hooks, Statusanzeige) | jede UI-Änderung |
| Parallelität | neuer Test: zwei gleichzeitige Genehmigungen → genau 1× 200, 1× 409, nie 404 | B-007 |
| Last/Sicherheit | Messaufbau `perf`, `zap` | vor der Nachher-Messung |

Nachweis der Wirkung: `messung/run.sh <app> nachher` auf **demselben Rechner**, danach `messung/tools/vergleich.py docs/04-bewertungsbericht/messung-vorher messung/ergebnisse/nachher`.

## 6. Erwartete Wirkung auf die Maße (Ziel nach Reengineering)

| Maß | Vorher | Ziel |
|---|---|---|
| MMo-2-S Komplexität | 0,953 (SQL 0,792; 6 Funktionen > 20) | ≥ 0,97, SQL ≥ 0,95, keine Funktion > 20 |
| MRe-2-S Codierregeln | 0,769 | 1,0 (Zwischenstand nach Schritt 3: Ruff 0 Verstöße) |
| MMo-1-G Kopplung | 0,923 | ≥ 0,9 trotz mehr Modulen (keine Zyklen) |
| FCp/FCr/SCo/SAu/SAc | je 1,0 | unverändert 1,0 (Regression ausgeschlossen) |
| PTb-1/2 | 33–50 ms, 100 % < 1 s | gleich oder besser, 100 % < 1 s |
| ZAP niedrig | 3 (davon 1 Werkzeug) | ≤ 1 (nur „ZAP is Out of Date“) |
| Abhängigkeiten | 0 bekannte Schwachstellen, nicht gesperrt | 0, gesperrt |
| Fehlercodes bei Parallelität | 5× 404 im Lasttest | 0× 404 |

## 7. Zwischenmessungen

Gleicher Messaufbau, gleicher Rechner wie `vorher`. Rohdaten in [`messungen/`](messungen/).

| Lauf | App-Stand | Zweck |
|---|---|---|
| `wiederholung-baseline` (17.12., 09:45) | `325e1a1` (Baseline) | versehentlich auf der Baseline gestartet; dient als **Wiederholungsmessung** der Baseline |
| `zwischen-1` (17.12., 10:05) | `035870a` | Wirkung von #42–#45 |
| `zwischen-2` (17.12., 11:35) | `8c89d7b` | Freigabe PR #52, #53 (B-001, B-007) |
| `zwischen-3` (17.12., 14:55) | `6c4c4a7` | Freigabe PR #54–#56 (alle übrigen Maßnahmen); identisch mit `reengineering` nach dem Merge |
| `nachher-1..3` (17.12., 15:00–15:12) | `9edb9f9` | erste Nachher-Messung |
| `abschluss-1..3` (17.12., 15:30–15:41) | `bbc9d7b` | Freigabe PR #57–#59, **endgültige Nachher-Messung** |

| Maß | vorher | wiederholung-baseline | zwischen-1 |
|---|---|---|---|
| MRe-2-S Codierregeln | 0,769 (8 Ruff) | 0,769 | **1,0** (0 Ruff) |
| CCN `gateway.request` | 31 | 31 | ≤ 10 |
| Python-Funktionen CCN ≤ 10 | 97,6 % | 97,6 % | 98,9 % |
| ZAP niedrig | 3 | 3 | **1** (nur Werkzeughinweis) |
| Lock-Dateien | vom Messaufbau | vom Messaufbau | **aus der App** |
| Python-Tests / Zweigabdeckung | 21 / 62,5 % | 21 / 62,5 % | 27 / 72,7 % |
| AK / FCr / SCo / SAu / SAc | 33/33, je 1,0 | 33/33, je 1,0 | 33/33, je 1,0 |
| Durchsatz PTb-5 | 137,5 req/s | 194,1 req/s | 219,6 req/s |

**Lesart Leistung:** Zwischen `vorher` und `wiederholung-baseline` liegt kein Codeunterschied, trotzdem +41 % Durchsatz. Die Leistungsänderung von `zwischen-1` ist deshalb nicht den Fixes zuzuschreiben (Vorschlag E-015: je Stand mindestens drei Läufe).

## 8. Abweichungen vom Konzept (Stand 17.12.2026)

| Geplant | Umgesetzt | Begründung |
|---|---|---|
| Ordner `frontend/hooks/`, `frontend/components/` | flache, fachlich benannte Module (`workspaceHooks.ts`, `claimDetail.tsx`, `adminForms.tsx` …) | Die bestehende flache Struktur der Baseline blieb erhalten; Zusammengehöriges liegt beieinander. Das Ziel (Kopplung, Komplexität) ist erreicht. |
| eigene Unit-Tests für Hooks | Regeln als reine Funktionen (`claimRules.ts`, `workspaceRules.ts`) mit node:test, Hooks über 32 Browser-Tests | Hook-Tests bräuchten eine zusätzliche Testbibliothek (React Testing Library, jsdom). Die Browser-Tests prüfen dasselbe Verhalten im echten Browser. |
| typisierte Funktion je Endpunkt im Frontend | zunächst nur `api()` zerlegt, **nachgezogen** mit `endpoints.ts` (PR #57) | beim Abgleich mit dem Konzept bemerkt und ergänzt |
| Ruff **und** ESLint in der CI | Ruff (PR #56), ESLint **nachgezogen** (PR #58) | wie oben |
| P5 State (optional) | nicht umgesetzt | `claimRules.ts` bündelt die Statusregeln bereits; drei Pflicht-Patterns sind erfüllt |
| alle Dispatcher zerlegen | `ef_identity` (CCN 16), `ef_reports`, `ef_retention` bleiben | unter dem Grenzwert 20; Anmeldelogik sicherheitskritisch |
| Zielwert SQL ≥ 0,95 (Abschnitt 6) | **knapp verfehlt: 0,944** (51 von 54 SQL-Funktionen mit CCN ≤ 10) | Über 10 liegen noch `ef_identity` (16), `allowances` (11) und `ef_reports` (11), alle unter dem Grenzwert 20. Das Gesamtmaß MMo-2-S erreicht mit 0,994 sein Ziel (≥ 0,97). |
