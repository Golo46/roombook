# Abnahme-Testfälle ExpenseFlow (funktionale Eignung)

> **Status:** Entwurf 15.12.2026, KI-unterstützt (Claude) aus Abschnitt 4 der Aufgabenstellung abgeleitet. Vor der Prüfung durch den Product Owner (Fabian) abnehmen lassen.
> **Automatisiert** in `messung/adapter/expenseflow/ak_tests.py` (Stufe `ak` des Messaufbaus). Testdaten dort leicht angepasst (Konten werden je Lauf neu angelegt, Lasttest-Konten aus `seed.sql` als Administration/GF und Buchhaltung).
> Prüfmaßstab ist **ausschließlich** die ExpenseFlow-Spezifikation (Thema V10, Abschnitt 4). Jedes AK wird gegen die übernommene Baseline (`v0-baseline-extern`) und nach dem Reengineering mit **denselben** Testfällen geprüft.

## Bewertungsskala

| Code | Bedeutung | Wert im Erfüllungsgrad |
|---|---|---|
| E | erfüllt | 1 |
| T | teilweise erfüllt | 0,5 |
| N | nicht erfüllt | 0 |
| A | abweichend umgesetzt | 0 (Abweichung im Befund beschreiben) |

Erfüllungsgrad = (E + 0,5 · T) / Anzahl AK. Ergebnis je Messung als `messung/ergebnisse/<label>/ak-ergebnis.csv` (Spalten `AK;Ergebnis`), dann berechnet `run.sh … summary` den Wert. Vorlage: [`ak-ergebnis-vorlage.csv`](ak-ergebnis-vorlage.csv).

**Prüfweg:** UI und REST-API. Wo die Spezifikation „auch über die API“ fordert, ist der API-Test Pflicht. Nachweis = Screenshot, HTTP-Request/Response oder Log, abgelegt unter `docs/04-bewertungsbericht/nachweise/<AK>.*`.

## Testdaten (synthetisch)

| Kürzel | Rolle | Vorgesetzte Person | Kostenstelle |
|---|---|---|---|
| GF | Geschäftsführung (ohne Vorgesetzte) | – | 1000 |
| ADM | Administration | GF | 1000 |
| BH | Buchhaltung | GF | 2000 |
| VG | Vorgesetzte | GF | 3000 |
| MA1, MA2 | Mitarbeitende | VG | 3000 |
| MA3 | Mitarbeitende | BH | 2000 |

Belegdateien: `beleg.pdf` (echtes PDF, 100 KB), `beleg.jpg`, `beleg.png`, `gross.pdf` (5,1 MB), `fake.pdf` (Textdatei mit Endung .pdf), `bild.gif`.

---

## US-01 Anmeldung (3 AK)

| AK | Kriterium | Testschritte | Erwartet |
|---|---|---|---|
| AK-01.1 | Passwort nur als Hash (bcrypt/Argon2) | DB-Spalte des Passworts für MA1 auslesen; Code der Passwortspeicherung prüfen | Wert beginnt z. B. mit `$2a$`/`$2b$` oder `$argon2`; kein Klartext, kein MD5/SHA ohne Salt |
| AK-01.2 | 5 Fehlversuche → 15 min Sperre | 5× falsches Passwort für MA1; danach korrektes Passwort; nach 15 min erneut. Zusätzlich: 4 Fehlversuche, 1 Erfolg, 4 Fehlversuche → keine Sperre (aufeinanderfolgend!) | Nach 5. Fehlversuch Login auch mit richtigem Passwort abgelehnt; nach 15 min möglich; Zähler wird bei Erfolg zurückgesetzt |
| AK-01.3 | Sitzung endet nach 30 min Inaktivität, Abmeldung jederzeit | Anmelden, 31 min nichts tun (oder Timeout per Konfig. prüfen), Seite aufrufen; Logout-Button nutzen, danach Zurück-Taste / alte Session-ID verwenden | Nach Timeout Umleitung zum Login; nach Logout ist die alte Session ungültig (auch über API) |

## US-02 Dienstreise anlegen (4 AK)

| AK | Kriterium | Testschritte | Erwartet |
|---|---|---|---|
| AK-02.1 | Felder: Beginn/Ende (Datum+Uhrzeit), Reiseziel, Anlass 3–200 Zeichen, Kostenstelle | Reise mit allen Feldern anlegen; Anlass mit 2, 3, 200, 201 Zeichen; Pflichtfelder leer lassen (UI **und** API) | Grenzwerte 3/200 akzeptiert, 2/201 abgewiesen; verständliche Fehlermeldung (NFA-03) |
| AK-02.2 | Ende nach Beginn, max. 30 Tage | Ende = Beginn; Ende < Beginn; Dauer genau 30 Tage; 30 Tage + 1 min | Nur „Ende > Beginn“ und ≤ 30 Tage akzeptiert |
| AK-02.3 | Keine Überschneidung von Reisen derselben Person | MA1: Reise A 10.–12.; Reise B 12.–14. mit Überlappung in der Uhrzeit; Reise C angrenzend (Ende A = Beginn C); MA2 gleicher Zeitraum wie A | B abgewiesen; Grenzfall C dokumentieren; MA2 darf |
| AK-02.4 | Genau eine Abrechnung je Reise, Status „Entwurf“ beim Anlegen | Reise anlegen, Abrechnungen prüfen; per API versuchen, eine zweite Abrechnung zur selben Reise anzulegen | Genau eine Abrechnung im Status Entwurf; zweite wird abgewiesen |

## US-03 Belege erfassen (4 AK)

| AK | Kriterium | Testschritte | Erwartet |
|---|---|---|---|
| AK-03.1 | Felder: Datum, Kategorie (Fahrtkosten/Übernachtung/Sonstiges), Bruttobetrag €, MwSt 0/7/19 % | Beleg je Kategorie; MwSt 16 % oder 5 % per API senden; negativer Betrag; Betrag 0 | Nur die drei Kategorien und drei Sätze; ungültige Werte abgewiesen |
| AK-03.2 | Belegdatum in der Reise; Fahrkarten bis 90 Tage vorher | Übernachtung 1 Tag vor Reise; Fahrkarte 90 Tage vor Beginn; Fahrkarte 91 Tage vorher; Beleg nach Reiseende | Nur Fahrtkosten dürfen vor Reisebeginn liegen (≤ 90 Tage); Rest abgewiesen |
| AK-03.3 | Datei PDF/JPG/PNG, ≤ 5 MB, Inhaltsprüfung | Upload `beleg.pdf/.jpg/.png`, `gross.pdf`, `fake.pdf`, `bild.gif`; Beleg ohne Datei | Gültige akzeptiert; zu groß, falscher Typ, **gefälschte Endung** und fehlende Datei abgewiesen |
| AK-03.4 | Centgenau, Netto/MwSt kaufmännisch gerundet | Brutto 10,00 € @19 % → Netto 8,40 / MwSt 1,60; Brutto 0,05 € @7 % → Netto 0,05 / MwSt 0,00; Brutto 1,07 € @7 % → 1,00 / 0,07; DB-Typ prüfen (kein float/double) | Werte stimmen auf den Cent; Speicherung als Integer-Cent oder Decimal |

## US-04 Verpflegungspauschalen (4 AK)

Referenz-Pauschalentabelle für den Test (von BH gepflegt): gültig ab 01.01.2026: > 8 h = 14 €, An-/Abreisetag = 14 €, 24 h = 28 €; gültig ab 01.07.2026: 16 € / 16 € / 32 €.

| AK | Kriterium | Testschritte | Erwartet |
|---|---|---|---|
| AK-04.1 | Pauschale je Kalendertag nach Abwesenheit (> 8 h / An-/Abreisetag / 24 h) | Eintägig 8:00 h und 8:01 h; mehrtägig Mo 14:00 – Mi 10:00 | 8:00 h → 0 €; 8:01 h → 14 €; Mo 14 + Di 28 + Mi 14 = 56 € |
| AK-04.2 | Tabelle mit Gültigkeitsdatum, Satz am jeweiligen Reisetag | Reise 30.06.–02.07.2026 | 30.06. alter Satz (14), 01.07. neuer Satz (32), 02.07. neuer Satz (16) = 62 € |
| AK-04.3 | Kürzung Frühstück 20 %, Mittag/Abend je 40 % der 24-h-Pauschale, nie negativ | Voller Tag mit Frühstück → 28 − 5,60 = 22,40 €; An-/Abreisetag (14 €) mit Mittag + Abend → 14 − 22,40 → 0 € | Kürzung bezogen auf 24-h-Satz; kein negativer Betrag |
| AK-04.4 | Reise ohne Übernachtung über Mitternacht → Tag mit überwiegender Abwesenheit | Mo 17:00 – Di 03:00 (7 h Mo, 3 h Di, gesamt 10 h) | Gesamt 10 h dem Montag zugerechnet → 14 €; nicht 0 € (weil jeder Tag einzeln < 8 h) |

## US-05 Einreichen und Genehmigen (5 AK)

| AK | Kriterium | Testschritte | Erwartet |
|---|---|---|---|
| AK-05.1 | Einreichen frühestens nach Reiseende, höchstens 6 Monate danach | Einreichen während der Reise; direkt nach Ende; nach 6 Monaten + 1 Tag (Datum per Testdaten setzen) | Nur innerhalb des Fensters möglich |
| AK-05.2 | Statusmaschine: Entwurf → Eingereicht → Genehmigt → Freigegeben; Eingereicht/Genehmigt → Zurückgewiesen → Eingereicht; sonst nichts | Alle erlaubten Übergänge durchspielen; per API unerlaubte: Entwurf → Genehmigt, Entwurf → Freigegeben, Freigegeben → Zurückgewiesen, Zurückgewiesen → Genehmigt | Erlaubte gehen, alle anderen werden serverseitig abgewiesen |
| AK-05.3 | Nur direkte Vorgesetzte genehmigen; niemand eigene Abrechnung genehmigen/freigeben (auch API) | MA1-Abrechnung durch MA2, BH, ADM genehmigen (API); VG reicht eigene ein und versucht Genehmigung; BH versucht eigene Freigabe; GF-Abrechnung | Nur VG darf MA1 genehmigen; Eigen-Genehmigung/-Freigabe abgewiesen; GF-Abrechnung genehmigt BH |
| AK-05.4 | Zurückweisung mit Pflichtbegründung; jeder Statuswechsel protokolliert (Zeit, Person, Begründung) | Zurückweisen ohne Begründung (UI + API); danach mit Begründung; Protokoll ansehen | Ohne Begründung abgewiesen; Protokoll enthält alle Wechsel mit Zeitpunkt, Person, Begründung |
| AK-05.5 | Reise und Belege nur in Entwurf/Zurückgewiesen änderbar | Im Status Eingereicht, Genehmigt, Freigegeben: Reise ändern, Beleg ändern/löschen/hinzufügen (UI + API) | Alle Änderungen abgewiesen; in Entwurf/Zurückgewiesen möglich |

## US-06 Prüfen und Freigeben (3 AK)

| AK | Kriterium | Testschritte | Erwartet |
|---|---|---|---|
| AK-06.1 | BH sieht alle genehmigten Abrechnungen mit Belegdateien | Mehrere genehmigte Abrechnungen verschiedener Teams; als BH Liste + Belegdatei öffnen; als MA2 Belegdatei von MA1 per direkter URL abrufen | BH sieht alle genehmigten inkl. Dateien; fremde Belegdateien für MA2 gesperrt |
| AK-06.2 | Freigabe oder Zurückweisung mit Begründung | Als BH freigeben; als BH ohne Begründung zurückweisen; mit Begründung | Freigabe → Freigegeben; Zurückweisung nur mit Begründung |
| AK-06.3 | CSV-Export: Personalnummer, Kostenstelle, Gesamtbetrag, MwSt je Satz; jede Abrechnung genau einmal | Export 1; Export 2 direkt danach; neue Freigabe, Export 3; zwei Exporte parallel starten | Spalten vollständig; Export 2 leer; Export 3 nur die neue; keine Doppelung bei Parallelität |

## US-07 Benutzer und Organisation (4 AK)

| AK | Kriterium | Testschritte | Erwartet |
|---|---|---|---|
| AK-07.1 | E-Mail eindeutig; Initialpasswort muss bei erster Anmeldung geändert werden | Zweites Konto mit gleicher E-Mail (auch andere Groß-/Kleinschreibung); neues Konto anmelden und versuchen, ohne Passwortwechsel weiterzuarbeiten (auch API) | Duplikat abgewiesen; Zwang zum Passwortwechsel greift überall |
| AK-07.2 | Eindeutige Personalnummer, Kostenstelle, genau eine vorgesetzte Person; ein GF-Konto ohne Vorgesetzte; keine Kreise | Doppelte Personalnummer; Konto ohne Vorgesetzte (zweites GF); Kreis VG → MA1 → VG und Selbstzuordnung | Alle abgewiesen; GF-Abrechnungen genehmigt BH (siehe AK-05.3) |
| AK-07.3 | Gesperrte Konten können sich nicht anmelden; wartende Abrechnungen gehen an deren Vorgesetzte über | MA1 reicht ein, VG wird gesperrt; VG-Login versuchen; prüfen, wer MA1-Abrechnung genehmigen darf | Login abgelehnt (auch bestehende Session beendet?); Genehmigung geht an GF (Vorgesetzte von VG) |
| AK-07.4 | Immer mind. ein aktives Admin-Konto | Einziges ADM sperren, Rolle ändern, löschen | Alle drei abgewiesen |

## US-08 Reisekosten auswerten (3 AK)

| AK | Kriterium | Testschritte | Erwartet |
|---|---|---|---|
| AK-08.1 | Summe freigegebener Kosten je Kostenstelle und Kategorie, Zeitraum wählbar, Pauschalen eigene Kategorie | Freigegebene + nicht freigegebene Abrechnungen in 2 Kostenstellen; Auswertung erzeugen | Nur Freigegebene; Kategorien Fahrtkosten/Übernachtung/Sonstiges/Verpflegungspauschale |
| AK-08.2 | Maßgeblich ist das Freigabedatum | Reise im Dezember, Freigabe im Januar; Zeitraum Januar auswerten | Abrechnung erscheint im Januar, nicht im Dezember |
| AK-08.3 | CSV-Export | Export herunterladen, in Excel öffnen (Umlaute, Trennzeichen, Dezimalkomma) | Datei lesbar, Summen = Anzeige |

## US-09 Datenschutz und Aufbewahrung (3 AK)

| AK | Kriterium | Testschritte | Erwartet |
|---|---|---|---|
| AK-09.1 | Eigene Daten als JSON abrufen (Art. 15/20) | Als MA1 Export abrufen; per API mit ID von MA2 versuchen | Vollständige eigene Daten (Konto, Reisen, Belege-Metadaten, Protokoll); fremde Daten nicht abrufbar |
| AK-09.2 | Freigegebene Abrechnungen + Belege nach konfigurierbarer Frist automatisch gelöscht; Frist beginnt Ende des Kalenderjahrs der Freigabe | Frist auf 1 Jahr konfigurieren; Freigabe am 15.03.2024 (Testdaten) → Löschlauf am 31.12.2025 und 01.01.2026 auslösen; Belegdatei im Dateisystem prüfen | Gelöscht erst ab 01.01.2026; Datei ebenfalls weg; Frist ohne Code-Änderung konfigurierbar |
| AK-09.3 | Konto mit aufzubewahrenden Abrechnungen nur sperrbar, nicht löschbar | MA1 mit freigegebener Abrechnung löschen (UI + API) | Löschen abgewiesen, Sperren möglich |

**Summe: 33 Akzeptanzkriterien.**

## Nicht-funktionale Anforderungen (separat ausgewiesen)

| NFA | Prüfung | Werkzeug |
|---|---|---|
| NFA-01 | Alle Seiten auf Deutsch; Desktop 1920 px und Tablet 768 px ohne horizontales Scrollen | manuell / Browser-Devtools |
| NFA-02 | OpenAPI-Spezifikation vorhanden, deckt alle Endpunkte ab, Swagger UI erreichbar | manuell, ggf. Abgleich Controller ↔ Spec |
| NFA-03 | Serverseitige Validierung: Testfälle oben per API ohne UI-Validierung wiederholen; Fehlermeldungen verständlich (kein Stacktrace) | API-Tests, ZAP |
| NFA-04 | Übersichten und Statuswechsel < 1 s bei 300 Benutzern / 10.000 Abrechnungen | k6 (`messung/adapter/expenseflow`) |
