# Technische Übergabe an die Projektgruppe

ExpenseFlow verwaltet Dienstreisen, Belege und den Freigabeprozess. Zuständige Personen genehmigen eingereichte Abrechnungen. Die Buchhaltung prüft genehmigte Abrechnungen, pflegt Pauschalen und exportiert freigegebene Kosten. Die Administration pflegt Konten, Kostenstellen, Hierarchie und Aufbewahrungsfrist. Jede Rolle kann eigene Reisen erfassen.

## Architektur

~~~mermaid
flowchart TD
    Browser["React-Weboberfläche"] -->|"REST über /api"| Worker["FastAPI im Python Worker"]
    Worker -->|"HTTPS und Datenbankfunktionen"| DB["Supabase PostgreSQL"]
    Worker -->|"HTTPS und Dateizugriff"| Storage["Privater Supabase-Bucket"]
    Cron["Cloudflare Cron"] -->|"Bereinigung"| Worker
~~~

Die Weboberfläche und die API verwenden denselben Origin. Wrangler liefert das Vite-Build als statische Dateien aus und leitet `/api` sowie `/api/*` an Python weiter. Die API validiert Daten und HTTP-Sitzungen, übersetzt Datenbankfehler, verarbeitet Dateien und erzeugt CSV- und JSON-Downloads. Ein HTTP-Adapter spricht PostgREST und die Storage-API an. Die Funktionsaufrufe ändern Zustände in Datenbanktransaktionen.

| Bereich | Dateien und Verantwortung |
| --- | --- |
| Weboberfläche | `frontend/main.tsx` für Anmeldung und Navigation, `claims.tsx` für Reise, Belege und Workflow, `organization.tsx` für Stammdaten und Auswertungen, `api.ts` für HTTP und Typen |
| API | `src/api.py` für Endpunkte und HTTP-Schutz, `src/models.py` für Validierung, `src/domain.py` für Zeit-, Datei- und CSV-Regeln |
| Infrastruktur | `src/gateway.py` für Supabase, `worker.py` für Cloudflare-Transport und Cron, `wrangler.jsonc` und `vite.config.ts` für Routing und Build |
| Datenbank | Versionierte SQL-Migrationen für Anmeldung, Reisen und Belege, Administration, Berichte, Aufbewahrung und Abrechnungsrevisionen |
| Prüfung | `tests/` für Komponenten, DB und Browser, `scripts/benchmark.py` für Antwortzeiten |

## Datenmodell und Zugriffe

| Daten | Beziehungen und Regeln |
| --- | --- |
| `accounts`, `cost_centers` | Ein Konto hat eine Kostenstelle und eine Rolle. Die Hierarchie hat das Geschäftsführungskonto als Wurzel. Änderungen werden auf Zyklen und mindestens ein aktives Administrationskonto geprüft. |
| `passwords`, `sessions` | Passwort-Hashes sind von den Benutzerstammdaten getrennt. Die Sitzung speichert einen Hash des Cookie-Tokens, das Konto und die letzte Aktivität. |
| `claims`, `claim_history` | Ein Datensatz bündelt Reise und Abrechnung. PostgreSQL verhindert überlappende Reiseintervalle. Statuswechsel sperren den Datensatz, prüfen Zuständigkeit und schreiben den Verlauf. |
| `receipts`, `receipt_files` | Belegmetadaten referenzieren einen privaten Storage-Pfad. Ein Upload erhält eine befristete Reservierung. Gelöschte und ungebundene Dateien verbleiben bis zur Bestätigung durch Storage in der Löschwarteschlange. |
| `allowance_rates`, `settings` | Gültigkeitsdaten der Pauschalen und Aufbewahrungsfrist. Beim Einreichen wird ein Pauschalensnapshot gespeichert. |
| `export_batches`, `export_entries` | Pro Abrechnung kann eine Exportzeile angelegt werden. Der Wiederholungsdownload liefert denselben Exportlauf. Die Aufbewahrung löscht zugehörige Exportzeilen. |

Die Browser-Sitzung verwendet ein HttpOnly-Cookie. Mutationen prüfen den Origin. Jede Datenbankfunktion mit Sitzungszugriff löst das Konto und die aktuelle Rolle serverseitig auf. Die Anwendungsdaten liegen im privaten Schema `expenseflow`. Die explizit freigegebenen RPCs in `public` verlangen `service_role`. Die API autorisiert Dateien vor dem Abruf. Für gesperrte Vorgesetzte folgt die Zuständigkeit der Hierarchie. An der Wurzel ohne aktive Vertretung übernimmt die Buchhaltung. Selbstgenehmigung und Selbstfreigabe sind gesperrt.

Die Weboberfläche sendet bei Änderungen einer bestehenden Abrechnung die angezeigte Revision. PostgreSQL vergleicht sie nach dem Sperren der Abrechnungszeile und erhöht sie auch bei Belegänderungen. Bei veralteten Revisionen antwortet die API mit HTTP 409. Die Suche schränkt die für die Rolle bereits sichtbaren Abrechnungen vor der Paginierung ein. Temporäre Anmeldesperren sind in der Administration sichtbar und lösen keine Weiterleitung von Genehmigungen aus.

## Betrieb und Nachweis

Die API-Gruppen stehen unter `/api/session`, `/api/claims`, `/api/accounts`, `/api/cost-centers`, `/api/allowance-rates`, `/api/reports`, `/api/privacy` und `/api/retention`. Die FastAPI-Schemata und Endpunkte definieren die OpenAPI-Dokumentation. Das GitHub-Ziel ist `develop` mit Übernahme nach `main`.

Die Datenbank wurde im vorgesehenen Entwicklungsprojekt mit transaktionalen synthetischen Tests geprüft. CI baut Weboberfläche und Worker und prüft den Anwendungsablauf gegen einen isolierten Supabase-Dienst. [Entscheidungen](DECISIONS.md), [Deployment](DEPLOYMENT.md) und [Testbericht](TEST_REPORT.md) enthalten Konfiguration und geprüften Stand. Eine Live-Adresse ist noch nicht bestätigt.
