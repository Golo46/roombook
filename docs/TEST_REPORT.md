# Testbericht

Stand 30.11.2026. Alle Testfälle verwenden synthetische Daten. Ausgeführte Komponentenprüfungen belegen die jeweils getesteten Funktionen. Für die Abnahme der vollständigen Anwendung sind Build-, Laufzeit- und Integrationstests erforderlich.

| Gegenstand und Bezug | Prüfung, Erwartung und Ergebnis | Status |
| --- | --- | --- |
| Formate, Datum und Werte, US-01, US-02, US-03, US-06, NFA-03 | 12 Python-Tests über `unittest` für Modellvalidierung, Passwort-/E-Mail-Eingaben, Dateisignaturen und Größe, Berliner Zeitzone, CSV-Ausgabe und Supabase-Gateway mit simuliertem Transport. Alle 12 bestanden. | Bestanden |
| Beträge und Berlin-Zeit, US-02, US-03 | Zwei Tests der TypeScript-Funktionen mit Node 24. Geldbeträge auf ganze Cent und Sommer-/Winterzeiten einschließlich übersprungener Uhrzeit wie erwartet. | Bestanden |
| Quelltext und Konfiguration | Python-Bytecode-Kompilierung und JSON-Parsing der Build-Konfigurationen. | Bestanden |
| TypeScript-Typprüfung, Vite-Build | `npm run build` lief in GitHub Actions erfolgreich durch. | Bestanden |
| PostgreSQL und Regeln, US-01–US-09 | `tests/db.sql` wurde im vorgesehenen Supabase-Projekt und in einer isolierten GitHub-Actions-Instanz ausgeführt. Geprüft wurden Passwortwechsel und Sperre, RLS/RPC-Zugriff, Organisation, Reiseüberschneidungen, Beträge und Pauschalen, Zuständigkeit, Workflow, CSV-Zuordnung und Aufbewahrung. Rollback geprüft. | Bestanden |
| Desktop, Tablet und API, NFA-01–03 | Zwei Playwright-Tests bestanden. Geprüft wurden Anmeldung, Reiseentwurf, Ablehnung eines falsch deklarierten Belegs, Upload und byteidentischer Download eines PDFs über 1 MiB sowie Abmeldung. | Bestanden |
| Antwortzeit, NFA-04 | Im isolierten Runner mit 300 Testkonten und 10.000 Abrechnungen benötigten 150 HTTP-Aufrufe für Übersichten maximal 93 ms (p95 45 ms). 30 Statuswechsel benötigten maximal 11 ms (p95 10 ms). Separate direkte PostgreSQL-Messung im Entwicklungsprojekt: 1,24 ms für eigene Abrechnungen, 4,87 ms für das Postfach und 4,07 ms für Statuswechsel, jeweils Maximalwerte aus 30 Aufrufen. Datenbank-Testdaten wurden vollständig zurückgerollt. | CI-HTTP- und Datenbankmessung bestanden |
| Bereitstellung und Cron | Python-Worker-Trockenbuild und Start mit lokalem `pywrangler dev` erfolgreich. Die statische Anmeldung, Health und OpenAPI wurden über HTTP geprüft. Live-Deployment, produktiver Cron und die Cloudflare-Einstellungen stehen aus. | Build und lokaler Worker-Test bestanden |

In der Windows-Ausführungsumgebung waren die Paketregistries nicht erreichbar. Der vollständige Build und die Runner-Integration liefen deshalb auf GitHub Actions. Frühe Integrationsläufe legten fehlende Key-Ausgabe der lokalen CLI und eine von Playwright 1.58.2 nicht unterstützte Ubuntu-Version offen. Der lokale Auth-Dienst läuft nun mit deaktivierter Selbstregistrierung. Die Browserprüfung verwendet Ubuntu 24.04. Beide Jobs des [abschließenden CI-Laufs](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/46448345690) waren erfolgreich. Getesteter Code-Commit `3b03661f3becf1f7ced1ecb5d575d9c0cfb7ac36`.

Die Supabase-Sicherheitsprüfung meldete zwölf informative Hinweise zu RLS ohne Policies im privaten Schema. Der Zugriff auf diese Tabellen bleibt auf die serverseitigen Datenbankfunktionen beschränkt. Überprüft wurden zwölf RLS-geschützte Tabellen, der private Storage-Bucket und der fehlende Ausführungszugriff für `anon` auf die Abrechnungs-RPC.

## Abgleich mit dem korrigierten Backlog

Die Messwerte oben gehören zur früheren Baseline. Der aktualisierte Prüfstand ergänzt in `tests/db.sql` ein Reiseende um Mitternacht und den Erhalt des protokollierten Namens nach Kontolöschung. Die Python-Prüfung gleicht die HTTP-Validierungsantwort mit der OpenAPI-Spezifikation ab. Der erweiterte Lasttest misst zusätzlich das Buchhaltungspostfach, die Reisekostenauswertung und die Freigabe bei derselben Datenmenge. Die Abnahmebedingungen und übrigen Nachweise stehen in der [Definition of Done](NFA_DEFINITION_OF_DONE.md).

Die Python-Syntaxprüfung und beide TypeScript-Komponententests liefen lokal erfolgreich. Eine lesende PostgreSQL-Abfrage mit synthetischen Daten prüfte vier Fälle der geänderten Pauschalenberechnung. Bestanden wurden die Acht-Stunden-Grenze, die Zuordnung einer Reise ohne Übernachtung, das Reiseende um Mitternacht und der volle Kalendertag bei Zeitumstellung. Die Anmeldeseite des veröffentlichten Workers war erreichbar. Die Anmeldung meldete einen noch nicht konfigurierten Datendienst. Der vollständige Lauf auf dem aktualisierten Stand steht aus.

## Nachtests zum Gruppenfeedback vom 03.12.2026

| Prüfauftrag | Neue Abdeckung |
| --- | --- |
| A-01, A-03, A-04 | SQL-Regressionsprüfungen für doppelte Kostenstellen, zuständiges Postfach, Anmeldesperre und autorisierte Statusanzeige. Die bisherigen Szenarien für Kontenanlage, Hierarchie, Weiterleitung und Aufbewahrung bleiben erhalten. |
| A-02, A-05, A-07, B-03, B-04 | Browserprüfung mit synthetischen API-Antworten für Einreichschutz, Warnung bei offenen Eingaben, direkten Detail-Link und Tastaturfokus. SQL-Test für eine Einreichung mit älterer Revision. |
| A-06, B-05 | Browserprüfung für geänderte und ungültige Filter, eindeutigen CSV-Link und verwendeten Zeitraum. |
| A-08, A-09 | Python-Contract-Tests vergleichen Validierungs- und Statusantworten mit OpenAPI und prüfen die öffentliche Anmelderückmeldung. |
| A-10, B-02, B-09 | Die CI prüft die Reiseanlage mit Erfolgsmeldung, Belegdownload und Organisationsanlage gegen den lokalen Stack. Die automatisierte Layoutmatrix nutzt synthetische API-Antworten für die vier Rollen in zwölf Viewports. Physische Geräte und eine vollständige manuelle Bedienprüfung bleiben offen. |
| B-06, B-08 | Pauschalensätze werden nach Gültigkeit gekennzeichnet. Die SQL-Regression prüft die Suche vor der Paginierung sowie den Ausschluss unzuständiger Abrechnungen. |
| C-02 | Lesende Katalogprüfung und Advisor auf dem bestehenden Supabase-Projekt durchgeführt. Details im [Sicherheitsreview](SECURITY_REVIEW.md). |
| D-01 bis E-03 | Die Baseline-Nachweise bleiben in der [Anforderungsnachverfolgbarkeit](REQUIREMENTS_TRACEABILITY.md) und in der Definition of Done erhalten. Erweiterte Prüffälle, Abhängigkeits-Audits und ein Secret-Scan laufen über GitHub Actions. Das erneute vollständige Abnahmeprotokoll für alle 33 Kriterien und vier NFA steht aus. |

[CI-Lauf 10](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47079441002) prüfte Commit `c4a3f2a683b89d72b50f00edea362e39559468f7` erfolgreich. Vite-Build, Worker-Trockenlauf, Worker-Routen, Python- und Frontendtests, alle sieben Migrationen, die transaktionale SQL-Suite und acht Chromium-Browserprüfungen liefen durch. Die 270 ausgewerteten HTTP-Messungen mit 300 Konten und 10.000 Abrechnungen lagen mit maximal 105 ms unter der Sekundengrenze. Der Lauf umfasst Übersichten, Genehmigungen und Freigaben. Die vollständige NFA-04-Abnahme umfasst zusätzlich weitere Statuswechsel und die Zielbereitstellung.

[CI-Lauf 14](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47082040745) bestätigte den Versionskonflikt bei zwei parallelen Anfragen. Die 270 HTTP-Zeitmessungen lagen bei höchstens 107 ms. In Chromium, Firefox und WebKit bestanden 30 Browserprüfungen einschließlich der Layoutmatrix und der Feldfehlerprüfung. Zwei isolierte Organisationsprüfungen dokumentierten HTTP 500 beim Anlegen einer Kostenstelle. Der API-Helfer erlaubte keinen gleichzeitigen fachlichen Parameter `name`. Die Korrektur und die ergänzte HTTP-Regression werden auf dem darauf folgenden Stand nachgetestet.

[CI-Lauf 16](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47083544370) bestätigte den Organisationsfix per HTTP-Regression. Die Kostenstellenanlage lieferte auf Desktop und Tablet HTTP 201 und die Oberfläche zeigte den neuen Datensatz an. Die beiden Browserläufe blieben anschließend am zu engen Testselektor für das Kostenstellenfeld hängen. Die übrigen 30 Browserprüfungen sowie die SQL-, Build- und Audit-Prüfungen liefen durch. Die 270 HTTP-Messungen lagen bei höchstens 122 ms. Der parallele Versionskonflikt wurde erneut bestätigt.

[CI-Lauf 17](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47085005613) prüfte Commit `c0c0ef1e03e7d424ab6145b54afbd6163c9cc3d6` erfolgreich. Bestanden wurden der Frontend-Build, der Cloudflare-Trockenlauf, 17 Python-Tests, vier Frontend-Komponententests, sieben Migrationen und die transaktionale SQL-Suite. In Chromium, Firefox und WebKit bestanden 32 Browserprüfungen. Vier Tablet-Doppelprüfungen der Layoutmatrix wurden planmäßig übersprungen. Die Organisationsanlage mit Initialpasswortwechsel bestand auf Desktop und Tablet. Die 270 HTTP-Messungen mit 300 Konten und 10.000 Abrechnungen erreichten maximal 277 ms. Der Paralleltest und die Sicherheitsprüfungen bestanden ebenfalls.

Der lokale Windows-Projektordner enthält keine Git-Metadaten. Für den lokalen Python-Test fehlen die Projektpakete, für den lokalen Frontend-Build fehlt npm und für den isolierten Datenbanklauf fehlen Supabase CLI und Docker. Die neuen Integrations- und Browserprüfungen werden über den bestehenden GitHub-Actions-Lauf ausgeführt.

## Manuelle Abnahme für fünf Teammitglieder

Die Geräteprüfungen stehen bis zur Durchführung offen. Verwendet die vereinbarten synthetischen Testkonten und einen eindeutig benannten Testvorgang in der freigegebenen Testumgebung. Je Prüffall genügen Gerät, Browser, Version oder Commit, Datum, Ergebnis und gegebenenfalls ein Screenshot ohne persönliche Daten.

| Person | Rolle und Gerät | Prüfschritte |
| --- | --- | --- |
| 1 | Mitarbeitende, Smartphone | Anmeldung, Reiseanlage mit Erfolgsmeldung, Belegwahl, Pflichtfeldfehler, geöffnete Bearbeitung und Einreichschutz. Danach zulässig einreichen und den Direktlink öffnen. |
| 2 | Zweite Mitarbeitendenidentität, Laptop | Eigene Abrechnungen filtern, Direktlink und Browser-Zurück testen, Zugriff auf den fremden Testvorgang ohne Datenanzeige prüfen, eigenen JSON-Export abrufen. |
| 3 | Vorgesetzte, Tablet in Hoch- und Querformat | Zuständigen Vorgang und Beleg öffnen, mit Begründung zurückweisen und nach erneuter Einreichung genehmigen. Fokus und Tastaturbedienung prüfen, wenn eine Tastatur verfügbar ist. |
| 4 | Buchhaltung, Laptop und Tablet | Genehmigten Beleg öffnen, Vorgang zur Auszahlung freigeben, Zeitraum der Auswertung ändern und beide CSV-Downloadarten unterscheiden. Ein bereits ausgelieferter Finanzexport bleibt beim erneuten Download gleich. |
| 5 | Administration, Laptop und Smartphone | Synthetische Kostenstelle und Konto anlegen, Initialpasswortwechsel mit Person 2 bestätigen, administrative Deaktivierung und getrennte Anzeige einer temporären Sperre prüfen. |

Die Freigabe des Teams dokumentiert Gerätetests und Bedienbarkeit. Tests mit dokumentierter Restlücke bleiben offen und werden mit Aufgaben-ID vermerkt.

## A-04 Echtzeittest und Sitzungswiderruf

Der [separate Workflow](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47119093864) prüfte die unveränderte serverseitige Kontosperrlogik im isolierten Supabase-Stack über real verstrichene Zeit. Die ersten vier Fehlversuche erzeugten keine Sperrfrist. Der fünfte Fehlversuch setzte die Frist und die Administration zeigte denselben Ablaufzeitpunkt. Weitere Fehlversuche und das richtige Passwort während der Sperre änderten die Frist nicht. Das richtige Passwort wurde 11,7 Sekunden vor Ablauf abgewiesen. Nach 900,7 Sekunden war der Login erfolgreich. Zähler und Sperrstatus wurden zurückgesetzt. Eine nachfolgende administrative Deaktivierung sperrte die bestehende Sitzung und die erneute Anmeldung. Die öffentliche Antwort blieb für nicht registrierte, temporär gesperrte und administrativ deaktivierte Konten gleich.

## Technischer Freigabe-Nachtest

[CI-Lauf 23](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47123226909) prüfte die Anwendungs- und Testversion `4a1f7a30ac64d4dc1d92099e4d508d933763ca7f`. Bestanden wurden 19 Python-Tests, vier Frontend-Komponententests und 38 Browserprüfungen in Chromium, Firefox und WebKit. Vier doppelte Tablet-Prüfungen der Layoutmatrix wurden planmäßig übersprungen. Die Browserläufe mit realem Backend decken Organisation, Reiseanlage, Belege, Genehmigung, Freigabe und Auswertungs-CSV ab.

Der isolierte Upgrade-Test führte die beiden ausstehenden Migrationen auf synthetischem Altbestand aus und bestätigte den bestehenden RPC-Vertrag ohne Revisionsparameter. Anschließend wurden die Migrationen im sauberen Stack in Reihenfolge eingetragen und die SQL-, Data-API- und Rollenprüfungen ausgeführt. Der tatsächliche lokale Cloudflare-Cron rief den Aufbewahrungs-RPC auf. Im lokalen Worker griff das Anfragelimit beim 41. Aufruf. Der echte Storage-Test bestätigte den Download vor der Bereinigung, die Löschung nach Fristablauf, die Ablehnung eines erneuten Downloads und den wiederholbaren Lauf nach zwei simulierten Gateway-Störungen.

### NFA-04 Messprofil und Ergebnisse

Der CI-Runner verwendete einen isolierten Uvicorn-/Vite- und Supabase-Stack mit 300 gespeicherten Konten und 10.000 Ausgangsabrechnungen. Bei den Übersichten arbeiteten sechs Clients parallel mit höchstens sechs laufenden Anfragen. Die Statuswechsel wurden je Rolle seriell gemessen. Die Messung reicht vom Senden der Anfrage bis zum Empfang der vollständigen Antwort. Die Hochschulspezifikation legt keine konkrete Zahl gleichzeitiger Nutzer fest. Der Paralleltest desselben Vorgangs ist separat bestanden und gehört nicht zur Zeitstichprobe.

| HTTP-Geschäftsvorgang | n | Mittel ms | Median ms | P95 ms | P99 ms | Maximum ms | Fehler |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Postfach Vorgesetzte | 30 | 40 | 37 | 57 | 98 | 114 | 0 |
| Postfach Buchhaltung | 30 | 31 | 19 | 61 | 96 | 110 | 0 |
| Reisekostenauswertung | 30 | 36 | 24 | 70 | 72 | 72 | 0 |
| Eigene Abrechnungen Team 3 | 30 | 40 | 38 | 56 | 91 | 105 | 0 |
| Eigene Abrechnungen Team 4 | 30 | 41 | 38 | 53 | 103 | 123 | 0 |
| Eigene Abrechnungen Team 5 | 30 | 41 | 37 | 56 | 113 | 135 | 0 |
| Eigene Abrechnungen Team 6 | 30 | 39 | 40 | 54 | 61 | 64 | 0 |
| Genehmigungen | 30 | 10 | 9 | 13 | 14 | 15 | 0 |
| Freigaben | 30 | 10 | 9 | 12 | 14 | 14 | 0 |
| Einreichungen | 30 | 10 | 8 | 15 | 21 | 22 | 0 |
| Zurückweisungen Vorgesetzte | 30 | 9 | 9 | 13 | 21 | 24 | 0 |
| Erneute Einreichungen | 30 | 10 | 9 | 15 | 21 | 23 | 0 |
| Zurückweisungen Buchhaltung | 30 | 9 | 8 | 15 | 19 | 20 | 0 |

Alle 390 Messungen lagen unter einer Sekunde. Das Maximum betrug 135 ms. Eine Messung auf der vorgesehenen Cloudflare-Zielumgebung einschließlich Kaltstart steht aus.

## Wiederholung im vollständigen lokalen Stack

1. Anwendung nach dem README starten. Für den SQL-Test die leere lokale Testdatenbank mit allen Migrationen verwenden.

   ~~~powershell
   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f tests/db.sql
   ~~~

2. Für den Browsertest ein synthetisches Konto mit bereits geändertem Initialpasswort verwenden. Die Testwerte als `EXPENSEFLOW_E2E_EMAIL` und `EXPENSEFLOW_E2E_PASSWORD` in die lokale Prozessumgebung laden, dann `npx playwright install chromium` und `npm run test:e2e` ausführen. Für eine vollständige Abnahme zusätzlich genehmigen, freigeben, CSV- und JSON-Dateien öffnen und einen abgelaufenen Beleg tatsächlich aus Storage entfernen.
3. Lasttests auf einer separaten leeren lokalen Datenbank mit angewandten Migrationen ausführen. `tests/benchmark_seed.sql` erzeugt 300 Konten und 10.000 Abrechnungen. `uv run python -m scripts.benchmark` misst parallel die Übersichten von Vorgesetzten, Buchhaltung und Mitarbeitenden. Im Anschluss folgen je 30 Genehmigungen und Freigaben. Die Zielbereitstellung nach dem Deployment separat auf Kaltstarts und Hosting-Latenz prüfen.

   ~~~powershell
   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f tests/benchmark_seed.sql
   uv run python -m scripts.benchmark
   ~~~
