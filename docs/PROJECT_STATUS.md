# Projektstatus

Stand 30.11.2026. Das Team hat den Stack, den Einsatz von Codex und den Entwicklungsauftrag bestätigt. Der verbindliche Umfang liegt in Abschnitt 4 der DHBW-Spezifikation mit neun User Stories, 33 Akzeptanzkriterien und vier nicht-funktionalen Anforderungen.

## Umsetzungsplan

1. Build-Struktur, Datenmodell und Migrationen; Anmeldung, Rollen und Organisation.
2. Reise- und Belegerfassung; historisch gültige Verpflegungspauschalen.
3. Workflow mit Berechtigungen und Protokoll; Buchhaltungsfreigabe und Exporte.
4. Datenschutz, automatische Aufbewahrung und Rollenoberflächen.
5. Komponenten-, DB-, Browser- und Lasttests; Betriebs- und Übergabedokumentation.
6. Nach Prüfung Commit auf `develop`, Pull Request gegen `main` und Verifikation des Cloudflare-Deployments nach freigegebenem Merge.

## Infrastruktur

- Das private GitHub-Repository `luzBluemlein/ExpenseFlow` ist über das Hochschulkonto zugänglich. `develop` wurde vom vorhandenen `main` abgezweigt. Der lokale Ordner enthält weiterhin keine Git-Auscheckung.
- Im vorgesehenen Supabase-Projekt `pagshqorbvymrcwnpibf` sind fünf Migrationen eingetragen. Ein transaktionaler SQL-Test verlief erfolgreich. Das Test-Rollback ließ keine Testkonten zurück.
- Das Cloudflare-Dashboard verlangt eine Anmeldung. Die vorhandenen Einstellungen des Workers sind daher noch zu prüfen.

## Lokaler Stand

Migrationen, API, React-Oberflächen, Worker-Konfiguration, Tests und Übergabedokumentation liegen auf `develop`. GitHub Actions meldet den Vite-Build, den Worker-Trockenlauf und lokalen Start, zwölf Python- und zwei TypeScript-Komponententests, den Datenbanktest, zwei Browserprüfungen und den HTTP-Lasttest als erfolgreich. Der [CI-Lauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/46448345690) prüfte `3b03661f3becf1f7ced1ecb5d575d9c0cfb7ac36`. Änderungen an diesen Nachweisen betreffen nur die Dokumentation.

Den Merge `develop → main` im Team freigeben. Worker-Konfiguration und Runtime-Secret im angemeldeten Cloudflare-Dashboard prüfen. Nach dem genehmigten Merge Live-URL, Aufruf, Storage, Cron und Zielbetriebszeiten verifizieren und den finalen Baseline-Commit festschreiben.
