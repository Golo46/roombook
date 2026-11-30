# Entwicklungsprotokoll

| Datum / Meilenstein | Auftrag und ausgeführte Tätigkeiten | Ergebnis |
| --- | --- | --- |
| 30.11.2026 / Analyse | Master-Prompt und Grundvorgaben gelesen, Repo-Zugriff geprüft, initiale Fragen an die Projektgruppe gestellt. | Die Excel-Datei war in diesem Durchlauf nicht auslesbar. |
| 30.11.2026 / Freigabe | Folgeprompt und Bestätigung zum Einsatz von OpenAI Codex erhalten. Acht Seiten des PDF-Backlogs mit Abschnitt 4 der vollständigen DHBW-Aufgabe abgeglichen. Herstellerdokumentation zu Worker-Laufzeit, statischen Routen, Supabase-RPCs und Auth-Tarifen geprüft. | Technischer Stack bestätigt. Anwendung übernimmt Login und Sitzungsregeln. Alle 33 Akzeptanzkriterien und vier NFA als Prüfgrundlage aufgenommen. |
| 30.11.2026 / Lokale Implementierung | Konfiguration, Migrationen, REST-API, React-Oberfläche, Storage- und Cron-Integration im Projektordner erstellt. Komponenten-, DB-, Browser- und Lasttests angelegt. | Datenbank- und Hosting-Zugriffe blockiert. Lokale und übrige Prüfergebnisse stehen im Testbericht. |
| 30.11.2026 / Dokumentation | Einrichtung, Verwendung, Entscheidungen und Übergabe für Menschen und KI beschrieben. GitHub-Zugriff über die Hochschulverbindung erneut geprüft. | Repository weiter mit HTTP 404. Kein Commit und kein Pull Request erreichbar. |

| 30.11.2026 / Infrastruktur | GitHub- und Supabase-Zugriff unter dem Hochschulkonto bestätigt. `develop` angelegt und fünf Versionen ausschließlich auf dem ExpenseFlow-Projekt angewandt. | Fehler in der PL/pgSQL-Belegprüfung und fehlerhaft übertragene Umlaute korrigiert. Der transaktionale SQL-Test lief erfolgreich und hinterließ keine Testkonten. |
| 30.11.2026 / Laufzeitprüfung | Ein Codex-Subagent prüfte Frontend, API und Worker lesend. Multipart-Upload für die Worker-Laufzeit angepasst, Paketversionen aktualisiert und eine Browserprüfung mit einem PDF über 1 MiB ergänzt. | GitHub-Actions-Konfiguration für Build und isolierte Integrationstests erstellt. Cloudflare-Dashboard erfordert eine Anmeldung. |
| 30.11.2026 / CI-Abnahme | Die lokale Supabase-Schlüsselexportierung korrigiert und den Playwright-Runner an die unterstützte Ubuntu-Version gebunden. Build, Worker-Routen, DB, Desktop, Tablet und HTTP-Last geprüft. | [CI-Lauf 46448345690](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/46448345690) bestanden. Die Ergebnisse und den im Zielbetrieb offenen Nachweis im Testbericht festgehalten. |
| 30.11.2026 / Cloudflare-Hotfix | Build-Protokoll nach dem Merge ausgewertet. Vite-Build und Pywrangler-Paketsynchronisierung in die automatische Workers-Builds-Installation integriert. CI bildet Bun, pip und Wranglers Standardkommando nach. | Der Hotfix wird auf ausdrückliche Freigabe direkt auf `main` veröffentlicht. |

Für die Generierung wurde OpenAI Codex verwendet. Eine genaue Modellversion ist im Protokoll nicht verlässlich verfügbar. Der vollständige Prompt- und Antwortverlauf wird separat gesichert.
