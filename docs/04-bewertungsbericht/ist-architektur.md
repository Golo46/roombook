# Ist-Architektur ExpenseFlow (Baseline `325e1a1`)

> Rekonstruiert am 15.12.2026 **aus dem Quellcode** (nicht aus der Systemdokumentation D05 der Erstellergruppe), KI-unterstützt (Claude). Grundlagen: Import-Graph (`messung-baseline-extern/kopplung.json`), Routen in `src/api.py`, Aufrufe in `src/gateway.py`, Funktionen in `supabase/migrations/`, `worker.py`, `wrangler.jsonc`.
> Diagramm in Mermaid (rendert direkt auf GitHub). Für Bericht/Folien als Bild exportieren.

## Komponenten und Abhängigkeiten

```mermaid
flowchart TB
    subgraph Browser["Browser (React 19 SPA, TypeScript)"]
        main["main.tsx<br/>Login, Navigation, Workspace<br/><i>CCN 48</i>"]
        claims["claims.tsx<br/>Reise-/Beleg-/Statusformulare<br/><i>ClaimDetail CCN 44</i>"]
        org["organization.tsx<br/>Konten, Kostenstellen, Sätze, Berichte<br/><i>CCN 34</i>"]
        fe_api["api.ts · session.ts · forms.ts · navigation.ts"]
        main --> claims & org & fe_api
        claims --> fe_api
        org --> fe_api
    end

    subgraph CF["Cloudflare Worker (Produktion) · lokal: Uvicorn"]
        worker["worker.py<br/>ASGI-Einstieg, Login-Rate-Limit,<br/>Cron 02:17 UTC"]
        assets["Statische Assets + _headers<br/>(CSP, X-Frame-Options)"]
        subgraph Py["Python / FastAPI (src/)"]
            api["api.py · 30 Routen<br/>Origin-Prüfung, Größenlimit,<br/>Fehler-Mapping, CSV/JSON"]
            models["models.py<br/>Pydantic-Eingabeprüfung"]
            domain["domain.py<br/>Beträge, Dateisignatur, CSV-Schutz"]
            gw["gateway.py<br/>HTTP-Client zu Supabase<br/><i>request() CCN 31</i>"]
        end
        worker --> api
        worker --> gw
        api --> models & domain & gw
        models --> domain
    end

    subgraph SB["Supabase (PostgreSQL 17 + Storage)"]
        rest["PostgREST /rest/v1/rpc"]
        subgraph RPC["Fachlogik als PL/pgSQL-RPCs (security definer, nur service_role)"]
            r_id["ef_identity<br/>Login, Sitzung, Passwort<br/><i>CCN 16</i>"]
            r_cl["ef_claims · 10 Aktionen<br/>Liste, Reise, Belege, Statuswechsel<br/><i>CCN 37</i>"]
            r_ad["ef_admin · 10 Aktionen<br/>Konten, Kostenstellen, Sätze, Frist<br/><i>CCN 26</i>"]
            r_rep["ef_reports<br/>Kostenbericht, Export, DSGVO-Export"]
            r_ret["ef_retention<br/>Löschlauf"]
            helpers["Hilfsfunktionen<br/>allowances(), actor(), check_organization(),<br/>assert_editable(), hash_password() …"]
        end
        db[("Schema expenseflow<br/>accounts · passwords · sessions · cost_centers<br/>claims · claim_history · receipts · receipt_files<br/>allowance_rates · export_batches/entries · settings")]
        store[("Storage-Bucket<br/>expenseflow-receipts (privat)")]
        rest --> r_id & r_cl & r_ad & r_rep & r_ret
        r_id & r_cl & r_ad & r_rep & r_ret --> helpers --> db
        r_id & r_cl & r_ad & r_rep & r_ret --> db
    end

    fe_api -- "HTTPS /api/* (Cookie expenseflow_session)" --> api
    Browser -- "GET /, /assets/*" --> assets
    gw -- "POST /rest/v1/rpc/ef_{bereich}<br/>(Service-Key, Aktion als String)" --> rest
    gw -- "/storage/v1/object/…" --> store
```

## Schichten (tatsächlich)

| Schicht | Ort | Verantwortung laut Code | Umfang |
|---|---|---|---|
| Präsentation | `frontend/` (7 Module) | Oberfläche, Formularzustand, Sitzungsablauf, Berlin-Zeit | 1.433 LOC TS |
| API / Transport | `src/api.py`, `worker.py` | Routen, Eingabe-Validierung (Pydantic), Origin-/Größenprüfung, Datei-Signaturprüfung, CSV/JSON-Ausgabe | 770 LOC Python (gesamt) |
| Datenzugriff | `src/gateway.py` | generischer RPC- und Storage-Aufruf, Fehlerumsetzung | in den 770 enthalten |
| **Fachlogik** | `supabase/migrations/` | Rollen/Rechte, Statusautomat, Pauschalen, Fristen, Export, Aufbewahrung, Kontosperre | 623 LOC PL/pgSQL, 24 Funktionen |
| Daten | Schema `expenseflow`, Bucket | 12 Tabellen, RLS ohne öffentliche Rechte | – |

## Beobachtungen zur Architektur (Grundlage für Befunde und Zielarchitektur)

| Nr. | Beobachtung | Folge |
|---|---|---|
| IA-1 | **Fachlogik liegt fast vollständig in der Datenbank.** Python ist eine dünne Transportschicht, die nur RPCs mit Aktionsnamen durchreicht. | Regeln sind nur mit laufender DB testbar (keine Unit-Tests der Fachlogik in Python); kein Domänenmodell im Anwendungscode; Design Patterns auf Anwendungsebene kaum einsetzbar. |
| IA-2 | **Dispatcher-Funktionen statt einzelner Operationen:** `ef_claims` (10 Aktionen) und `ef_admin` (10 Aktionen) verzweigen über `if p_action = '…'`. Gemeinsame Variablen für alle Aktionen (20+ `declare`). | höchste SQL-Komplexität (37, 26), „God Function“, Änderungen an einer Aktion berühren alle anderen; Fehleranfälligkeit (z. B. Fehlercodes bei Parallelität, V-03). |
| IA-3 | **Stringly-typed Schnittstelle** Python ↔ SQL: Bereich und Aktion als Text, Nutzdaten als untypisiertes `jsonb`. | Tippfehler/Vertragsbrüche erst zur Laufzeit; Import-Graph und Kopplungsmaß sehen diese Abhängigkeit nicht. |
| IA-4 | **Doppelte Regeln** in Python und SQL (z. B. 30 Tage in `models.py` und 720 h als CHECK in SQL, Passwortlänge, Datumsprüfungen). | Gefahr auseinanderlaufender Regeln bei Änderungen. |
| IA-5 | **Große UI-Komponenten** (`Workspace`, `ClaimDetail`, `Organization`) bündeln Zustand, Datenladen und Darstellung. | Komplexität 34–48, schwer testbar (Frontend-Tests decken nur Hilfsmodule ab). |
| IA-6 | **Sicherheitsgrenze im Gateway-Schlüssel:** Die API nutzt den Service-Key (umgeht RLS); Rechte werden in jeder RPC selbst über `actor(token)` geprüft. | Funktioniert (Tests grün), aber jede neue RPC muss die Prüfung selbst korrekt umsetzen – kein zentraler Mechanismus. |
| IA-7 | **Laufzeitbindung an Cloudflare Python Worker** (`worker.py`, `js`/`pyodide`-Importe); lokal läuft dieselbe App über Uvicorn. | Kaltstart-Problem NFA-04 in Produktion ist eine Betriebs-, keine Code-Frage; lokale Messung möglich. |

Positiv: keine zyklischen Abhängigkeiten, klare Trennung Frontend/API, Datenintegrität stark durch Constraints, Sperren und Transaktionen abgesichert (Überschneidungsfreiheit per GiST-Ausschluss, Export-Eindeutigkeit per Primärschlüssel).
