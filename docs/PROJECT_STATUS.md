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

Der Baseline-Merge ist erfolgt. Der erste Cloudflare-Lauf scheiterte beim Standard-Deploy an fehlendem `dist/`. Der Hotfix erzeugt Frontend und Python-Worker-Pakete während der automatischen Installation. Der nachfolgende Build und die Live-URL sind zu verifizieren.

## Release-Abnahme am 03.12.2026

Die Fehlerkorrekturen und die Abnahmeprüfung werden in [PR #2](https://github.com/luzBluemlein/ExpenseFlow/pull/2) auf `develop` fortgeführt. Das Zielprojekt enthält weiterhin die ersten fünf Migrationen. Die Reihenfolge der beiden ausstehenden Migrationen, Sicherung, Merge, Bereitstellung und Rückfall steht in [DEPLOYMENT.md](DEPLOYMENT.md). Die Freigabe für diese produktiven Änderungen steht aus.

Die Laufzeit- und Berechtigungsprüfungen, die rollenbasierten Browserprüfungen und der Echtzeittest der Sperre sind in [TEST_REPORT.md](TEST_REPORT.md), [SECURITY_REVIEW.md](SECURITY_REVIEW.md) und [AI_HANDOVER.md](AI_HANDOVER.md) miteinander verknüpft.
