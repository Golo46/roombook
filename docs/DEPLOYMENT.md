# Bereitstellung

## Abschlussrelease nach menschlicher Abnahme

Ausgangspunkt ist der Stand nach PR #5. Der Abschluss-PR enthält keine Migration. Die bereits angewandte Korrektur der Inlandssätze bleibt bestehen. Vor Merge CI und Echtzeitprüfung dem PR-Head zuordnen und die Freigabe für Merge und Deployment einholen. Die aktive Cloudflare-Version vor dem Wechsel als Rückfallversion erfassen. Nach dem Wechsel Git-Commit, Cloudflare-Build, Worker-Version, `/api/health`, `/api/openapi.json` und einen begrenzten Rollen-Smoke-Test dokumentieren. Live-Nachtests nur mit autorisierten synthetischen Konten durchführen. Danach den freigegebenen, veröffentlichten Commit mit einem eindeutigen Abgabetag markieren. Bei Rückfall die vorherige Worker-Version aktivieren. Versionswechsel bei Frontend und API zusammen prüfen.

## Inlandssätze für Verpflegung

Die Live-Korrektur vom 07.12.2026 ist verifiziert. Die Prüfsummen und Migrationsversionen sind im [Testbericht](TEST_REPORT.md#verpflegungspauschalen-am-07122026) bewertet.

Nach Freigabe den aktuellen Live-Bestand in `expenseflow.allowance_rates` und die Anzahl sowie Prüfsummen der gespeicherten Abrechnungen und Finanzexporte lesend erfassen. Anschließend [das versionierte SQL-Skript](../supabase/seeds/20261207_domestic_allowance_rates.sql) als Ganzes im SQL-Editor des Zielprojekts oder per `psql -v ON_ERROR_STOP=1 -f supabase/seeds/20261207_domestic_allowance_rates.sql` ausführen. Es ergänzt zwei amtliche Stichtage und korrigiert nur die vier dokumentierten Kombinationen aus Datum und alten Beträgen. Vorhandene korrekte Werte bleiben bestehen. Abweichende Werte im geprüften Zeitraum führen zum Abbruch der Transaktion. Das Skript kann erneut ausgeführt werden. Eine Migration und ein Worker-Deployment sind für die reine Stammdatenkorrektur entbehrlich.

Danach die effektiven Inlandssätze je Tag im Zeitraum 01.01.2014 bis 31.12.2027, die offenen Vorschauen und die zuvor erfassten Prüfsummen vergleichen. Neue Testabrechnungen für den Live-Nachtest nur im Rahmen der Teamabnahme über die normalen Abläufe anlegen. Bestehende Teamvorgänge für den Nachweis lesend prüfen. Für Stammdatentests einen isolierten Stack und `tests/allowance_seed.sql` verwenden. [Bestandsaufnahme](TEST_REPORT.md#verpflegungspauschalen-am-07122026)

Der Code enthält die Build- und Worker-Konfiguration für den Ziel-Worker.

## Release Candidate vom 06.12.2026

Betrifft `cc0075c479d4a5693117048b6c164a42120d5508` aus `fix/final-release-candidate`. Diese Version korrigiert Reisezeitpunkte und den Frontend-Sitzungsablauf. Die sieben bestehenden Migrationen und der REST-Vertrag bleiben bestehen. Die UTC-Weitergabe nutzt die vorhandenen `timestamptz`-Felder. Daher ist für diesen Release **kein produktiver Datenbanklauf erforderlich**.

1. Vor dem Release den PR-Head, die grünen Checks und die aktive Cloudflare-Version abgleichen. Bisherige Version `16cadd78-004a-4884-bdae-35558fb67f7d` zum ursprünglichen Merge `6c4d7d3dd91122ea1f3713fd4f78f8dbd6d3ee14` als Bezug für den Rückfall verifizieren. [Bisheriger Build](https://dash.cloudflare.com/316372ca21ac3a5f10cf27971133dce6/workers/services/view/expenseflow/production/builds/dd162dbb-e2e5-4839-8f2f-05d18591341b).
2. Nach expliziter Freigabe Merge nach `main` und das automatische Deployment anhand der neuen Cloudflare-Version und des Merge-Commits nachverfolgen. Die öffentlichen Endpunkte und die Anmeldung per Live-Smoke prüfen.
3. Mit den eigens freigegebenen Konten im abgestimmten synthetischen Bestand durch alle Rollen prüfen. Start- und Endzeit sowie Pauschale der Winterzeit-Reise vor und nach einer reinen Anlassänderung vergleichen. Für die automatische Abmeldung und die Sperrprüfung getrennte Profile verwenden. Finanzexport vor Ausführung mit der Gruppe abstimmen. [40-Minuten-Checkliste](TEST_REPORT.md#persönliche-abnahme-des-release-candidate-ca-40-minuten).
4. Für den Cron `17 2 * * *` die direkte Scheduled-Invocation per **Workers & Pages → expenseflow → Settings → Trigger Events → View events** oder Workers Logs mit UTC-Zeit, Erfolg und Invocation-ID dokumentieren. Mit dem Supabase-RPC-Eintrag abgleichen. Die Staging-Performance nur mit einer getrennten Cloudflare- und Supabase-Umgebung prüfen. [Cloudflare-Dokumentation](https://developers.cloudflare.com/workers/configuration/cron-triggers/#view-past-events).
5. Bei einem Fehler den vorherigen bestätigten Worker-Stand wieder aktivieren, den Zeitstempel erfassen und Startseite, Gesundheitsroute und Anmeldung erneut verifizieren. Die beiden bekannten Abnahmebefunde gehören zum alten Worker. Die DB-Konfiguration und die bestehende Migrationshistorie verbleiben auf dem bisherigen Stand.

## Release aus PR #2

Vor dem Release am 03.12.2026 endete die Zielhistorie bei `20261130150340`. Supabase vergab beim produktiven Anwenden die unten aufgeführten Versionen. Das Repository übernimmt diese Versionen mit unverändertem SQL. Die produktive Testinstanz enthielt ausschließlich Testdaten. Für dieses Release war der Start ohne Sicherung ausdrücklich freigegeben. Die folgende Reihenfolge lässt die bisherigen RPC-Signaturen bestehen. Die neue Anwendung benötigt vor dem Start beide Migrationen, da sie die neue Kostenstellenaktion, Abrechnungsrevisionen und zusätzliche Filter verwendet.

| Reihenfolge | Migration | Schema und Bestand | Kompatibilität |
| --- | --- | --- | --- |
| 1 | `20261203150632_allowance_days_and_history.sql` | Ersetzt die Berechnung der Pauschalentage und `claim_json`. Ergänzt `claim_history.actor_name`, trägt den verfügbaren Kontonamen für bestehende Verlaufseinträge nach und speichert ihn bei neuen Wechseln per Trigger. Bereits gespeicherte Pauschalensnapshots bleiben erhalten. | Rückgabe und Signaturen bleiben kompatibel. Historische Verlaufseinträge ohne zuordenbares Konto behalten einen leeren Namen. |
| 2 | `20261203150727_claim_revision_and_organization_status.sql` | Ergänzt `claims.revision` mit Standardwert 0 und einem Check. Ein Trigger erhöht die Revision bei Änderungen. Die RPCs erhalten optionale Revisionen, Suchfilter, separate Kostenstellenanlage und den administrativen Sperrstatus. Das Aktualisieren der Aufbewahrungsfrist adressiert den einzelnen Konfigurationsdatensatz per WHERE-Bedingung. Die bestehenden Ausführungsrechte bleiben erhalten. | Der alte API-Vertrag kann weiterhin ohne Revision aufrufen. Verwaltungsdetails und neue UI-Aktionen sind erst zusammen mit dem neuen Worker verfügbar. |

Der Release ist seit dem 03.12.2026 um 15:19 UTC veröffentlicht. `main` liegt für diesen Stand auf `6c4d7d3dd91122ea1f3713fd4f78f8dbd6d3ee14`, Cloudflare bestätigte Worker-Version `16cadd78-004a-4884-bdae-35558fb67f7d`. Die Zielhistorie und die öffentlichen Funktionen wurden in der finalen Abnahme erneut geprüft. Das Supabase-Edge-Protokoll verzeichnete am 06.12.2026 um 02:17:54 UTC einen erfolgreichen Aufruf der Aufbewahrungsfunktion. Angemeldeter Zieltest und direkte Cloudflare-Cron-Historie stehen aus. [Abnahmebericht](TEST_REPORT.md#finale-softwareabnahme-am-06122026).

### Ablauf für künftige freigegebene Releases

1. Zielprojekt, Migrationshistorie, geprüften Commit, Cloudflare-Produktionsbranch und aktuell aktive Worker-Versions-ID bestätigen. Das Releasefenster so legen, dass der tägliche Aufbewahrungs-Cron nicht in das Wartungsfenster fällt. Neue Schreibvorgänge für das Fenster mit der Projektgruppe koordinieren.
2. Einen wiederherstellbaren PostgreSQL-Sicherungspunkt mit UTC-Zeit und Umfang dokumentieren. Gehostete Backups oder einen kontrollierten logischen Dump entsprechend dem Projekttarif verwenden. Wiederherstellung an einer isolierten Datenbank nachweisen. Die Belegobjekte bei Bedarf separat sichern, da eine PostgreSQL-Sicherung nur Daten und Storage-Metadaten umfasst. Sicherungen mit Passwort-Hashes und personenbezogenen Daten verbleiben im autorisierten Speicher. [Supabase-Sicherungen](https://supabase.com/docs/guides/platform/backups)
3. Offene Migrationen per Dry Run auf exakte Reihenfolge prüfen und dann anwenden. DDL und die Nachpflege vorhandener Verlaufszeilen können kurzzeitig Schreibzugriffe sperren. Versionen und ausschlaggebenden Basis-Smoke-Test nach jeder Migration prüfen. Bei einem Fehler den Merge zurückhalten und zuerst die protokollierte Migrationsversion und den transaktionalen Zustand klären.
4. Nach erfolgreicher Migration den Release-Pull-Request nach `main` mergen. Build und Bereitstellung im Cloudflare-Dashboard dem Merge-Commit zuordnen. Der bestehende Worker bleibt während des Builds aktiv.
5. In der Live-Instanz mit freigegebenen synthetischen Testkonten Startseite, Gesundheitsroute, OpenAPI, Anmeldung, Direktlink, Organisationsanzeige, Testreise und Abrechnungsrevision prüfen. Auswertung und Belegdownload nur mit vorhandenen synthetischen Belegen nachtesten. Den Cron-Eintrag, UTC-Zeit, letzte Ausführung und freigegebene Logs prüfen. Den erfolgreichen Smoke-Test mit Commit, Worker-ID und Migrationsversionen protokollieren.

### Gemeinsamer Rückfallplan

- Bei einem Worker-Fehler zuerst die vor dem Release dokumentierte Worker-Version im Dashboard oder per Wrangler wieder aktivieren. Die additiven Datenbankmigrationen können bestehen bleiben, sofern der geprüfte alte RPC-Vertrag und die Geschäftsabläufe funktionieren. Betroffene offene Browser-Tabs sind nach einem Rollback neu zu laden. [Cloudflare-Rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)
- Bei einem Datenbankproblem weitere Änderungen anhalten und zuerst prüfen, ob eine versionierte Vorwärtskorrektur der betroffenen Funktionsdefinition ausreicht. Verlaufsnamen und Revisionsdaten dabei erhalten. Eine Wiederherstellung des Sicherungspunkts setzt die Abstimmung über zwischenzeitliche Schreibvorgänge, den dazugehörigen Stand der Belegobjekte und eine erneute Freigabe voraus.
- Einen fehlgeschlagenen produktiven Migrationslauf erst nach Abgleich der vom Server eingetragenen Versionen fortsetzen. Die Migrationshistorie nur anhand des nachgewiesenen Schema- und Datenzustands korrigieren.

## GitHub

1. Das private Repository `luzBluemlein/ExpenseFlow` ist über das Hochschulkonto angebunden. `develop` dient als Entwicklungsbranch und `main` als Zielbranch. Die GitHub-Actions-Konfiguration prüft `develop` mit einer isolierten Supabase-Instanz.
2. Der Baseline-Pull-Request wurde nach `main` übernommen. Pushes auf `main` starten den Cloudflare-Build. Der Dozent benötigt den von der Hochschule geforderten Repository-Zugriff.

## Supabase

1. Das Projekt mit der Referenz `pagshqorbvymrcwnpibf` im Supabase-Dashboard öffnen. Die fünf Baseline-Migrationen und die beiden Migrationen aus PR #2 wurden in der Zielhistorie bestätigt.
2. Für künftige Migrationen im vollständigen Repository mit der authentifizierten Supabase CLI ausführen.

   ~~~powershell
   supabase login
   supabase projects list
   supabase link --project-ref pagshqorbvymrcwnpibf
   supabase migration list --remote
   supabase db push --remote --dry-run
   supabase db push --remote
   ~~~

3. Die Migrationen legen das Anwendungsschema, explizit erlaubte RPCs sowie den privaten Bucket `expenseflow-receipts` an. Unter **Settings → API Keys** den für diesen Worker vorgesehenen Secret-Key auswählen. `SUPABASE_SECRET_KEY` gehört in eine lokale, ignorierte Konfiguration beziehungsweise in die Workersecrets. Der veröffentlichbare Schlüssel ist für diese serverseitige Architektur nicht erforderlich.
4. In einer sicheren lokalen Umgebung einmal `uv run --env-file .env python -m scripts.bootstrap --remote` ausführen. Das Skript akzeptiert für den Remote-Bootstrap ausschließlich die bestätigte Instanz. Konto und Startpasswort synthetisch anlegen. In der Weboberfläche das Startpasswort ändern, Kostenstellen und weitere Konten anlegen und eine Aufbewahrungsfrist konfigurieren.

## Cloudflare Workers

Der Worker sendet Supabase-Anfragen mit `redirect: manual`. So bleiben Weiterleitungen gesperrt. Cloudflare unterstützt `redirect: error` beim konfigurierten Kompatibilitätsdatum nur mit einem zusätzlichen Flag. Zur Prüfung nach dem Deployment mit einem ExpenseFlow-Testkonto anmelden. Der Bildschirm für den Wechsel des Initialpassworts bestätigt den Zugriff auf die Datenbank.

Die Migration `20261203150727_claim_revision_and_organization_status.sql` wurde zuerst isoliert geprüft und anschließend in der Zielumgebung vor dem Worker-Build eingetragen. Die Migration ergänzt eine Spalte mit Standardwert und ersetzt zwei RPC-Funktionen. Der bestehende Worker kann weiterhin Requests ohne Revision senden. Bei einem Rückfall kann zuerst der vorherige Worker-Stand wieder veröffentlicht werden. Falls eine Datenbankkorrektur nötig ist, die bisherigen Funktionsdefinitionen per Vorwärtsmigration wiederherstellen und die additive Revisionsspalte erhalten.

Wrangler bindet `LOGIN_LIMIT` für die Cloudflare-Client-IP ein. Die Regel begrenzt Login-Anfragen pro Standort. Der Kontoschutz wird unabhängig davon in PostgreSQL erzwungen. Beim Smoke-Test den normalen Login, eine öffentliche Fehlermeldung und einen direkten Abrechnungslink im dafür vorgesehenen Testkonto prüfen.

1. **Workers & Pages → expenseflow → Settings → Build** öffnen. Den Worker mit `luzBluemlein/ExpenseFlow` verbinden und die folgenden Werte prüfen.

   | Feld | Wert |
   | --- | --- |
   | Root directory | `/` |
   | Production branch | `main` |
   | Automatische Installation der Abhängigkeiten | Aktiviert |
   | Build command | Leer |
   | Deploy command | `npx wrangler deploy` |
   | Preview builds | Deaktiviert, solange keine separate Testkonfiguration für Vorschauen definiert ist |

   Während `bun install` führt das Projekt in Workers Builds seinen `postinstall`-Schritt aus. Er erzeugt `dist/` mit Vite und stellt mit `uv run pywrangler sync` die Python-Pakete in `python_modules/` bereit. Wrangler übernimmt anschließend beide Verzeichnisse. Für lokale Paketinstallationen bleibt der Schritt inaktiv.

2. Unter den **Runtime-Variablen und Secrets** `SUPABASE_SECRET_KEY` als Secret eintragen. `SUPABASE_URL` steht in `wrangler.jsonc`. `APP_ORIGIN` ist bei einer abweichenden Proxy-Konfiguration optional und enthält den kanonischen HTTPS-Origin ohne Pfad. Runtime-Secrets gehören in die Worker-Einstellungen und stehen dem Build nicht zur Verfügung.
3. Nach einem Push auf `main` das Build-Protokoll prüfen und die im Dashboard angezeigte Worker-URL öffnen. Erwartet sind die deutsche Anmeldung auf `/`, `{"status":"ok"}` auf `/api/health` und OpenAPI-JSON auf `/api/openapi.json`. Ein anschließender Login und eine Testreise verifizieren den Supabase-Zugriff.
4. Unter **Settings → Triggers** den Cron aus `wrangler.jsonc` um 02:17 UTC prüfen. Für den Nachweis einen erfolgreichen geplanten Aufruf in den **Cron Events** oder den Workers Logs mit UTC-Zeit und Worker-Version dokumentieren. [Cloudflare-Cron-Nachweis](https://developers.cloudflare.com/workers/configuration/cron-triggers/#view-past-events). Er bearbeitet bis zu 200 abgelaufene Abrechnungen und bestätigt höchstens 40 Dateipfade je Aufruf. Der Worker prüft die tatsächliche Abwesenheit jedes Dateipfads über die Storage-API. Unbestätigte Dateipfade bleiben für einen erneuten Aufruf in der Warteschlange. Bei größeren Rückständen kann der gleiche Lauf in einer autorisierten Betriebsumgebung über `python -m scripts.retention` wiederholt werden.

Für einen lokalen Worker-Test zuerst `npm run build` ausführen. Die lokalen Variablen in `.dev.vars` ablegen, dann `uv run pywrangler dev --port 8787` ausführen. Die lokale Supabase-URL angeben. Der Worker setzt ein sicheres Cookie. Für den Entwicklungsstart auf HTTP mit umschaltbarem Cookie die Uvicorn-Anleitung aus dem README verwenden.

Für eine separate Instanz Migrationen und Bootstrap in deren leerer Umgebung wiederholen, Workername, URL und Secrets der Instanz anpassen und nur dafür vorgesehene Daten verwenden.

- [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Cloudflare Python-Pakete](https://developers.cloudflare.com/workers/languages/python/packages/)
- [GitHub Apps verwalten](https://docs.github.com/de/apps/using-github-apps/reviewing-and-modifying-installed-github-apps)
- [Supabase Zugriffsverwaltung](https://supabase.com/docs/guides/platform/access-control)
