# Bereitstellung

Der Code enthält die Build- und Worker-Konfiguration für den Ziel-Worker.

## GitHub

1. Das private Repository `luzBluemlein/ExpenseFlow` ist über das Hochschulkonto angebunden. `develop` dient als Entwicklungsbranch und `main` als Zielbranch. Die GitHub-Actions-Konfiguration prüft `develop` mit einer isolierten Supabase-Instanz.
2. Der Baseline-Pull-Request wurde nach `main` übernommen. Pushes auf `main` starten den Cloudflare-Build. Der Dozent benötigt den von der Hochschule geforderten Repository-Zugriff.

## Supabase

1. Das Projekt mit der Referenz `pagshqorbvymrcwnpibf` im Supabase-Dashboard öffnen. Die ersten fünf Migrationen wurden auf diesem Entwicklungsprojekt angewandt und in dessen Migrationshistorie bestätigt. Die Migration für Pauschalentage und das Statusprotokoll mit dem nächsten Release einplanen.
2. Für künftige Migrationen im vollständigen Repository mit der authentifizierten Supabase CLI ausführen.

   ~~~powershell
   supabase login
   supabase projects list
   supabase link --project-ref pagshqorbvymrcwnpibf
   supabase migration list --linked
   supabase db push --dry-run
   supabase db push
   ~~~

3. Die Migrationen legen das Anwendungsschema, explizit erlaubte RPCs sowie den privaten Bucket `expenseflow-receipts` an. Unter **Settings → API Keys** den für diesen Worker vorgesehenen Secret-Key auswählen. `SUPABASE_SECRET_KEY` gehört in eine lokale, ignorierte Konfiguration beziehungsweise in die Workersecrets. Der veröffentlichbare Schlüssel ist für diese serverseitige Architektur nicht erforderlich.
4. In einer sicheren lokalen Umgebung einmal `uv run --env-file .env python -m scripts.bootstrap --remote` ausführen. Das Skript akzeptiert für den Remote-Bootstrap ausschließlich die bestätigte Instanz. Konto und Startpasswort synthetisch anlegen. In der Weboberfläche das Startpasswort ändern, Kostenstellen und weitere Konten anlegen und eine Aufbewahrungsfrist konfigurieren.

## Cloudflare Workers

Der Worker sendet Supabase-Anfragen mit `redirect: manual`. So bleiben Weiterleitungen gesperrt. Cloudflare unterstützt `redirect: error` beim konfigurierten Kompatibilitätsdatum nur mit einem zusätzlichen Flag. Zur Prüfung nach dem Deployment mit einem ExpenseFlow-Testkonto anmelden. Der Bildschirm für den Wechsel des Initialpassworts bestätigt den Zugriff auf die Datenbank.

Die Migration `20261203094500_claim_revision_and_organization_status.sql` zuerst in einer isolierten Datenbank prüfen und für die freigegebene Zielumgebung vor dem Worker-Build einplanen. Vor der Anwendung ein überprüftes Backup der Zielumgebung und die bisherige Migrationsliste sichern. Die Migration ergänzt eine Spalte mit Standardwert und ersetzt zwei RPC-Funktionen. Der bestehende Worker kann weiterhin Requests ohne Revision senden. Bei einem Rückfall kann zuerst der vorherige Worker-Stand wieder veröffentlicht werden. Falls eine Datenbankkorrektur nötig ist, die bisherigen Funktionsdefinitionen per Vorwärtsmigration wiederherstellen und die additive Revisionsspalte erhalten.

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
4. Unter **Triggers** den Cron aus `wrangler.jsonc` um 02:17 UTC prüfen. Er bearbeitet bis zu 200 abgelaufene Abrechnungen und bis zu 100 fällige Dateipfade je Lauf. Abgelaufene oder nicht übernommene Dateipfade verbleiben bei einem Fehler in der Warteschlange. Für große Rückstände kann der gleiche Lauf in einer autorisierten Betriebsumgebung manuell über `python -m scripts.retention` wiederholt werden.

Für einen lokalen Worker-Test zuerst `npm run build` ausführen. Die lokalen Variablen in `.dev.vars` ablegen, dann `uv run pywrangler dev --port 8787` ausführen. Die lokale Supabase-URL angeben. Der Worker setzt ein sicheres Cookie. Für den Entwicklungsstart auf HTTP mit umschaltbarem Cookie die Uvicorn-Anleitung aus dem README verwenden.

Für eine separate Instanz Migrationen und Bootstrap in deren leerer Umgebung wiederholen, Workername, URL und Secrets der Instanz anpassen und nur dafür vorgesehene Daten verwenden.

- [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Cloudflare Python-Pakete](https://developers.cloudflare.com/workers/languages/python/packages/)
- [GitHub Apps verwalten](https://docs.github.com/de/apps/using-github-apps/reviewing-and-modifying-installed-github-apps)
- [Supabase Zugriffsverwaltung](https://supabase.com/docs/guides/platform/access-control)
