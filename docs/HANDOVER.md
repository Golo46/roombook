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
| Weboberfläche | Seit dem Reengineering (Phase 3, Gruppe RoomBook): `main.tsx` Start, `appSession.ts` Sitzung/Timeout, `account.tsx` Anmeldung, `workspace.tsx` + `workspaceHooks.ts` + `workspaceRules.ts` + `layout.tsx` + `pages.tsx` Arbeitsbereich, `claims.tsx`/`claimPages.tsx`/`claimDetail.tsx`/`claimRules.ts`/`tripForm.tsx`/`receiptForm.tsx` Abrechnungen, `organization.tsx` + `adminForms.tsx` Stammdaten und Auswertungen, `endpoints.ts` typisierte Funktion je API-Endpunkt, `api.ts` HTTP-Client, Typen, Formatierung |
| API | `src/api.py` für Endpunkte und HTTP-Schutz, `src/commands.py` Anwendungsfälle mit eigener Logik, `src/repositories.py` typisierte Methode je Datenbankoperation, `src/models.py` für Validierung, `src/rules.py` Grenzwerte (Gleichlauf mit SQL geprüft), `src/domain.py` für Zeit-, Datei- und CSV-Regeln |
| Infrastruktur | `src/gateway.py` für Supabase (Transport und Fehlerübersetzung als Kette), `worker.py` für Cloudflare-Transport und Cron, `wrangler.jsonc` und `vite.config.ts` für Routing und Build |
| Datenbank | Versionierte SQL-Migrationen für Anmeldung, Reisen und Belege, Administration, Berichte, Aufbewahrung und Abrechnungsrevisionen. Seit `20261217120000`/`20261217130000` je Operation eine Funktion `ef_claim_<aktion>` und `ef_admin_<aktion>` statt der Dispatcher `ef_claims`/`ef_admin` |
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

Die Datenbank wurde im vorgesehenen Entwicklungsprojekt mit transaktionalen synthetischen Tests geprüft. CI baut Weboberfläche und Worker und prüft den Anwendungsablauf gegen einen isolierten Supabase-Dienst. [Entscheidungen](DECISIONS.md), [Deployment](DEPLOYMENT.md) und [Testbericht](TEST_REPORT.md) enthalten Konfiguration und geprüften Stand. Die bisherige Anwendungsadresse steht unten. Der freigegebene Abgabestand wird nach Deployment durch Commit, Worker-Version und Git-Tag eindeutig referenziert.

## Betriebskontrolle

Bei Releases und regelmäßiger Wartung in Cloudflare Builds, Worker-Fehler, Antwortzeiten und Scheduled-Invocations prüfen. Supabase auf RPC-/Storage-Fehler, Kapazität und Rückstände bei der Beleglöschung prüfen. Bei Aufbewahrung gilt die administrativ gesetzte Frist ab Ende des Freigabejahres. Die Datenschutzfunktion liefert einen persönlichen JSON-Auszug. Zugangsdaten und personenbezogene Inhalte gehören ausschließlich in autorisierte Systeme. Konfiguration, Cron und Wiederherstellung stehen unter [Deployment](DEPLOYMENT.md).

## Übergabe an den Dozenten

- [ExpenseFlow](https://expenseflow.luz-bluemlein-24.workers.dev/) · [OpenAPI](https://expenseflow.luz-bluemlein-24.workers.dev/api/openapi.json) · [GitHub](https://github.com/luzBluemlein/ExpenseFlow).
- Für die Übergabe je ein autorisiertes synthetisches Konto für Mitarbeitende, Vorgesetzte, Buchhaltung und Administration bereitstellen. Testmitarbeitende der Testführungskraft zuordnen, eine aktive Kostenstelle wählen und die Zugänge nach einem Anmeldetest separat übermitteln. Tatsächlicher Zugriff auf Anwendung und privates Repository ist noch zu bestätigen.
- Demoablauf gemäß [Benutzeranleitung](USER_GUIDE.md). Als Mitarbeitende eine synthetische, innerhalb der letzten sechs Monate beendete Inlandsreise erfassen, einen Testbeleg anhängen und einreichen. Als zuständige Führungskraft zurückweisen, als Mitarbeitende korrigieren und erneut einreichen. Als Führungskraft genehmigen, als Buchhaltung freigeben und die Finanz-CSV herunterladen. In der Administration Kostenstelle und Hierarchie zeigen. Für den Export eine isolierte Demo mit ausschließlich synthetischen Vorgängen verwenden, da ein neuer Export alle freigegebenen, bisher unexportierten Abrechnungen erfasst.
- Finalen Tag, Worker-Version und Freigabe nach erfolgreichem Deployment in den [Projektstatus](PROJECT_STATUS.md) eintragen. [Abgabeübersicht](SUBMISSION.md).
