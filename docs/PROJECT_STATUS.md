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

Migrationen, API, React-Oberflächen, Worker-Konfiguration, Tests und Übergabedokumentation liegen im Projektordner. 12 Python- und 2 TypeScript-Komponententests sowie Python-Kompilierung und JSON-Konfigurationsprüfung sind erfolgreich durchgelaufen. GitHub Actions ist für den Build, den Worker-Trockenlauf sowie die DB- und Browserprüfung auf einer isolierten Runner-Instanz eingerichtet. Deployment und Antwortzeiten im Zielbetrieb sind separat zu verifizieren.

Build- und Integrationsbefunde beheben und den Pull Request `develop → main` öffnen. Die Baseline-Revision erst nach verifiziertem Stand festschreiben. Den freigegebenen Merge und Worker-Rollout am vorgesehenen Cloudflare-Projekt prüfen.
