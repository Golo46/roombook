# Anforderungsnachverfolgbarkeit

Maßgeblich ist die Hochschulaufgabe „Thema Reengineering KI-generierter Software“, Fassung V10, Abschnitt 4. Das PDF-Backlog wurde mit den neun User Stories abgeglichen. Rollen und nicht-funktionale Anforderungen stammen ergänzend aus der Hochschulspezifikation. Die Zeilen entsprechen den 33 Akzeptanzkriterien in ihrer jeweiligen Listenreihenfolge.

| ID | Prüfgegenstand | Umsetzung | Nachweisstand |
| --- | --- | --- | --- |
| US-01.1 | Passwort nur als geeigneter Hash | Migration 1, `hash_password` und `passwords` | bcrypt-Ausführung in DB offen |
| US-01.2 | Fünf Fehlversuche, 15 Minuten Sperre | Migration 1, `ef_identity(login)` | DB-Fall vorbereitet |
| US-01.3 | 30 Minuten Inaktivität und jederzeitige Abmeldung | Migration 1, `actor` und `ef_identity(logout)`, `main.tsx` | DB- und Browserverifikation offen |
| US-02.1 | Reiseattribute einschließlich Anlass mit 3–200 Zeichen | `Trip` in `src/models.py` und Migration 2 | Teilprüfungen Modell bestanden |
| US-02.2 | Reiseende nach Beginn, höchstens 30 Tage | `Trip` plus DB-Check in Migration 2 | Modelltests bestanden, DB offen |
| US-02.3 | Keine überlappenden Reisen derselben Person | Migration 2, Exclusion Constraint | DB-Fall vorbereitet; zwei gleichzeitige API-Anfragen offen |
| US-02.4 | Genau eine Abrechnung je Reise als Entwurf | Migration 2, `ef_claims(create)`, `TripForm` | DB- und Browserfälle vorbereitet |
| US-03.1 | Datum, Kategorie, EUR-Brutto, 0/7/19 % MwSt | `Receipt`, Migration 2 und `ReceiptForm` | Modelltest bestanden, DB offen |
| US-03.2 | Reisedatum oder Fahrkarte bis zu 90 Tage vorher | Migration 2, `assert_receipt_date` | DB-Fall für 90-Tage-Grenze vorbereitet |
| US-03.3 | PDF/JPG/PNG bis 5 MB, Prüfung des Inhalts | `receipt_type`, `save_receipt`, privater Bucket in Migration 2 | Dateityp- und Größentests bestanden, tatsächliches Storage offen |
| US-03.4 | Centgenaue Netto- und MwSt-Rundung | Generierte Cent-Spalten, Migration 2 | DB-Fall vorbereitet |
| US-04.1 | Sätze für mehr als 8 Stunden, An-/Abreise und volle Tage | Migration 2, `allowances` | DB- und weitere Tagesgrenzfälle offen |
| US-04.2 | Taggenaue Gültigkeit der durch Buchhaltung gepflegten Sätze | Migrationen 2 und 3, `AllowanceRates` | DB-/Browserverifikation offen |
| US-04.3 | Kürzungen 20/40/40 % vom Vollsatz, kein negativer Betrag | Migration 2, `allowances` | DB-Fall für Frühstück vorbereitet |
| US-04.4 | Mitternacht ohne Übernachtung, überwiegende Abwesenheit | Migration 2, Zeitanteile und Rang bei `allowances` | Fachliche DB-Verifikation offen |
| US-05.1 | Einreichfenster Reiseende bis sechs Monate danach | Migration 2, `ef_claims(transition)` | Laufzeitprüfung der Grenzen offen |
| US-05.2 | Genau die vorgegebenen Statusübergänge | Migration 2, `ef_claims(transition)` | DB-Fälle für Workflow und erneutes Einreichen vorbereitet |
| US-05.3 | Zuständige Genehmigung und Verbot von Selbstgenehmigung/-freigabe | Migration 2, `may_approve` und `transition`, FastAPI-Aufruf | DB-Fall Selbstgenehmigung vorbereitet |
| US-05.4 | Zurückweisungsgrund und Protokoll aller Wechsel | `claim_history` und `transition`, Migration 2 | DB-Fall vorbereitet |
| US-05.5 | Änderungen nur bei Entwurf oder Zurückweisung | Migration 2, `assert_editable` und API | Negativprüfung gegen laufende API offen |
| US-06.1 | Buchhaltung sieht Genehmigungen und Belegdateien | Migration 2, `may_read`, `receipt_file` | Ende-zu-Ende offen |
| US-06.2 | Freigabe oder begründete Zurückweisung durch Buchhaltung | Migration 2, `transition` und `ClaimDetail` | DB-Freigabefall vorbereitet |
| US-06.3 | CSV-Schema, Steuer je Satz, genau ein Export je Abrechnung | Migration 4, `ef_reports`, `finance_csv` | CSV-Formatfunktion bestanden, Datenbankfall vorbereitet |
| US-07.1 | E-Mail eindeutig, Startpasswort und erzwungener Wechsel | Migrationen 1 und 3, `PasswordForm` | DB-Fall vorbereitet |
| US-07.2 | Personalnummer, Kostenstelle, Vorgesetzte, Geschäftsführung und Zyklusschutz | Migrationen 1–3, `check_organization` und `may_approve` | DB-Fälle für Zyklus und Geschäftsführung vorbereitet |
| US-07.3 | Kontosperre und Weiterleitung offener Genehmigungen | Migrationen 1 und 3, `current_approver` | DB-Fall vorbereitet |
| US-07.4 | Mindestens ein aktives Administrationskonto | Migration 1, `check_organization` | Negativprüfung offen |
| US-08.1 | Kostenstellen und Kategorien mit eigener Pauschalenkategorie | Migration 4, `ef_reports(overview)` | DB-Fall vorbereitet |
| US-08.2 | Maßgeblich ist das Freigabedatum | Migration 4, `released_at`-Filter | DB-Fall vorbereitet |
| US-08.3 | CSV der Auswertung | `cost_report` in `src/api.py` | CSV-Formatfunktion bestanden, API offen |
| US-09.1 | Eigene gespeicherte Daten als JSON | Migration 4, `ef_reports(privacy)`, `/api/privacy` | DB-Fall vorbereitet |
| US-09.2 | Automatische Löschung, Frist ab Freigabejahresende | Migration 4, `ef_retention`, Worker-Cron und Storage Gateway | DB-Fall vorbereitet, tatsächliche Cron-/Storage-Ausführung offen |
| US-09.3 | Kein Löschen eines Kontos mit aufbewahrten Abrechnungen | Migration 3, `ef_admin(delete_account)` | DB-Fall vorbereitet |
| NFA-01 | Deutsch, Desktop und Tablet | `frontend/`, adaptive CSS und Playwright-Projekte | Browserprüfung offen |
| NFA-02 | REST-API mit OpenAPI | FastAPI und `/api/openapi.json` | laufende Ausgabe offen |
| NFA-03 | Serverseitige Eingabevalidierung, verständliche Fehler | `src/models.py`, Migrationen, deutsche HTTP-Übersetzungen | Modelle und Gateway-Übersetzung bestanden, Vollständigkeit offen |
| NFA-04 | <1 s für Übersichten und Statuswechsel bei 300 Benutzern und 10.000 Abrechnungen | DB-Indizes, paginierte Übersichten, `tests/benchmark_seed.sql` und `scripts/benchmark.py` | Lastlauf offen |
