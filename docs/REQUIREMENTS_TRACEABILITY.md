# Anforderungsnachverfolgbarkeit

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

| ID | Prüfgegenstand | Umsetzung | Nachweisstand |
| --- | --- | --- | --- |
| US-01.1 | Passwort nur als geeigneter Hash | Migration 1, `hash_password` und `passwords` | Anmeldung mit bcrypt-Hash in der DB geprüft |
| US-01.2 | Fünf Fehlversuche, 15 Minuten Sperre | Migration 1, `ef_identity(login)` | Sperre und Aufhebung nach simuliertem Fristablauf geprüft |
| US-01.3 | 30 Minuten Inaktivität und jederzeitige Abmeldung | Migration 1, `actor` und `ef_identity(logout)`, `main.tsx` | Sitzungsablauf in der DB und Abmeldung im Browser geprüft |
| US-02.1 | Reiseattribute einschließlich Anlass mit 3–200 Zeichen | `Trip` in `src/models.py` und Migration 2 | Teilprüfungen Modell bestanden |
| US-02.2 | Reiseende nach Beginn, höchstens 30 Tage | `Trip` plus DB-Check in Migration 2 | Modelltests bestanden, DB offen |
| US-02.3 | Keine überlappenden Reisen derselben Person | Migration 2, Exclusion Constraint | Ablehnung einer Überschneidung in der DB geprüft. Gleichzeitige API-Anfragen offen. |
| US-02.4 | Genau eine Abrechnung je Reise als Entwurf | Migration 2, `ef_claims(create)`, `TripForm` | Entwurf bei Anlage in der DB und im Browser geprüft |
| US-03.1 | Datum, Kategorie, EUR-Brutto, 0/7/19 % MwSt | `Receipt`, Migration 2 und `ReceiptForm` | Modelltest bestanden, DB offen |
| US-03.2 | Reisedatum oder Fahrkarte bis zu 90 Tage vorher | Migration 2, `assert_receipt_date` | Annahme einer Fahrkarte an der 90-Tage-Grenze geprüft |
| US-03.3 | PDF/JPG/PNG bis 5 MB, Prüfung des Inhalts | `receipt_type`, `save_receipt`, privater Bucket in Migration 2 | Komponententests zu Dateityp und Größe sowie PDF-Rundlauf über 1 MiB gegen isolierten Supabase Storage bestanden |
| US-03.4 | Centgenaue Netto- und MwSt-Rundung | Generierte Cent-Spalten, Migration 2 | Netto- und Steuerwert für den 19-%-Fall in der DB geprüft |
| US-04.1 | Sätze für mehr als 8 Stunden, An-/Abreise und volle Tage | `allowances`, korrigiert in Migration 6 | Reiseende um 00:00 erzeugt keine zusätzliche Pauschale. Ein vollständig abwesender Kalendertag erhält den Vollsatz. |
| US-04.2 | Taggenaue Gültigkeit der durch Buchhaltung gepflegten Sätze | Migrationen 2 und 3, `AllowanceRates` | Wechsel des Satzes zwischen Reisetagen in der DB geprüft |
| US-04.3 | Kürzungen 20/40/40 % vom Vollsatz, kein negativer Betrag | Migration 2, `allowances` | Frühstück und Kürzung auf mindestens null in der DB geprüft |
| US-04.4 | Mitternacht ohne Übernachtung, überwiegende Abwesenheit | Migration 2, Zeitanteile und Rang bei `allowances` | Zuordnung einer Mitternachtsreise zum längeren Teil geprüft |
| US-05.1 | Einreichfenster Reiseende bis sechs Monate danach | Migration 2, `ef_claims(transition)` | Laufzeitprüfung der Grenzen offen |
| US-05.2 | Genau die vorgegebenen Statusübergänge | Migration 2, `ef_claims(transition)` | Normalablauf und erneutes Einreichen in der DB geprüft |
| US-05.3 | Zuständige Genehmigung und Verbot von Selbstgenehmigung/-freigabe | Migration 2, `may_approve` und `transition`, FastAPI-Aufruf | Ablehnung der Selbstgenehmigung und Zuständigkeit in der DB geprüft |
| US-05.4 | Zurückweisungsgrund und Protokoll aller Wechsel | `claim_history` und `transition`, Migrationen 2 und 6 | Bei neuen Wechseln und vorhandenen zuordenbaren Einträgen bleibt der Anzeigename im Verlauf erhalten. Historische Einträge bereits gelöschter Konten lassen sich nicht nachträglich zuordnen. |
| US-05.5 | Änderungen nur bei Entwurf oder Zurückweisung | Migration 2, `assert_editable` und API | Negativprüfung gegen laufende API offen |
| US-06.1 | Buchhaltung sieht Genehmigungen und Belegdateien | Migration 2, `may_read`, `receipt_file` | Ende-zu-Ende offen |
| US-06.2 | Freigabe oder begründete Zurückweisung durch Buchhaltung | Migration 2, `transition` und `ClaimDetail` | Freigabe durch die Buchhaltung in der DB geprüft |
| US-06.3 | CSV-Schema, Steuer je Satz, genau ein Export je Abrechnung | Migration 4, `ef_reports`, `finance_csv` | CSV-Funktion und einmalige DB-Exportzuordnung geprüft |
| US-07.1 | E-Mail eindeutig, Startpasswort und erzwungener Wechsel | Migrationen 1 und 3, `PasswordForm` | Startpasswort und erzwungener Wechsel in der DB geprüft |
| US-07.2 | Personalnummer, Kostenstelle, Vorgesetzte, Geschäftsführung und Zyklusschutz | Migrationen 1–3, `check_organization` und `may_approve` | Kontenanlage, Zyklus und Geschäftsführung in der DB geprüft |
| US-07.3 | Kontosperre und Weiterleitung offener Genehmigungen | Migrationen 1 und 3, `current_approver` | Sperre mit Weiterleitung in der DB geprüft |
| US-07.4 | Mindestens ein aktives Administrationskonto | Migration 1, `check_organization` | Negativprüfung offen |
| US-08.1 | Kostenstellen und Kategorien mit eigener Pauschalenkategorie | Migration 4, `ef_reports(overview)` | Zusammenfassung von Belegkosten und Pauschalen in der DB geprüft |
| US-08.2 | Maßgeblich ist das Freigabedatum | Migration 4, `released_at`-Filter | Tagesfilter anhand des Freigabezeitpunkts in der DB geprüft |
| US-08.3 | CSV der Auswertung | `cost_report` in `src/api.py` | CSV-Formatfunktion bestanden, API offen |
| US-09.1 | Eigene gespeicherte Daten als JSON | Migration 4, `ef_reports(privacy)`, `/api/privacy` | Eigene JSON-Daten aus der DB geprüft |
| US-09.2 | Automatische Löschung, Frist ab Freigabejahresende | Migration 4, `ef_retention`, Worker-Cron und Storage Gateway | DB-Teil inklusive Warteschlange geprüft. Live-Cron und Löschung aus Storage offen. |
| US-09.3 | Kein Löschen eines Kontos mit aufbewahrten Abrechnungen | Migration 3, `ef_admin(delete_account)` | Löschsperre in der DB geprüft |
| NFA-01 | Deutsch, Desktop und Tablet | `frontend/`, adaptive CSS und Playwright-Projekte | Desktop- und Tablet-Prüfung bestanden |
| NFA-02 | REST-API mit OpenAPI | FastAPI und `/api/openapi.json` | Im lokal gestarteten Python Worker geprüft |
| NFA-03 | Serverseitige Eingabevalidierung, verständliche Fehler | `src/models.py`, Migrationen, deutsche HTTP-Übersetzungen | Modelle und Gateway-Übersetzung bestanden, Vollständigkeit offen |
| NFA-04 | <1 s für Übersichten und Statuswechsel bei 300 Benutzern und 10.000 Abrechnungen | DB-Indizes, paginierte Übersichten, `tests/benchmark_seed.sql` und `scripts/benchmark.py` | CI-HTTP-Lastlauf bestanden. Laufzeit nach Cloudflare-Deployment offen. |
