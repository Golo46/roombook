# Anforderungsnachverfolgbarkeit

## Abschluss der menschlichen Abnahme

Die technische Referenz bestätigt 33/33 Akzeptanzkriterien und 3/4 NFAs. Für NFA-04 fehlt die Cloudflare-Zielmessung einschließlich Kaltstart. Die menschliche Abnahme ergänzt Rollenbefunde. Physisches Tablet und gemeinsamer Rollenablauf bleiben offen. Die Abschlussnachtests betreffen US-01.2, US-02.1, US-04.1, US-06.3, US-07.1–3 und NFA-01/03. [Nachtests und jeweiliger Prüfstand](TEST_REPORT.md#finale-menschliche-abnahme-am-07122026).

Maßgeblich ist die Hochschulaufgabe „Thema Reengineering KI-generierter Software“, Fassung V10, Abschnitt 4. Das korrigierte Backlog aus den Screenshots umfasst neun User Stories mit 33 Akzeptanzkriterien und vier nicht-funktionale Anforderungen. Alle User Stories sind Must-Have. Die Abnahmebedingungen der NFAs stehen in der [Definition of Done](NFA_DEFINITION_OF_DONE.md).

| Iteration | User Stories laut Backlog |
| --- | --- |
| 1 | US-01 Anmeldung, US-07 Benutzer und Organisation verwalten |
| 2 | US-02 Dienstreise anlegen, US-04 Verpflegungspauschalen berechnen |
| 3 | US-03 Belege erfassen, US-05 Abrechnung einreichen und genehmigen |
| 4 | US-06 Prüfen und freigeben, US-08 Reisekosten auswerten |
| 5 | US-09 Datenschutz und Aufbewahrung |

Der transaktionale Datenbanktest lief im vorgesehenen Supabase-Projekt und in GitHub Actions erfolgreich. Grenzfälle, die `tests/db.sql` nicht explizit prüft, bleiben separat offen.

Die Baseline-Ergebnisse unten beziehen sich auf den jeweiligen früheren Stand. Die Änderungen aus dem Gruppenfeedback betreffen insbesondere US-01.2, US-05.1, US-05.5, US-07.2, US-07.3, US-08.3 und NFA-01 bis NFA-03. Die neuen Prüfungen und der aktuelle Abnahmestand stehen im [Testbericht](TEST_REPORT.md) und im [Sicherheitsreview](SECURITY_REVIEW.md).

## Stand des Release Candidate am 06.12.2026

Der Kandidat `cc0075c479d4a5693117048b6c164a42120d5508` behebt EF-REG-01. In der Browserprüfung blieben beide gespeicherten Zeitpunkte nach einer reinen Änderung am Anlass unverändert. Die feste Winterzeit-Reise blieb acht Stunden lang und ergab 0,00 € Pauschale. Varianten, Zeitzonen, Bearbeitungen und Rollenablauf wurden nachgeprüft. US-02.1 und US-04.1 sind für den Kandidaten technisch erfüllt. Der Zustand der bereits veröffentlichten Version ist unten historisch erhalten.

US-01.3 ist im Kandidaten einschließlich automatischer Bereinigung der Oberfläche geprüft. **33/33 Akzeptanzkriterien sind technisch erfüllt**, **3/4 NFA vollständig nachgewiesen**. NFA-04 bleibt bis zu einer isolierten Cloudflare-Zielmessung einschließlich Kaltstart teilweise nachgewiesen. Angemeldeter Live-Test, physische Geräte und direkter Cloudflare-Cron-Nachweis sind eigene Freigabepunkte. [Kandidatenprüfung](TEST_REPORT.md#prüfung-des-release-candidate-am-06122026).

## Historische Abnahme des veröffentlichten Stands am 06.12.2026

DHBW V10 Abschnitt 4 und Product Backlog sind die Referenz. Die vorhandenen Einzelprüfungen wurden im qualifizierten isolierten Lauf erneut ausgeführt und um eigenständige Gegenproben ergänzt. US-02.1 und US-04.1 gelten wegen EF-REG-01 als teilweise erfüllt. 31 von 33 Funktionskriterien sind technisch bestätigt. Die angemeldeten Live-Abläufe, physischen Geräte, direkte Cloudflare-Cron-Ereignisse und NFA-04-Zielmessung bleiben offen. [Aktueller Abnahmebericht](TEST_REPORT.md#finale-softwareabnahme-am-06122026).

| ID | Sollzustand | Umsetzung | Testverfahren und beobachtetes Ergebnis | Status |
| --- | --- | --- | --- | --- |
| US-01.1 | Passwort nur als geeigneter Hash | Migration 1, `hash_password` und `passwords` | SQL: Anmeldung mit dem von PostgreSQL erzeugten bcrypt-Hash bestanden. | Bestanden |
| US-01.2 | Fünf Fehlversuche, 15 Minuten Sperre | Migration 1, `ef_identity(login)` | Echtzeit-HTTP-Test: fünf Fehlversuche, Sperrfrist, Grenzprüfung, abschließender Login und Zählerrücksetzung bestanden. | Bestanden |
| US-01.3 | 30 Minuten Inaktivität und jederzeitige Abmeldung | Migration 1, `actor` und `ef_identity(logout)`, `main.tsx` | Der isolierte SQL-Grenztest der Inaktivitätszeit und der HTTP-Logout sind bestanden. Die bereits dargestellte UI wird erst nach Benutzerinteraktion geschlossen, siehe EF-ABN-01. | Bestanden (Server) |
| US-02.1 | Reiseattribute einschließlich Anlass mit 3–200 Zeichen | `Trip` in `src/models.py` und Migration 2 | Normale Reiseanlage und Längenvalidierung bestanden. Beim Speichern einer unveränderten mehrdeutigen Uhrzeit ändert die Oberfläche den Zeitpunkt, siehe EF-REG-01. | Teilweise erfüllt |
| US-02.2 | Reiseende nach Beginn, höchstens 30 Tage | `Trip` plus DB-Check in Migration 2 | Modelltest: genau 30 Tage angenommen, eine Sekunde mehr und ungeordnetes Datum abgewiesen. SQL erzwingt zusätzlich die Dauergrenze. | Bestanden |
| US-02.3 | Keine überlappenden Reisen derselben Person | Migration 2, Exclusion Constraint | SQL: die zweite überlappende Reise derselben Person wurde durch die Ausschlussregel abgewiesen. | Bestanden |
| US-02.4 | Genau eine Abrechnung je Reise als Entwurf | Migration 2, `ef_claims(create)`, `TripForm` | HTTP, SQL und Browser: eine Neuanlage erzeugte eine Abrechnung mit Status Entwurf. | Bestanden |
| US-03.1 | Datum, Kategorie, EUR-Brutto, 0/7/19 % MwSt | `Receipt`, Migration 2 und `ReceiptForm` | HTTP: Belegdatum, Fahrt-, Übernachtungs- und sonstige Kosten als Bruttocents verarbeitet. Die Steuersätze 0, 7 und 19 Prozent wurden geprüft. | Bestanden |
| US-03.2 | Reisedatum oder Fahrkarte bis zu 90 Tage vorher | Migration 2, `assert_receipt_date` | SQL: gewöhnlichen Beleg innerhalb der Reise und Fahrkarte an der 90-Tage-Grenze angenommen. Gewöhnlichen Beleg vor Reisebeginn und Fahrkarte nach Überschreiten der 90 Tage abgewiesen. | Bestanden |
| US-03.3 | PDF/JPG/PNG bis 5 MB, Prüfung des Inhalts | `receipt_type`, `save_receipt`, privater Bucket in Migration 2 | HTTP/Storage: PDF, JPG und PNG bytegleich hoch- und heruntergeladen. Größen- und Typgrenze im Unit- und Browser-Test geprüft. | Bestanden |
| US-03.4 | Centgenaue Netto- und MwSt-Rundung | Generierte Cent-Spalten, Migration 2 | SQL und HTTP: beide Centwerte für 19 Prozent und der Steueranteil für 0 und 7 Prozent waren konsistent. | Bestanden |
| US-04.1 | Sätze für mehr als 8 Stunden, An-/Abreise und volle Tage | `allowances`, korrigiert in Migration 6 | Serverregeln für acht Stunden, Teil- und Vollsatz sowie Mitternachtsende bestätigt. Der Rundlauf über die Oberfläche kann die Dauer um eine Stunde verändern und den falschen Teilbetrag auslösen, siehe EF-REG-01. | Teilweise erfüllt |
| US-04.2 | Taggenaue Gültigkeit der durch Buchhaltung gepflegten Sätze | Migrationen 2 und 3, `AllowanceRates` | SQL: beim Überschreiten des Gültigkeitsdatums kam der neue Pauschalensatz zur Anwendung. | Bestanden |
| US-04.3 | Kürzungen 20/40/40 % vom Vollsatz, kein negativer Betrag | Migration 2, `allowances` | SQL: Frühstück und Höhe der Kürzung bei Mittag- und Abendessen geprüft. Der Betrag blieb mindestens null. | Bestanden |
| US-04.4 | Mitternacht ohne Übernachtung, überwiegende Abwesenheit | Migration 2, Zeitanteile und Rang bei `allowances` | SQL: die Pauschale der mitternachtsüberschreitenden Reise ohne Übernachtung fiel dem längeren Zeitanteil zu. | Bestanden |
| US-05.1 | Einreichfenster Reiseende bis sechs Monate danach | Migration 2, `ef_claims(transition)` | HTTP: Reise vor Ende und Reise nach Ablauf des Sechsmonatsfensters abgewiesen. Fristgerechte Einreichung angenommen. | Bestanden |
| US-05.2 | Genau die vorgegebenen Statusübergänge | Migration 2, `ef_claims(transition)` | HTTP und SQL: Einreichung, Genehmigung, Freigabe und erneute Einreichung nach Zurückweisung bestanden. Unzulässiger Übergang abgewiesen. | Bestanden |
| US-05.3 | Zuständige Genehmigung und Verbot von Selbstgenehmigung/-freigabe | Migration 2, `may_approve` und `transition`, FastAPI-Aufruf | HTTP: zuständige Führungskraft angenommen. Unzuständige Führungskraft, Selbstgenehmigung und Selbstfreigabe abgewiesen. Geschäftsführungsfall bestätigt. | Bestanden |
| US-05.4 | Zurückweisungsgrund und Protokoll aller Wechsel | `claim_history` und `transition`, Migrationen 2 und 6 | SQL und HTTP: unbegründete Zurückweisung abgewiesen und die vollständige Statusfolge protokolliert. Vorhandene zuordenbare Namen wurden migriert. | Bestanden |
| US-05.5 | Änderungen nur bei Entwurf oder Zurückweisung | Migration 2, `assert_editable` und API | HTTP: Änderung an einem bereits eingereichten Beleg mit 409 abgewiesen. Bearbeitung und erneute Einreichung nach Zurückweisung getestet. | Bestanden |
| US-06.1 | Buchhaltung sieht Genehmigungen und Belegdateien | Migration 2, `may_read`, `receipt_file` | HTTP und Browser: Buchhaltung sah den genehmigten Vorgang. Der zugehörige PDF-Beleg wurde bytegleich heruntergeladen. | Bestanden |
| US-06.2 | Freigabe oder begründete Zurückweisung durch Buchhaltung | Migration 2, `transition` und `ClaimDetail` | HTTP und Browser: Buchhaltung wies einen genehmigten Vorgang begründet zurück und gab einen genehmigten Vorgang frei. | Bestanden |
| US-06.3 | CSV-Schema, Steuer je Satz, genau ein Export je Abrechnung | Migration 4, `ef_reports`, `finance_csv` | SQL und HTTP: CSV mit Personalnummer, Kostenstelle, Gesamtbetrag und Steueraufteilung. Wiederholungsdatei war bytegleich und kein Doppelexport möglich. | Bestanden |
| US-07.1 | E-Mail eindeutig, Startpasswort und erzwungener Wechsel | Migrationen 1 und 3, `PasswordForm` | SQL: doppelte E-Mail abgewiesen. Browser und HTTP: Konto angelegt und Fachzugriff bis zum Initialpasswortwechsel blockiert. | Bestanden |
| US-07.2 | Personalnummer, Kostenstelle, Vorgesetzte, Geschäftsführung und Zyklusschutz | Migrationen 1–3, `check_organization` und `may_approve` | SQL, HTTP und Browser: eindeutige Personalnummer, Kostenstelle, Vorgesetztenbeziehung, Geschäftsführung und Zyklusprüfung bestanden. | Bestanden |
| US-07.3 | Kontosperre und Weiterleitung offener Genehmigungen | Migrationen 1 und 3, `current_approver` | SQL: Genehmigungsweiterleitung bei Deaktivierung bestätigt. Echtzeit-HTTP-Test: Sitzungswiderruf und erneute Anmeldung abgewiesen. | Bestanden |
| US-07.4 | Mindestens ein aktives Administrationskonto | Migration 1, `check_organization` | SQL: Versuch, das letzte aktive Administrationskonto zu deaktivieren, wurde mit einem Konflikt abgewiesen. | Bestanden |
| US-08.1 | Kostenstellen und Kategorien mit eigener Pauschalenkategorie | Migration 4, `ef_reports(overview)` | SQL und HTTP: Kategorie und Kostenstelle wurden aggregiert. Verpflegungspauschalen erschienen separat. | Bestanden |
| US-08.2 | Maßgeblich ist das Freigabedatum | Migration 4, `released_at`-Filter | SQL und früherer Live-Test: die Auswertung verwendete das Freigabedatum. Ein bloß passendes Reisedatum lieferte keinen Treffer. | Bestanden |
| US-08.3 | CSV der Auswertung | `cost_report` in `src/api.py` | HTTP und Browser: CSV-Download für den gewählten Auswertungszeitraum erfolgreich. Ein geänderter oder ungültiger Filter blendete den alten Download aus. | Bestanden |
| US-09.1 | Eigene gespeicherte Daten als JSON | Migration 4, `ef_reports(privacy)`, `/api/privacy` | HTTP: authentifizierter JSON-Dateidownload mit nur eigenen Abrechnungen. Passwort- und Sitzungshashes fehlten. | Bestanden |
| US-09.2 | Automatische Löschung, Frist ab Freigabejahresende | Migration 4, `ef_retention`, Worker-Cron und Storage Gateway | Löschfrist, lokale Cron-Auslösung, echtes Löschen aus dem isolierten Storage und Wiederholung bestätigt. Produktions-RPC im Cron-Zeitfenster bestätigt. Direkte Cloudflare-Cron-Historie bleibt separat offen. | Bestanden (isoliert) |
| US-09.3 | Kein Löschen eines Kontos mit aufbewahrten Abrechnungen | Migration 3, `ef_admin(delete_account)` | SQL: Kontolöschung bei aufzubewahrter Freigabe wurde abgewiesen. | Bestanden |
| NFA-01 | Deutsch, Desktop und Tablet | `frontend/`, adaptive CSS und Playwright-Projekte | Desktop, Tablet, drei Browser-Engines und zwölf Größen isoliert. Öffentliche Live-Anmeldung in 15 Browser-/Viewport-Kombinationen. Abnahme physischer Endgeräte bleibt offen. | Bestanden (technisch) |
| NFA-02 | REST-API mit OpenAPI | FastAPI und `/api/openapi.json` | Worker und HTTP: OpenAPI, Swagger UI, Sitzungscookie, Statusantworten sowie PDF-, CSV- und JSON-Medientypen geprüft. | Bestanden |
| NFA-03 | Serverseitige Eingabevalidierung, verständliche Fehler | `src/models.py`, Migrationen, deutsche HTTP-Übersetzungen | Modell, SQL, HTTP und Browser: fehlerhafte IDs und Zeiträume, ungültige Feldwerte, nicht erlaubte Statuswechsel und unpassende Dateien abgewiesen. | Bestanden |
| NFA-04 | <1 s für Übersichten und Statuswechsel bei 300 Benutzern und 10.000 Abrechnungen | DB-Indizes, paginierte Übersichten, `tests/benchmark_seed.sql` und `scripts/benchmark.py` | 390 erneute HTTP-Messungen mit 300 Konten und 10.000 Abrechnungen, Maximum 103 ms und null Fehler. Zweiter isolierter Messlauf mit lokalem Worker, Maximum 193 ms und null Fehler. Zielmessung mit Cloudflare und Kaltstart steht aus. | Teilweise nachgewiesen |
