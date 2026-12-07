# Testbericht

## Finale menschliche Abnahme am 07.12.2026

Quelle sind die von der Projektleitung übermittelten Rückmeldungen der vier Personen zum veröffentlichten Stand vor den Abschlusskorrekturen. Browser, Versionen, genaue Abnahmezeiten und die geprüfte Worker-Versions-ID sind in den Rückmeldungen nicht angegeben.

| Person / Rolle | Als erfolgreich gemeldeter Umfang | Geräte und Schlussbewertung |
| --- | --- | --- |
| Lenn / Administration und Authentifizierung | Kostenstellen, Konten, Rollen/Organisation, Initialpasswortwechsel, Eindeutigkeit von E-Mail und Personalnummer, Vorgesetztenregeln, administrative Sperre, fünf Fehlversuche, automatische Entsperrung nach 15 Minuten und Logout nach 30 Minuten | Laptop und Smartphone. Fehlerposition und Sperrtext beanstandet, Verdacht auf zusätzliche Sperre. Keine ausdrückliche Schlussbewertung übermittelt. |
| Max / Mitarbeitende | Reiseanlage und -bearbeitung, ungültige Zeiträume und Überschneidungen, Belege und Dateivalidierung, Mehrwertsteuer, Pauschalen und Mahlzeiten, Schutz ungespeicherter Eingaben, Einreichung, Suche/Filter, Datenexport, Sommer- und Winterzeit | Gerät und Browser unbekannt. **GO**. Speicherbestätigung fehlt, Formulierung zur Acht-Stunden-Grenze zu prüfen. |
| Benny / Vorgesetzte | Alle 14 Fälle erfolgreich gemeldet. Genehmigung, begründete Zurückweisung, Korrektur und erneute Einreichung, Verlauf, Übergabe an Buchhaltung, Selbstgenehmigungsverbot, unberechtigte Zugriffe, Direktlinks, Filter, Browsernavigation und Schutz nach Abmeldung | Gerät und Browser unbekannt. Keine Fehler oder gesonderte Schlussbewertung übermittelt. |
| Luca / Buchhaltung | Genehmigte Abrechnungen und Belege, Selbstfreigabeverbot, Zurückweisung, Finanzexport und Wiederholungsdownload, Doppelexportschutz, Auswertungsfilter und ungültige Zeiträume, veraltete Ergebnisse/Downloadlinks, CSV-Abgleich und historische/aktuelle/künftige Pauschalen | Gerät und Browser unbekannt. **GO**. Physisches Tablet nicht getestet. Zurückweisung allein geprüft. |

Keine kritische Sicherheitslücke oder schwerwiegende funktionale Fehlfunktion gemeldet. Ein vollständiger gemeinsamer Rollenablauf ist nicht belegt. Der physische Tablet-Test bleibt offen.

### Technische Abschlussnachtests

| Fall | Korrektur/Befund | Ausführbarer Nachtest |
| --- | --- | --- |
| FINAL-01 / P2 | Konten, Kostenstellen und Aufbewahrung zeigen Fehler im betroffenen Formular. Strukturierte Feldfehler stehen am Eingabefeld. | `qa/final-organization.mjs`, Playwright mit realem API-/DB-Stack bei 1440 × 900, 820 × 1180 und 390 × 844. Die Aufbewahrung nutzt einen simulierten 503. Belege und Pauschalensätze verwenden bereits lokale Formularfehler. |
| FINAL-02 / P2 | Die administrative Deaktivierung greift vor dem Zähler. Eine vorhandene separate Sperre läuft bei Reaktivierung regulär aus. Der Login bietet einen einheitlichen Hinweis und die Administration zeigt beide Zustände getrennt. | `scripts/lockout_check.py`, HTTP und Datenbankzustand am isolierten Stack, einschließlich Echtzeitablauf und Vergleich der öffentlichen Antworten. |
| FINAL-03 / P3 | Bestätigung nach erfolgreicher Reisebearbeitung, bei erneutem Öffnen zurückgesetzt. | `qa/final-dst.mjs`, echter HTTP 200 und simulierter Konflikt 409 mit erhaltenem Formular. |
| FINAL-04 / P1-Prüfverdacht | V10 Abschnitt 4.3 US-04 fordert **mehr als 8 Stunden**. Die SQL-Bedingung verwendet strikt `> interval '8 hours'`, die API liefert die Berechnung und die UI stellt sie dar. Die Meldung „ab 8h“ ist als ungenaue Testformulierung eingeordnet. | `tests/allowance_seed.sql`, `qa/final-dst.mjs` und `scripts/acceptance_checks.py` prüfen 7:59 → 0,00 €, 8:00 → 0,00 €, 8:01 → 14,00 € in SQL, API, Browser und Finanzexport. Der Winterzeit-Test speichert nur den Anlass und vergleicht beide Zeitpunkte, 480 Minuten und 0,00 €. |

Im ersten [CI-Lauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47850459403) bestanden die gezielten Organisations-, Pauschalen-, Winterzeit- und Speicherprüfungen sowie Build und Sicherheitsaudits. Vier Browserprojekte prüften noch den bisherigen Login-Text. Dieser Browsertest prüft nun den einheitlichen Hinweis vom ersten bis zum fünften Versuch. Der separate [Echtzeitlauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47850459455) bestätigte den unveränderten Zähler bei Deaktivierung und die unveränderte Frist einer unabhängig bestehenden Sperre. Das richtige Passwort wurde 11,8 Sekunden vor Fristablauf abgewiesen. Die Anmeldung nach Ablauf gelang nach 900,8 Sekunden. Der Folgecommit ändert nur den Browsertest und diesen Nachweis.

Die Playwright-Läufe sind automatisierte Browserprüfungen in Viewports. Frühere KI-gestützte Browser-Stichproben und frühere automatisierte CI-Läufe beziehen sich auf die jeweils unten dokumentierten Versionen. Das Teamfeedback oben ist die menschliche Abnahme. Den Abschlusskandidaten im Pull Request anhand der aktuellen CI und des Echtzeitlaufs bewerten. Direkter Cloudflare-Cron, Zielperformance einschließlich Kaltstart, physisches Tablet und Dozentenzugriff bleiben gesonderte Nachweise.

## Verpflegungspauschalen am 07.12.2026

Der öffentliche Worker antwortete auf `/api/health` mit `{"status":"ok"}`. GitHub führte `3ab4f148aa40554d65e8e4f044d6bc100ecfab7f` als `main`. Der Vergleich basiert auf dem Produktionsschema mit sieben angewandten Migrationen und auf US-04 und US-05 der DHBW-Spezifikation V10, Abschnitt 4.3. [DHBW-Spezifikation V10](https://chatgpt.com/library?file_id=libfile_d63a5e9b2f488191873651fda41b8748&account_id=personal)

| Gültigkeit vor der Korrektur | Teilsatz | Vollsatz | Befund |
| --- | ---: | ---: | --- |
| Bis 11.04.2026 | – | – | Kein Satz vorhanden |
| 12.04.–30.06.2026 | 20,00 € | 50,00 € | Weicht vom amtlichen Inlandssatz ab |
| 01.07.–31.07.2026 | 25,00 € | 55,00 € | Weicht vom amtlichen Inlandssatz ab |
| 01.08.–15.12.2026 | 25,00 € | 55,00 € | Weicht vom amtlichen Inlandssatz ab |
| Ab 16.12.2026 | 2,00 € | 43,00 € | Künftiger Satz zum Prüfzeitpunkt mit offenem Ende, weicht vom amtlichen Inlandssatz ab |

Das jüngste Gültigkeitsdatum am jeweiligen Berliner Reisetag bestimmt den Satz. Der Primärschlüssel erzwingt eindeutige Startdaten. Ein Satz gilt bis zum nächsten Startdatum. Die Lücke liegt vor dem ersten Startdatum. Die Datenbank lässt kürzere Reisen ohne Anspruch ohne Satz berechnen. Bei anspruchsberechtigten Tagen mit fehlendem Satz liefert die Vorschau den jeweiligen Tag. Das Frontend sperrt die Einreichung und verweist an die Buchhaltung. Der Server prüft erneut und lehnt einen fehlenden Satz mit HTTP 409 ab.

In der Live-Stichprobe hatten 19 Vorgänge den Status Entwurf oder zurückgewiesen. Ein Entwurf vom 06.–12.02.2026 war an sieben Tagen ohne Satz. Seine Einreichungsfrist endete am 12.08.2026. Am Prüfzeitpunkt lagen 11 offene Vorgänge im Einreichungsfenster, fünf hatten ein künftiges Reiseende und drei waren verfristet. Kein Vorgang im Einreichungsfenster hatte zu diesem Zeitpunkt einen fehlenden Satz. Eine Zuordnung der ursprünglichen Meldung zu einem konkreten Teamkonto ist aus dem aktuellen Datenstand nicht belegbar.

Die lesende Simulation mit der produktiven Berechnungsfunktion und den vorgesehenen Sätzen änderte den Pauschalenbetrag bei 13 offenen Vorgängen, sechs davon im Einreichungsfenster. Sie beseitigte die fehlenden Februarsätze. Die Einreichungsfrist des Entwurfs blieb abgelaufen. Beide genehmigten und alle sieben freigegebenen, zugleich exportierten Vorgänge behielten ihre gespeicherten Pauschalen. Zum Prüfzeitpunkt gab es keinen Vorgang im Status eingereicht.

| Verpflichtender Prüffall | Ausführbarer Nachweis |
| --- | --- |
| Januar, Juni und Dezember 2026 sowie historische Reise | `tests/allowance_seed.sql` mit 14,00 € bzw. 12,00 € |
| Fehlender Satz, auch an einzelnen Tagen | `tests/allowance_seed.sql` und HTTP-409-Fachstatus in `tests/db.sql` |
| Acht Stunden, mehr als acht Stunden, Winterzeit | `tests/allowance_seed.sql` mit beiden UTC-Offsets und `qa/final-dst.mjs` für die Anlassänderung im Browser |
| Mehrtägige Reise, gestellte Mahlzeiten, Satzwechsel, Jahreswechsel | `tests/allowance_seed.sql` mit taggenauen Centwerten |
| Einreichung innerhalb und außerhalb der Frist | `tests/db.sql` und `scripts/acceptance_checks.py` |
| Satzänderung bei Entwurf, eingereichter, genehmigter, freigegebener und exportierter Abrechnung | `tests/db.sql` mit unverändertem Exportbetrag |
| Parallele Nutzung und Genehmigung bis Buchhaltungsfreigabe | `scripts/benchmark.py`, `scripts/acceptance_checks.py` und Browser-Workflows der regulären CI |

**Live-Nachweis.** Nach Freigabe und bestandenem isoliertem SQL-Test wurde das Stammdatenskript am 07.12.2026 ausgeführt. Die Prüfung aller 5.113 Kalendertage von 01.01.2014 bis 31.12.2027 ergab null Lücken und null abweichende Tagessätze. Alle 19 offenen Vorgänge haben vollständige Vorschauen. Elf liegen im Einreichungsfenster. Der Februar-Entwurf wird für alle sieben Tage berechnet und bleibt verfristet. Die Prüfsummen der genehmigten und freigegebenen Abrechnungen, Exportpositionen und Exportchargen sowie die sieben Migrationsversionen stimmten vor und nach der Korrektur überein. Live-Vorgänge wurden zur Prüfung lesend abgeglichen. Der isolierte Test deckt die tatsächlichen Statusübergänge ab. [CI mit isoliertem SQL-Test](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47771200036) · [Bereitstellung](DEPLOYMENT.md#inlandssätze-für-verpflegung).

## Prüfung des Release Candidate am 06.12.2026

**Kandidat:** `cc0075c479d4a5693117048b6c164a42120d5508` auf `fix/final-release-candidate`. Der Ausgangsstand war Produktionscommit `6c4d7d3dd91122ea1f3713fd4f78f8dbd6d3ee14` mit identischem Anwendungsbaum aus `develop`. Die Ergänzungen des Prüfbranches wurden übernommen. Die historische NO-GO-Entscheidung weiter unten bezieht sich auf diesen veröffentlichten Stand.

### Reproduktion, Ursache und Korrektur

- **EF-REG-01.** PostgreSQL speichert Reisebeginn und Reiseende als `timestamptz`. Die REST-API liefert absolute Zeitpunkte. `TripForm` wandelte beide in Berliner Wandzeiten für `datetime-local` um. Beim Speichern wurden beide Felder mit festen Offset-Kandidaten neu aufgebaut. Bei der doppelten 02:30 Uhr gewann immer das erste Vorkommen. Der unveränderte Ausgangsstand reproduzierte 01:30 → 00:30 UTC, 8 → 9 Stunden und 0,00 → 25,00 € bei synthetischen Pauschalensätzen. [Beide Fehler am Ausgangsstand](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47639071078).
- Das Formular führt unveränderte Beginn- und Endwerte unabhängig mit ihrem ursprünglich gelieferten Zeitpunkt und ihrer Präzision weiter. Die Auflösung geänderter Eingaben ermittelt Berliner Offsets aus der Zeitzonendatenbank des Browsers und prüft Kandidaten durch Formatierung zurück in die Eingabezeitzone. Die doppelte Stunde bietet die beiden Offsets an. Ein Zeitsprung ohne passende Uhrzeit löst eine deutsche Validierungsmeldung aus. Die API hat weiterhin den Vertrag mit absoluten ISO-Zeitpunkten. Die Weitergabe an PostgreSQL verwendet UTC und erhält Sekundenbruchteile. Der frühere Beginn, das Ende, die Acht-Stunden-Dauer und die Pauschale von 0,00 € wurden mit demselben Browserregressionstest nachgewiesen. Ein zweiter isolierter Acht-Stunden-Fall überprüfte darüber hinaus 11,90 € im Finanzexport, einschließlich der korrekt ausgegebenen 1,90 € MwSt. [Kandidatenlauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47641196249) · [Screenshots](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47641196249/artifacts/15983749815).
- **EF-ABN-01.** Vorher entfernte erst die 401 eines späteren Fachaufrufs die geschützte Ansicht. Eine lokal beobachtete 30-Minuten-Frist blendet jetzt die Anmeldung ein, indem der geschützte React-Baum mit den geladenen Daten entfernt wird. Die Frist folgt erfolgreich bestätigten Anfragen und wird zwischen Tabs geteilt. Aufwachen, Sichtbarwerden und Browser-History prüfen die Frist auf der Clientseite. Hintergrundtabs führen beim Start keine Sitzungsabfrage durch. Ein aktiver Benutzer kann die serverseitige Sitzung über reguläre Anfragen oder echte Eingabe verlängern. Bei einem Widerruf entfernt die nächste serverseitige 401 den geschützten Zustand. Die serverseitige Prüfung, HTTP-only-Cookies und 15-Minuten-Kontosperre gelten weiter. [Kandidatenlauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47641196249).
- **Lesender Live-Bestand.** Die temporäre Abfrage verglich für jede der 20 Abrechnungen die gespeicherten Endpunkte und die Berliner Offsets um mögliche Zeitwechsel. Keiner der 40 gespeicherten Endpunkte lag an einem Berliner Zeitumstellungstag oder in einer doppelt vorkommenden Uhrzeit. Keine der 20 Reisen hatte unterschiedliche Berliner Offsets an Beginn und Ende. Ein bereits überschriebener ursprünglicher Zeitpunkt wäre ohne externe Buchungs- oder Belegzeit bzw. unabhängigen Auditnachweis nicht sicher rekonstruierbar. Der Bestand wurde unverändert gelassen.

### Prüfung Datum, Uhrzeit und Zeitpunkt

| Bereich | Technische Grundlage und Gegenprobe |
| --- | --- |
| Anlage und Bearbeitung | Komponenten- und Browserprüfung mit Winterzeit, Sommerzeit, beiden Vorkommen der doppelten Stunde, geändertem Beginn bzw. Ende, unverändertem Anlass-/Ziel-Edit, mehrfachem Öffnen und Abbruch. UTC, Europe/Berlin und America/New_York als Browserzeitzonen. |
| Dauer und Überschneidungen | API-Modell und SQL rechnen mit absoluten Zeitpunkten. Acht Stunden über den Zeitwechsel, darunter und darüber, 30-Tage-Grenze und die Ausschlussregel für Überschneidungen geprüft. |
| Belegdatum, Pauschalengültigkeit und Mitternacht | Belegdatum und der Stichtag von Stammsätzen bleiben lokale Kalenderdaten. Die Fachlogik ordnet Kalendertage in Europe/Berlin zu, verwendet für die 8-Stunden-Grenze aber tatsächlich vergangene Zeit. Endzeit genau Mitternacht und Sekundenbruchteile werden unterschieden. |
| Fristen, Statusereignisse und Auswertung | Die Frist folgt der Berliner Kalenderregel. Statuszeiten speichern den absoluten Zeitpunkt. Freigabedatum, CSV, persönlicher JSON-Export und die Vergleichsbeträge wurden im Rollenablauf geprüft. |
| Authentifizierung und Aufbewahrung | Temporäre Sperre, Fristen und Sitzungsaktivität werden vom Server bewertet. Die Aufbewahrung folgt dem Freigabejahr nach Fachkalender. Die Aufbewahrungsfunktion und Storage-Löschung wurden isoliert nachgeprüft. |

### Technische Ergebnisse

- 76 einzeln gezählte Prüfungen bestanden, 0 im abschließenden Lauf fehlgeschlagen. Gezählt sind 21 Python-, 5 Frontend- und 38 reguläre Browserfälle sowie 10 gezielte Browser-/Geschäftsprozessfälle und 2 Echtzeitläufe. Vier duplizierte Playwright-Fälle wurden planmäßig übersprungen. Vier Prüfgruppen stehen aus: isolierte Cloudflare-Zielmessung, direkte Cron-Invocation, angemeldeter Live-Test und physische Geräte. Die TypeScript-, SQL-, API-, OpenAPI-, Storage-, Worker- und Sicherheitsprüfungen liefen zusätzlich grün. Die vier ausgelassenen Playwright-Ausführungen sind gekennzeichnete Tablet-Doppelungen. Die zwei erwarteten Fehlschläge der Fehlerreproduktion zählen zum Ausgangsstand.
- Der Browser entfernte nach 1.800 s ohne Eingabe die geschützte Ansicht und zeigte die deutsche Sitzungsmeldung. Der Server lehnte den alten Cookie mit HTTP 401 ab. Der Runner zählte während der Wartezeit keine Hintergrundanfragen. Die geschützte Ansicht blieb nach erneutem Laden verborgen. [Isolierter 30-Minuten-Lauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47639996314). Der [15-Minuten-Echtzeitlauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47639696948) bestätigte Login-Sperre nach fünf Fehlern, Ablehnung 11,7 s vor Ablauf, Freigabe nach 900,7 s und unabhängigen administrativen Widerruf.
- **Performance.** Das 390er-Messprofil mit 300 gespeicherten Konten, 10.000 Abrechnungen, bis zu sechs parallelen Übersichtsabfragen und seriellen Statuswechseln wurde isoliert wiederholt. Der lokale Worker gegen isolierte Supabase erreichte maximal **149 ms** bei null Fehlern. Mediane je Vorgang lagen zwischen 14 und 80 ms, P95 zwischen 20 und 127 ms und P99 zwischen 27 und 144 ms. Die separate API-Messreihe erreichte maximal **93 ms** bei null Fehlern. Die Netzwerklatenz, Kaltstarts und Managed PostgreSQL einer isolierten Cloudflare-Zielumgebung bleiben offen. Für das verbundene Supabase-Projekt waren keine separaten Branch-Datenbanken verfügbar. Eine geeignete isolierte Cloudflare-Testumgebung war nicht zugänglich. Version-URLs übernehmen Ressourcen der zugehörigen Version und sind nur bei getrennter Datenbank für diesen Lasttest geeignet. [Worker-Profil](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47639696993) · [API, Build und Security](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47641196308).
- **Cron.** Der eingecheckte UTC-Zeitplan ist `17 2 * * *`. Der lokale Worker führte den Scheduled Handler aus. Die isolierte Löschkette bestätigte Dateiabruf, Löschung und einen Wiederholungsfall. Supabase meldete produktiv am 06.12.2026 um 02:17:54 UTC HTTP 200 für `POST /rest/v1/rpc/ef_retention`. Der direkte Cloudflare-Eintrag zur konkreten Invocation und die Live-Löschung bleiben offen. Für den Nachweis genügen der passende erfolgreiche Scheduled-Eintrag mit UTC-Zeit, Worker-Version und Request-/Invocation-ID aus **Workers & Pages → expenseflow → Settings → Trigger Events → View events** bzw. Workers Logs.
- **Sicherheit.** Die lokalen Rollen-, Storage-, Authentifizierungs- und Delete-Regressionen, Abhängigkeits- und Git-Historienscans wurden erneut ausgeführt. Die sitzungsbezogene Frontend-Synchronisation speichert lediglich Kennung der lokalen Generation und Zeitgrenze. Testzugänge, Cookies und Fachdaten gehören zu den externen Server-/Browser-Sitzungen. Die technische Prüfung änderte keine Team-Konten, Live-Daten oder Cloudflare-Einstellungen.
- **Kriterienstand:** 33/33 Akzeptanzkriterien technisch erfüllt. 3/4 NFA vollständig nachgewiesen. NFA-04 bleibt bis zu einer isolierten Cloudflare-Zielmessung teilweise nachgewiesen. Die Hochschulvorgaben zum Dozentenzugriff und zur Gesamtdokumentation der Reengineering-Phasen werden weiterhin separat geprüft. Der angemeldete Live-Ablauf und reale Geräte bleiben bis zur autorisierten Bereitstellung und manuellen Abnahme offen.

### Persönliche Abnahme des Release Candidate (ca. 40 Minuten)

Vorbereiten: physisches Smartphone, Tablet und Laptop, die freigegebene Ziel-URL, eine synthetische Führungskraft, Buchhaltung und Administration, ein dediziertes Sperrtestkonto und ein zweites dediziertes Inaktivitätskonto. Die fünf Team-Testkonten behalten ihre Zugangsdaten. Die vier Rollen und beide Zeitprüfungen in getrennten Browserprofilen verwenden. In der Testinstanz eine synthetische Reise am 25.10.2026 mit Beginn 02:30 Uhr in der zweiten Zeitvariante (Winterzeit, UTC+01:00) und Ende 10:30 Uhr vorbereiten. Die Berechnung soll 0,00 € Pauschale anzeigen. Drei ausschließlich synthetische Belege als JPG, PNG und PDF bereitlegen. Der Finanzexport enthält weitere noch nicht exportierte Freigaben. Vor dem Export abstimmen, dass er ausschließlich für den vereinbarten Testbestand ausgeführt wird.

| Min. | Pflicht und Rolle | Aktion | Erwartung | Bestanden / Notiz |
| --- | --- | --- | --- | --- |
| 0–3 | A-01 · zwei getrennte Testprofile | In einem Profil die persönliche Abrechnung öffnen und dann 30 Minuten keinerlei Eingabe. Im anderen Profil fünfmal ein falsches Passwort eingeben, Zeitpunkt notieren und sofort einmal das richtige versuchen. | Verständlicher Hinweis zur 15-Minuten-Sperre. Richtiges Passwort wird währenddessen abgelehnt. Die Inaktivitätsansicht bleibt bis zu ihrer Frist unberührt. | ☐ |
| 3–8 | A-02 · Administration, Laptop | Kostenstelle und synthetisches Mitarbeitendenkonto anlegen, Führungskraft zuordnen und in dessen Profil anmelden. | Konto und Kostenstelle sichtbar. Initialpasswortwechsel ist vor Zugriff auf Fachdaten erforderlich. | ☐ |
| 8–13 | A-03 · Mitarbeitende, Tablet | Vorbereitete Reise öffnen, **nur den Anlass** ändern und speichern, erneut öffnen und neu laden. Nach dem Speichern erneut bearbeiten. In der Beginn-Auswahl prüfen, dass **Gespeicherte Zeit beibehalten** weiter die Winterzeit UTC+01:00 nennt. Ende und Pauschale mit dem Ausgangswert abgleichen. | Zeitvariante bleibt Winterzeit. Der gespeicherte Beginn ist 01:30 UTC, Ende 09:30 UTC. Dauer bleibt 8 Stunden und Pauschale 0,00 €. | ☐ |
| 13–19 | A-04 · Mitarbeitende, Smartphone | Eine vergangene Testreise mit eindeutigem Ziel anlegen, Belege mit 0/7/19 % ergänzen. Reise mit offenem Bearbeitungsformular einzureichen versuchen, dann Änderung speichern und regulär einreichen. | Erfolgsmeldung, richtige Belegbeträge, Einreichen bei offenem Formular gesperrt. Gespeicherte Änderung wird eingereicht. | ☐ |
| Ab Minute 15 nach dem fünften Versuch | A-05 · separates Sperrtestkonto | Auf demselben Testprofil einmal mit korrektem Passwort anmelden. | Das Konto ist automatisch wieder benutzbar. | ☐ |
| 19–28 | A-06 · Vorgesetzte, Mitarbeitende, Buchhaltung | Auf Tablet hoch und quer die Reise im Postfach öffnen. Begründet zurückweisen, als Mitarbeitende korrigieren, erneut einreichen, genehmigen und als Buchhaltung freigeben. | Verlauf, Rolle, Begründung und Status stimmen. Buchhaltung öffnet alle drei Belege. | ☐ |
| 28–36 | A-07 · Buchhaltung, Laptop | Auswertung nach Freigabedatum abgleichen. CSV und Finanzexport für den abgestimmten Bestand erstellen. Zeitraum ändern und prüfen, ob der alte Download verschwindet. | Export enthält korrekte Personalnummer, Kostenstelle, Gesamtbetrag und MwSt je Satz. Die Freigabe landet nur einmal im Finanzexport. | ☐ |
| Ab Minute 30 der Inaktivität | A-08 · separates Inaktivitätsprofil | Vor dem ersten Klick die Ansicht kontrollieren. Danach neu laden und Browser-Zurück wählen. Erneut anmelden. | Die Anmeldung war bereits ohne Eingabe sichtbar. Die geschützte Liste ist entfernt. Deutsche Meldung erklärt den Ablauf. Reload und Zurück zeigen keine alten Daten. | ☐ |
| 36–40 | A-09 · Mitarbeitende, Smartphone und Laptop | Direktlink, Suche und Statusfilter verwenden, unter **Mein Konto** persönliche Daten als JSON laden und abmelden. | Direktlink und Filter funktionieren. JSON enthält eigene Daten. Geschützte Route verlangt nach Logout Anmeldung. | ☐ |

Technische Berechtigungs-, Speicher-, Last- und Cron-Details stehen in den automatisierten Nachweisen. Die Abnahme verwendet die korrigierte, ausdrücklich zur Prüfung bereitgestellte Version.

### Freigabeempfehlung

**CONDITIONAL GO**. Beide Fehlerkorrekturen sind isoliert bestätigt. Für den produktiven Abschluss sind der autorisierte Rollout, der angemeldete Live- und Geräte-Nachweis sowie die ausstehenden Cloudflare-Nachweise erforderlich. Die Freigabe für Merge und damit ausgelöstem Cloudflare-Deployment ist separat erforderlich. Der frühere veröffentlichte Worker bleibt bis dahin aktiv. Der Kandidat enthält keine neue Datenbankmigration.

## Finale Softwareabnahme am 06.12.2026

### 1. Geprüfter Softwarestand

- `main` lag auf `6c4d7d3dd91122ea1f3713fd4f78f8dbd6d3ee14` und war aus dem zuletzt freigegebenen `develop`-Stand `d4af1d3bd77b8a0814ceb177a35df7d2ecc5c565` hervorgegangen. Der Dateivergleich zwischen beiden Ständen war leer. [Merge-Commit](https://github.com/luzBluemlein/ExpenseFlow/commit/6c4d7d3dd91122ea1f3713fd4f78f8dbd6d3ee14).
- Der Cloudflare-Produktionsbuild zu diesem Commit bestätigte die Worker-Version `16cadd78-004a-4884-bdae-35558fb67f7d`. Die neue Kostenstellenoperation und die Revisionsparameter waren in der öffentlich ausgelieferten API abrufbar. Die aktive Version wurde über das GitHub-Buildsignal und die Live-Signatur zugeordnet. Ein weiterer direkter Abgleich im Cloudflare-Dashboard war mangels Dashboardzugriff offen. [Produktionsbuild](https://dash.cloudflare.com/316372ca21ac3a5f10cf27971133dce6/workers/services/view/expenseflow/production/builds/dd162dbb-e2e5-4839-8f2f-05d18591341b).
- Auf Supabase wurden die sieben Git-Migrationsversionen, beide erwarteten Trigger und gültige Revisionen lesend verifiziert. Die letzten Versionen sind `20261203150632` und `20261203150727`. Die Abnahme änderte keine Team-Konten, bestehenden Live-Abrechnungen, Migrationen oder Live-Konfigurationen. Anwendungscode und Produktionsbranch blieben auf dem Prüfcodestand.

### 2. Funktionale Abnahme

DHBW V10, Abschnitt 4, und der korrigierte Product Backlog wurden gegen die vorhandene Anforderungsmatrix abgeglichen. Der isolierte Stack führte die freigegebenen Anwendungskomponenten mit den sieben Migrationen aus. Neu ausgeführt wurden der Upgrade-Test, die SQL-Prüfungen, die fachlichen HTTP-Tests, 19 Python-Tests, vier Frontend-Komponententests und 38 Browserprüfungen. Vier doppelte Tablet-Prüfungen wurden planmäßig übersprungen. Der separate Prüfbranch enthält die zusätzlichen Testfälle und Dokumentation. [Erneuter CI-Gesamtlauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47635543262).

### 3. Akzeptanzkriterien

| Story | Technisch erfüllt | Beurteilung |
| --- | ---: | --- |
| US-01 Anmeldung | 3/3 | Hash, serverseitige Sperre, Inaktivitätsgrenze und Abmeldung belegt. Der offene Tab hat einen separaten Bedienungsmangel. |
| US-02 Dienstreise | 3/4 | US-02.1 teilweise. Eine unverändert angezeigte Uhrzeit kann bei Bearbeitung zur Winterzeit einen anderen Zeitpunkt speichern. |
| US-03 Belege | 4/4 | Reisedatum und Fahrkarten-Grenze, drei Dateiformate und Cent-Rundung im isolierten Stack geprüft. |
| US-04 Pauschalen | 3/4 | US-04.1 teilweise. Die Serverberechnung an der Acht-Stunden-Grenze stimmt. Die Oberfläche kann beim Speichern die wirksame Dauer und damit die Pauschale verändern. |
| US-05 Einreichung und Genehmigung | 5/5 | Fristen, Statusfolge, Rollen, Ablehnung, Verlauf und Revisionskonflikt geprüft. |
| US-06 Buchhaltung und Finanzexport | 3/3 | Sichtbarkeit und Belege, Freigabe und Zurückweisung, einmalige Zuordnung zum Finanzexport und Betragsvergleich geprüft. |
| US-07 Organisation | 4/4 | Konto, Kostenstelle, Initialpasswort, Eindeutigkeit, Hierarchie, Weiterleitung und aktives Administrationskonto geprüft. |
| US-08 Auswertung | 3/3 | Summe je Kostenstelle und Kategorie, Freigabedatum, CSV und Filterwechsel geprüft. |
| US-09 Datenschutz | 3/3 | Eigener JSON-Export, isolierte Löschkette einschließlich Datei, Aufbewahrung und Löschsperre belegt. Das Produktionsprotokoll bestätigt einen erfolgreichen Aufruf der Aufbewahrungsfunktion im Cron-Zeitfenster. Der direkte Cloudflare-Ereignisnachweis bleibt offen. |
| **Summe** | **31/33** | **Zwei teilweise erfüllte Kriterien aus demselben Datenintegritätsbefund.** |

Der Kriterienstatus für jede Einzelanforderung steht in [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md). „Technisch erfüllt“ bezeichnet den isoliert verifizierten Anwendungsstand. 

### 4. Nicht-funktionale Anforderungen

| NFA | Ergebnis | Nachweis |
| --- | --- | --- |
| NFA-01 Deutsch, Desktop und Tablet | Technisch erfüllt | Deutsche Rollenoberflächen und Layoutprüfungen in Chromium, Firefox und WebKit. Geräteabnahme bleibt offen. |
| NFA-02 REST und OpenAPI | Erfüllt | Öffentliche OpenAPI geladen. Neue Operationen und Revisionsparameter, lokale Schema- und Mediendatentypprüfungen bestanden. |
| NFA-03 Verständliche serverseitige Validierung | Technisch erfüllt | Feld-, Termin-, Datei- und Workflow-Fehler in Modell-, SQL-, HTTP- und UI-Tests abgedeckt. Der fachliche Zeitfehler EF-REG-01 betrifft die Auswahl des Zeitpunkts vor dem API-Aufruf. |
| NFA-04 Unter 1 s bei 300 Konten und 10.000 Abrechnungen | Teilweise nachgewiesen | 390 isolierte HTTP-Messungen, maximal 103 ms, 0 Fehler. Eine gleichwertige Messreihe auf einem isolierten Cloudflare-Ziel einschließlich Kaltstart steht aus. |

Die 300 Konten sind gespeicherte Konten. Der Aufbau verwendete sechs gleichzeitig laufende Übersichtsclients und serielle Statuswechsel. Er umfasst 13 Gruppen mit je 30 vollständigen HTTP-Antworten. Die langsamste Gruppe erreichte ein Maximum von 103 ms. Die DB, REST-API und HTTP-Pfad wurden gemeinsam gemessen. Der Start erfolgte vor der ersten Messung. Die Hochschule nennt keine Anzahl gleichzeitiger Nutzer. Der Lauf vom 03.12. und der erneute Lauf nutzen dasselbe erweiterte Profil. Frühere Messreihen mit 180 bzw. 270 Proben lassen sich nur über ihre gemeinsamen Teilprofile vergleichen. [Messprotokoll des Integrationsjobs](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47635543262/job/146037717678).

Eine zweite Messung mit lokalem `workerd` und eigener isolierter Supabase-Instanz bestand dasselbe 390er-Profil mit maximal **193 ms** und null Fehlern. Der Testclient verwendete den sicheren Anwendungscookie auf der reinen Loopback-Verbindung, die Worker-Konfiguration blieb unverändert. Damit sind Worker-Laufzeit und Gateway zusätzlich geprüft. Edge-Netz, Managed PostgreSQL und Cloudflare-Kaltstarts liegen außerhalb dieser Messung. [Isolierter Worker-Messlauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47636469588).

### 5. End-to-End-Test

Eigenes Szenario im isolierten Stack über vier getrennte Rollen-Sitzungen. Administration legte Kostenstelle und Mitarbeitendenkonto an. Der erste Login verlangte den Passwortwechsel. Ein 10-Stunden-Entwurf mit gestelltem Frühstück verwendete die gepflegten Sätze und ergab 10,80 € Pauschale. Drei Belege (JPG, PNG, PDF) wurden je mit 0, 7 und 19 Prozent verarbeitet. Die Reise wurde bearbeitet, eingereicht, mit Begründung zurückgewiesen, korrigiert, erneut eingereicht, genehmigt und durch die Buchhaltung nach bytegleichem Abruf aller drei Belege freigegeben. Eine Zurückweisung ohne Grund wurde abgewiesen. Das vollständige Statusprotokoll enthielt Zeitpunkte und Namen. Finanz-CSV und Auswertung ergaben 38,40 € inklusive MwSt-Anteile von 0,00 €, 0,70 € und 1,90 €. Die Auswertung folgte dem Freigabedatum. Der persönliche JSON-Export enthielt das eigene Konto. Die gesonderte Prüfung zur Zeitumstellung im selben Workflow löste den erwarteten roten Jobstatus aus. [Unabhängiger E2E- und Grenzfalllauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47635802536).

### 6. Regressionstests

| Früherer Befund oder Prüffokus | Frischer Nachweis |
| --- | --- |
| A-01 Organisation, Erstanmeldung | Kostenstelle, Benutzerkonto und notwendiger Passwortwechsel im isolierten Vollstack bestanden. |
| A-02, A-05 sowie EF-UX-01/02 | Offenes Formular sperrt die Einreichung. Verwerfen-Warnung, erhaltene Eingabe und Einzelwirkung bei paralleler Speicherung/Einreichung bestätigt. |
| A-03 Rollen und Eigenfreigabe | Zuständige Führungskraft erfolgreich. Falsche Zuständigkeit, Selbstgenehmigung und Selbstfreigabe im isolierten Stack abgewiesen. |
| A-04 und EF-UX-06 | Echtzeitlauf am 06.12. im isolierten Stack bestanden. Nach genau fünf Fehlversuchen gesperrt. Richtiges Passwort 11,8 s vor Ablauf abgewiesen, nach 900,7 s akzeptiert. Zähler und Sperre zurückgesetzt. Administrative Deaktivierung und Sitzungswiderruf ebenfalls bestätigt. [Echtzeitlauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47635543267). |
| Sitzungsablauf | Der DB-Grenztest und HTTP-Logout sind bestanden. Die bereits dargestellte Ansicht bleibt bei Inaktivität sichtbar, siehe EF-ABN-01. |
| A-06 und EF-UX-05/09 | Vorherige Ergebnistabelle und CSV-Link werden nach Filteränderung entfernt. Export und Beschriftung wurden geprüft. |
| A-07 und EF-UX-07/11 | Direkte Detailadresse, Reload, Rückwärtsnavigation und Fokus im kontrollierten Browsertest geprüft. |
| A-08 bis A-10 | Feldmeldung, OpenAPI-Contract, verständliche Anmeldehinweise und Erfolgsmeldung bei Neuanlage geprüft. |
| Einreichungsfristen, Filter und Suche | Zukunft und > sechs Monate im isolierten HTTP-Test abgelehnt. Filter und Zuständigkeit in der SQL-Suite geprüft. Eine erneute Nutzung der Filter mit Team-Konten auf Live bleibt Teil der manuellen Abnahme. |
| EF-UX-03/04/08/10/12 | Breitenmatrix ohne seitenweiten Überlauf und Formularfokus bestätigt. Echte Touch-Erreichbarkeit, lesbare Tabellen und künftige Pauschalensätze in einer angemeldeten Live-Sitzung stehen zur Geräteabnahme. |

### 7. Sicherheit

Lesende Zielprüfung mit RLS auf zwölf von zwölf Anwendungstabellen, null direkten CRUD-Freigaben für Clientrollen, null Ausführungsrechten der Clientrollen auf fünf geprüfte RPCs und privatem Beleg-Bucket. Isoliert wurden die Rollen-/Objektkontrollen über die API, fehlende Clientrechte bei der Data API, der tatsächliche Dateiabruf für Berechtigte, Sessions, Statuswechsel, parallele Revisionen sowie die Datei- und Datenlöschung einschließlich wiederholbarer Gateway-Fehler geprüft. Die Abhängigkeits- und Secret-Scans bestanden im frischen Lauf. Die Stichprobe ergab keinen bestätigten P0-Befund. Am 06.12.2026 um 02:17:54 UTC protokollierte die Zielinstanz als einzige Retention-Anfrage im geprüften 24-Stunden-Fenster einen erfolgreichen `POST /rest/v1/rpc/ef_retention`. Das stützt die planmäßige Ausführung. Die zugehörige Cloudflare-Ereignis-ID und eine produktive Datei-Löschung wurden nicht direkt beobachtet. Methodik und Grenzen stehen im [Sicherheitsreview](SECURITY_REVIEW.md).

### 8. Usability und Geräte

Öffentliches Live-Frontend in Chromium, Firefox und WebKit mit fünf emulierten Viewports geprüft: Smartphone 390 × 844 und 844 × 390, Tablet 768 × 1.024 und 1.024 × 768, Laptop 1.366 × 768. Alle 15 Kombinationen luden die deutsche Anmeldung, meldeten die ungültige E-Mail lokal, blieben in der Fensterbreite und stellten die Anmeldung bei direkter Adresse, Reload und History-Navigation wieder her. In der Rolle-QA prüfte Chromium mit realem lokalen Backend außerdem die kontrollierte Navigation bei ungespeicherter Reisemaske. Die isolierte Layoutmatrix deckte zwölf Größen und vier Rollen ab, überwiegend mit synthetischen API-Antworten. Physische Geräte und angemeldete Live-Workflows bleiben ungetestet. In der Testumgebung stand keine freigegebene angemeldete Live-Testsitzung zur Verfügung. Die Rollenprüfungen liefen mit eigens angelegten Konten im isolierten Stack. [Öffentlicher Browserlauf](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47635897762).

### 9. Projektdokumentation

Anforderungsspezifikation, DoD, Matrix, Benutzeranleitung, Architekturdiagramm, Migrations- und Rückfallplan stimmen in den Kernpunkten überein. Veraltete Release-Freigaben in Projektstatus und Übergabe wurden aktualisiert. Der öffentliche Live-Nachweis, der isolierte Rollenablauf und offene Produktionsnachweise sind separat nachvollziehbar. Aus V10 außerhalb Abschnitt 4 bleiben der tatsächliche Dozentenzugriff sowie der vollständige Bewertungs- und Reengineering-Bericht nach Abschnitten 2 und 5 zu belegen. Im geprüften Repository war kein zusammenhängender Bericht mit ISO/IEC-25010/25023-Operationalisierung, identischem Vorher/Nachher-Messaufbau, drei begründeten Entwurfsmustern und Reflexion nachweisbar. Der Softwaretest bewertet die fachliche Umsetzung. Der Projektverantwortliche prüft die gesondert abgelegten Abgabeunterlagen und die Teambeiträge.

### 10. Befunde und Risiken

| ID und Einstufung | Modul, Rolle, Bezug | Reproduktion und Istzustand | Sollzustand und Maßnahme |
| --- | --- | --- | --- |
| **EF-REG-01 · P1 · bestätigt** | Reisebearbeitung, Mitarbeitende, US-02.1 und US-04.1 | Im isolierten Stack eine synthetische Reise ohne Übernachtung am 25.10.2026 mit der **zweiten** 02:30 Uhr (+01:00) bis 10:30 Uhr (+01:00) vorbereiten. Im Browser nur den Anlass ändern und speichern. Der ursprüngliche Beginn 01:30 UTC wurde zu 00:30 UTC. Acht Stunden wurden neun Stunden. Die rein lesende Gegenprobe mit den Sätzen der Ziel-DB ergab 0,00 € vor und 25,00 € nach dem Wechsel. [Browserprotokoll](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47635802536) · [Screenshots](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47635802536/artifacts/15982260940). | Unveränderte Zeitfelder erhalten ihre ursprünglichen Zeitpunkte. Bei Neuanlage oder bewusster Zeitänderung müssen die beiden Vorkommen einer lokalen Uhrzeit eindeutig auswählbar sein. Beide Offsets und eine reine Anlassänderung bis zur Pauschale erneut testen. |
| **EF-ABN-01 · P2 · bestätigt in UI-Simulation** | Sitzung, alle Rollen, erweiterter Nachtest zu US-01.3 | Abrechnungsliste mit synthetischer API im Browser öffnen und die Zeit um 30 Minuten vorspulen. Die Reise blieb ohne Aktion sichtbar. Beim folgenden Klick wies die simulierte abgelaufene Sitzung den Prüfaufruf ab und die Anmeldung erschien. Der getrennte SQL-Grenztest bestätigt die serverseitige Inaktivitätsgrenze. [Browserprotokoll](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47636164254). | Nach Sitzungsablauf die sichtbare Datenansicht automatisch leeren und zur Anmeldung wechseln. Inaktivität über eine echte 30-Minuten-Sitzung auf einem physischen Gerät nachtesten. |
| **EF-REG-02 · P3 · Dokumentation korrigiert** | Projektstatus und Übergabe, Betrieb, V10 Abschnitt 4.5 | Vor der Abnahme führten beide Dokumente den abgeschlossenen Merge und die beiden Migrationen als ausstehend. GitHub und Supabase zeigten den angewandten Release. | Status, Versionen und offene Nachweise führen. Die korrigierten Dokumente liegen auf dem Prüfbranch. |

**Offene Nachweise:** Authentifizierter Live-Ablauf, physische Geräte, direkter Cloudflare-Cron-Nachweis, Zielperformance einschließlich Kaltstart und externe Studienabgabeunterlagen. Auf Live gab es keinen Lasttest, keine absichtliche Sperre eines Teamkontos und keine destruktiven Prüfungen. Die Stichprobe enthält keinen weiteren bestätigten P1 oder P0. Seltene Layout- und Bedienungsfragen bleiben freiwillige Verbesserungen oder Prüfaufgaben.

### 11. Persönliche Abnahmecheckliste (ca. 40 Minuten)

Vorbereiten: ein zusätzliches synthetisches Konto für den Sperrtest mit bereits geändertem Passwort, eine synthetische Führungskraft, ein Buchhaltungs- und ein Administrationskonto sowie je einen PDF-, JPG- und PNG-Beleg. Für die neu anzulegende Reiseperson eine eigene Personalnummer und E-Mail verwenden. Die fünf Team-Testkonten behalten ihre Zugangsdaten. Rollen in getrennten Browserprofilen oder auf getrennten Geräten öffnen. Den Startzeitpunkt der Sperre und die Reise-ID notieren. Nur den vereinbarten synthetischen Testbestand verwenden. Der Finanzexport erfasst alle gerade noch nicht exportierten Freigaben. Den Export deshalb mit der Gruppe abstimmen oder in der isolierten Testinstanz ausführen.

| Test-ID | Benutzerrolle | Durchzuführende Aktion | Erwartetes Ergebnis | Bestanden | Bemerkung |
| --- | --- | --- | --- | --- | --- |
| M-01 Pflicht · Min. 0–3 | Separates Sperrtestkonto | Auf dem Smartphone fünfmal absichtlich ein falsches Passwort eingeben. Uhrzeit des fünften Versuchs notieren. Das richtige Passwort einmal sofort versuchen. | Verständliche Rückmeldung nach fünf Versuchen. Das richtige Passwort wird während der Sperre abgewiesen. | ☐ | Gerät, Browser, Sperrzeit |
| M-02 Pflicht · Min. 3–8 | Administration | Am Laptop **Organisation → Kostenstelle anlegen**. Danach **Konto anlegen**, Kostenstelle und direkte Führungskraft zuordnen. In einem zweiten Profil mit dem neuen Konto anmelden und das Initialpasswort ändern. | Kostenstelle und Konto erscheinen. Fachmenüs werden erst nach dem Passwortwechsel geöffnet. | ☐ | Test-ID, Kostenstelle |
| M-03 Pflicht · Min. 8–14 | Mitarbeitende | **Meine Abrechnungen → Neue Dienstreise**. Vergangenen Tag wählen, 08:00 bis 18:00 Uhr, Ziel und Anlass eintragen. Unter **Gestellte Mahlzeiten** Frühstück markieren. **Reise anlegen**. PDF, JPG und PNG mit 0, 7 und 19 Prozent Steuersatz hinzufügen. | Erfolgsmeldung, ein Entwurf, richtige Kategorie und Belegdateien. Pauschale = geltender Teilsatz minus 20 Prozent des Vollsatzes, mindestens null. Bruttobetrag = Netto + MwSt. | ☐ | Reise-ID, Beträge |
| M-04 Pflicht · Min. 14–19 | Mitarbeitende | **Reisedaten bearbeiten**, Anlass ändern. Einreichen probieren, solange das Formular offen ist. Beim Wechsel zu **Mein Konto** die Verwerfen-Abfrage abbrechen. Speichern, Direktlink neu laden, Browser-Zurück und -Vorwärts prüfen, dann **Abrechnung einreichen**. | Offenes Formular sperrt das Einreichen. Abgebrochener Wechsel behält die Eingabe. Reise bleibt über die Adresse erreichbar. Eingereicht ist der gespeicherte Stand. | ☐ | Bei Bedarf Tablet quer verwenden |
| M-05 Pflicht · frühestens Min. 16 | Separates Sperrtestkonto | Mindestens 15 volle Minuten nach dem fünften Fehlversuch auf dem Smartphone einmal mit dem richtigen Passwort anmelden. | Die Anmeldung funktioniert wieder. | ☐ | Zeitpunkt und Wartezeit |
| M-06 Pflicht · Min. 19–25 | Vorgesetzte / Mitarbeitende | Auf dem Tablet **Postfach → Testreise**. Zurückweisung einmal ohne Begründung probieren, dann begründet zurückweisen. Als reisende Person im **Verlauf** lesen, Anlass korrigieren, speichern und erneut einreichen. | Leere Begründung wird abgewiesen. Begründung, Person und Zeit sind sichtbar. Die korrigierte Fassung erscheint erneut im Postfach. | ☐ | Tablet hoch und quer |
| M-07 Pflicht · Min. 25–30 | Vorgesetzte / Buchhaltung | Vorgesetzte Person genehmigt. Als Buchhaltung **Postfach → Testreise** öffnen. Belege öffnen, Verlauf und Pauschale prüfen, **Zur Auszahlung freigeben** wählen. Bei einer eigenen Abrechnung auf die sichtbaren Aktionen achten. | Reihenfolge Zurückgewiesen → Eingereicht → Genehmigt → Freigegeben. Keine eigene Abrechnung lässt sich genehmigen oder freigeben. | ☐ | Belegdateien öffnen |
| M-08 Pflicht · Min. 30–36 | Buchhaltung | **Auswertung und Export**. Auf den heutigen Tag der Freigabe filtern und CSV laden. Zeitraum ändern und Sichtbarkeit des Links prüfen. **Neuen Export erzeugen** und Zeile der Test-Personalnummer mit Kostenstelle, Gesamtbetrag und MwSt pro Satz abgleichen. | Auswertung folgt dem Freigabedatum. Alter Link verschwindet nach Filteränderung. Finanz-CSV stimmt centgenau. Derselbe Export ist erneut abrufbar, die Abrechnung erscheint in keinem weiteren Export. | ☐ | Exportkennung, Gesamtbetrag |
| M-09 Pflicht · Min. 36–40 | Mitarbeitende / Administration | Auf Smartphone und Tablet **Meine Abrechnungen**, Suche und Statusfilter verwenden. Lesbarkeit, Fehlermeldungen und erreichbare Aktionsschaltflächen prüfen. Unter **Mein Konto** JSON laden, dann **Abmelden** und den Abrechnungslink öffnen. | Filter finden die Testreise. Felder, Beträge und Status sind lesbar. Das JSON enthält eigene Daten. Der direkte Link verlangt nach Abmeldung wieder eine Anmeldung. | ☐ | Gerät, Ausrichtung, Browser |
| M-10 Optional · parallel | Separates funktionsfähiges Testkonto | In einem eigenen Browserprofil zu Beginn eine Abrechnung öffnen und 30 Minuten ohne Aktivität stehen lassen. Vor dem ersten Klick sichtbaren Inhalt notieren, danach eine neue geschützte Ansicht öffnen. | Der nächste geschützte Zugriff verlangt Anmeldung. Prüfen, ob der offene Tab bereits eigenständig zur Anmeldung gewechselt hat. | ☐ | Keine Sitzung für M-01 oder M-05 verwenden |
| M-11 Pflichtnachtest · nach Korrektur | Mitarbeitende | Nur in isolierter Testinstanz die für EF-REG-01 vorbereitete Reise öffnen. Ausschließlich Anlass ändern und speichern. Uhrzeit, Pauschale und Exportbetrag vergleichen. | Der ursprüngliche Reisezeitpunkt und alle daraus berechneten Beträge bleiben erhalten. | ☐ | Verbindlicher Nachtest für die Freigabe |

Die technischen Rollen-, SQL-, Storage-, Aufbewahrungs- und Abhängigkeitstests stehen im [Sicherheitsreview](SECURITY_REVIEW.md) und in der [Anforderungsmatrix](REQUIREMENTS_TRACEABILITY.md).

### 12. Freigabeempfehlung

**NO-GO für den aktuellen Abgabestand.** Die Oberfläche verändert im bestätigten Winterzeitfall einen zuvor gespeicherten Reisezeitpunkt und damit potenziell den Erstattungsbetrag. Die Projektfreigabe sollte nach Korrektur von EF-REG-01, erneutem Nachweis der betroffenen Kriterien sowie dem Nachweis der offenen Pflichtprüfungen geprüft werden. Der Projektverantwortliche trifft die endgültige Entscheidung nach seinem manuellen Abnahmelauf.

## Frühere Teststände und Methoden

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
