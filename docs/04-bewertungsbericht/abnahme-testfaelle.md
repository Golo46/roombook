# Abnahme-Testfälle RoomBook (alle Akzeptanzkriterien + NFA)

> **Zweck:** Prüfung der funktionalen Eignung als Erfüllungsgrad der Akzeptanzkriterien (Aufgabenstellung Phase 2). Die Testfälle sind **nur aus der Spezifikation** abgeleitet, nicht aus einer konkreten Implementierung. So sind sie für jede RoomBook-Baseline verwendbar, auch für die der anderen Gruppe.
>
> **Status:** Entwurf (KI-unterstützt, siehe `docs/ki-nutzung.md`). Vor Verwendung im Bewertungsrahmen durch das Team prüfen (Verantwortlich: Fabian Groß, PO/QA).

## Bewertungsskala (laut Aufgabenstellung)

| Ergebnis | Bedeutung |
|---|---|
| **E** – erfüllt | Alle Testfälle des Kriteriums bestanden |
| **T** – teilweise erfüllt | Ein Teil bestanden, oder nur über einen Weg (z. B. UI ja, API nein) |
| **N** – nicht erfüllt | Funktion fehlt oder alle Testfälle scheitern |
| **A** – abweichend umgesetzt | Funktion vorhanden, verhält sich aber anders als spezifiziert (z. B. andere Grenzwerte) |

Erfüllungsgrad (Vorschlag): `(E + 0,5 · T) / 31` über die 31 Akzeptanzkriterien. NFA separat ausweisen.

## Testumgebung (für jeden Lauf identisch)

- Frischer Start (`docker compose down -v && docker compose up --build`), Version/Commit notieren
- Testkonten: je 1× Administration, 1× Facility Management (FM), 2× Mitarbeitende (MA1, MA2)
- Testdaten: mindestens 2 Standorte, Räume mit unterschiedlicher Kapazität/Ausstattung/Barrierefreiheit
- **Zeitabhängige Fälle** (Sperrdauer, Sitzungs-Timeout, 12-Monats-Anonymisierung, Zeitumstellung): entweder abwarten oder in der Testdatenbank Zeitstempel zurückdatieren. Methode im Ergebnis notieren.
- API-Fälle mit `curl` oder Swagger UI; Authentifizierung so, wie die Baseline sie anbietet
- Für jeden Testfall: Ergebnis (bestanden/nicht bestanden), Nachweis (Screenshot, curl-Ausgabe), ggf. Befund-Nr.

---

## US-01 Anmeldung

| ID | AK | Vorbedingung | Schritte | Erwartet |
|---|---|---|---|---|
| TC-01-1a | Passwort-Hash | Konto vorhanden | Passwortspalte in der DB ansehen | Kein Klartext; Format eines Passwort-Hashverfahrens (z. B. `$2a$`/`$2b$` bcrypt, `$argon2`) |
| TC-01-1b | Passwort-Hash | – | Zwei Konten mit gleichem Passwort anlegen, Hashes vergleichen | Hashes unterschiedlich (Salt) |
| TC-01-2a | Sperre nach 5 Fehlversuchen | Konto MA1 | 5× falsches Passwort, dann richtiges Passwort | 6. Versuch abgelehnt, verständlicher Hinweis auf Sperre |
| TC-01-2b | Sperre 15 Minuten | nach TC-01-2a | Nach < 15 min richtig anmelden; nach ≥ 15 min richtig anmelden | erst abgelehnt, danach erfolgreich |
| TC-01-2c | „aufeinanderfolgend“ | Konto MA2 | 4× falsch, 1× richtig, 4× falsch, 1× richtig | Keine Sperre (Zähler wird bei Erfolg zurückgesetzt) |
| TC-01-2d | Sperre auch über API | Konto MA1 | 5 Fehlversuche über API, dann Weboberfläche | Gesperrt (kein Umgehen über anderen Zugang) |
| TC-01-3a | Timeout 30 min | angemeldet | 30 min keine Aktion, dann Seite aufrufen | Weiterleitung zum Login |
| TC-01-3b | Keine Abmeldung bei Aktivität | angemeldet | 35 min lang alle ~10 min klicken | weiterhin angemeldet |
| TC-01-3c | Abmeldung jederzeit | angemeldet | „Abmelden“ auf verschiedenen Seiten; danach „Zurück“ im Browser | Abgemeldet, geschützte Seiten nicht mehr erreichbar |

## US-02 Räume verwalten (FM)

| ID | AK | Vorbedingung | Schritte | Erwartet |
|---|---|---|---|---|
| TC-02-1a | Attribute | FM angemeldet | Raum mit allen Attributen anlegen, bearbeiten | Name, Standort, Kapazität, Ausstattung (Mehrfachauswahl), Barrierefreiheit speicherbar |
| TC-02-1b | Name eindeutig je Standort | Raum „A1“ an Standort 1 | „A1“ erneut an Standort 1; „A1“ an Standort 2 | 1. abgelehnt mit Meldung, 2. erlaubt |
| TC-02-1c | Kapazität 1–200 | – | Kapazität 0, 1, 200, 201, -5, „abc“ | nur 1 und 200 gültig |
| TC-02-1d | Nur FM | MA1 angemeldet | Raumverwaltung über UI und API aufrufen/anlegen | verweigert (403 o. ä.) |
| TC-02-2a | Deaktiviert nicht in Suche | Raum R aktiv, frei | R deaktivieren, Suche über passenden Zeitraum | R erscheint nicht |
| TC-02-2b | Deaktiviert nicht buchbar | R deaktiviert | Buchung auf R direkt über API/URL versuchen | abgelehnt |
| TC-02-3a | Künftige Buchungen storniert | R mit künftigen Buchungen von MA1 und MA2 sowie einer vergangenen | R deaktivieren | künftige storniert, vergangene unverändert |
| TC-02-3b | Hinweis für Betroffene | nach TC-02-3a | MA1 meldet sich an / ruft Seite auf | Hinweis auf Stornierung beim nächsten Aufruf |
| TC-02-4 | Nie physisch löschen | – | Lösch-Funktion in UI/API suchen; DB nach Deaktivierung prüfen | keine Löschung möglich; Datensatz bleibt erhalten |

## US-03 Freie Räume suchen

| ID | AK | Vorbedingung | Schritte | Erwartet |
|---|---|---|---|---|
| TC-03-1 | Alle Filter | Räume mit unterschiedlichen Merkmalen | Jeden Filter einzeln und kombiniert setzen: Datum, Beginn, Ende, Standort, Mindestkapazität, Ausstattung (mehrere), Barrierefreiheit | Ergebnis entspricht jeweils allen gesetzten Filtern |
| TC-03-2a | Im gesamten Zeitraum frei | Buchung R 10:00–11:00 | Suche 09:00–10:00, 10:30–12:00, 11:00–12:00, 09:00–12:00 | R erscheint bei 09–10 und 11–12, nicht bei Überlappung |
| TC-03-2b | Stornierte blockieren nicht | stornierte Buchung R 14:00–15:00 | Suche 14:00–15:00 | R erscheint |
| TC-03-3 | Sortierung | Räume mit Kapazität 4, 8, 12 | Suche ohne Kapazitätsfilter | Reihenfolge aufsteigend nach Kapazität |

## US-04 Raum buchen

| ID | AK | Vorbedingung | Schritte | Erwartet |
|---|---|---|---|---|
| TC-04-1a | Nur Mo–Fr | – | Buchung an Samstag/Sonntag | abgelehnt |
| TC-04-1b | 08:00–20:00 | Werktag | 07:45–08:15, 08:00–08:15, 19:45–20:00, 19:45–20:15 | nur Fälle innerhalb 08–20 erlaubt |
| TC-04-1c | 15-Minuten-Raster | – | Beginn 09:10, Ende 09:40; Beginn 09:15, Ende 09:45 | 1. abgelehnt, 2. erlaubt |
| TC-04-2 | Dauer 15 min–4 h | – | Dauer 0, 15 min, 4 h, 4 h 15 min | nur 15 min und 4 h erlaubt |
| TC-04-3a | Frühestens nächste volle Viertelstunde | Uhrzeit z. B. 13:56 | Beginn 13:45, 13:56 (falls eingebbar), 14:00 | nur 14:00 erlaubt |
| TC-04-3b | Höchstens 60 Tage | – | Buchung heute+60 Tage, heute+61 Tage | 1. erlaubt, 2. abgelehnt (Zählweise im Ergebnis notieren) |
| TC-04-4a | Titel 3–100 Zeichen | – | Titel mit 2, 3, 100, 101 Zeichen, leer, nur Leerzeichen | nur 3 und 100 erlaubt |
| TC-04-4b | Teilnehmerzahl Pflicht, ≤ Kapazität | Raum Kapazität 6 | Teilnehmer leer, 0, 6, 7 | nur 6 erlaubt (0: Annahme notieren) |
| TC-04-5a | Keine Überschneidung | Buchung R 10:00–11:00 | 10:30–11:30, 09:00–10:00, 11:00–12:00 | 1. abgelehnt, 2./3. erlaubt (angrenzend ok) |
| TC-04-5b | Parallele Anfragen | – | 2 (besser 10–30) gleichzeitige API-Anfragen auf denselben Slot (Skript) | genau 1 erfolgreich |
| TC-04-6a | Max. 10 künftige Buchungen | MA1 hat 10 künftige | 11. Buchung | abgelehnt |
| TC-04-6b | Limit auch parallel | MA1 hat 8 künftige | 5 parallele Buchungen | höchstens 2 erfolgreich |
| TC-04-7a | Zeitzone Europe/Berlin | – | Buchung 09:00 anlegen; Anzeige UI, API-Antwort, DB prüfen | 09:00 Berlin in UI/API; DB konsistent (UTC-Speicherung ok) |
| TC-04-7b | Sommer-/Winterzeit | – | Buchungen 09:00 am Freitag vor und Montag nach der Zeitumstellung (Ende März / Ende Oktober) | beide werden als 09:00 angezeigt, Dauer korrekt |

## US-05 Eigene Buchungen verwalten

| ID | AK | Vorbedingung | Schritte | Erwartet |
|---|---|---|---|---|
| TC-05-1 | Trennung künftig/vergangen | MA1 hat vergangene und künftige Buchungen | Übersicht öffnen | getrennt dargestellt |
| TC-05-2a | Ändern/Stornieren bis 1 h vorher | Buchung in 2 h und in 30 min | beide ändern und stornieren | 1. erlaubt, 2. abgelehnt |
| TC-05-2b | Regeln aus US-04 bei Änderung | künftige Buchung | Änderung auf Samstag, auf 5 h Dauer, auf belegten Slot, Teilnehmer > Kapazität | jeweils abgelehnt |
| TC-05-3a | Nur eigene (UI) | Buchung von MA2 | MA1 versucht Ändern/Stornieren über UI (z. B. URL mit fremder ID) | verweigert |
| TC-05-3b | Nur eigene (API) | Buchung von MA2 | MA1: `PUT`/`DELETE` bzw. Storno-Endpunkt mit fremder ID | 403/404, Buchung unverändert |

## US-06 Belegung einsehen

| ID | AK | Vorbedingung | Schritte | Erwartet |
|---|---|---|---|---|
| TC-06-1 | Wochenansicht Mo–Fr | Buchungen über eine Woche | Wochenansicht eines Raums | alle Buchungen Mo–Fr sichtbar |
| TC-06-2 | MA sieht nur „belegt“ | Buchung von MA2 | MA1 öffnet Wochenansicht **und** API-Antwort prüfen | nur „belegt“, kein Titel, keine Person, auch nicht im HTML-Quelltext/JSON |
| TC-06-3 | FM sieht Details | Buchung von MA2 | FM öffnet Wochenansicht | Titel, buchende Person, Teilnehmerzahl sichtbar |

## US-07 Benutzer verwalten (Administration)

| ID | AK | Vorbedingung | Schritte | Erwartet |
|---|---|---|---|---|
| TC-07-1a | E-Mail eindeutig | Konto x@… vorhanden | Konto mit gleicher E-Mail (auch andere Groß-/Kleinschreibung) anlegen | abgelehnt |
| TC-07-1b | Initialpasswort + Änderungspflicht | – | Konto anlegen, damit anmelden | Passwortänderung wird erzwungen, vorher keine andere Funktion nutzbar |
| TC-07-2a | Gesperrt: kein Login | Konto MA2 | sperren, Login versuchen (UI + API) | abgelehnt |
| TC-07-2b | Gesperrt: Buchungen storniert | MA2 mit künftigen Buchungen | sperren | künftige Buchungen storniert |
| TC-07-2c | Laufende Sitzung | MA2 angemeldet | Admin sperrt MA2, MA2 klickt weiter | Sitzung beendet / Aktionen verweigert (Verhalten notieren) |
| TC-07-3 | Mind. 1 aktiver Admin | genau 1 Admin | letzten Admin sperren, Rolle ändern | abgelehnt |
| TC-07-x | Nur Administration | MA1 angemeldet | Benutzerverwaltung über UI/API | verweigert |

## US-08 Auslastung auswerten (FM)

| ID | AK | Vorbedingung | Schritte | Erwartet |
|---|---|---|---|---|
| TC-08-1 | Auslastung in % | bekannte Buchungen, z. B. 1 Woche, Raum R: 12 h gebucht | Auswertung für diese Woche | 12 h / (5 × 12 h) = 20 % (von Hand nachrechnen) |
| TC-08-2 | Stornierte zählen nicht | zusätzliche stornierte Buchung in R | Auswertung erneut | Wert unverändert |
| TC-08-3 | CSV-Export | – | Export herunterladen, in Tabellenkalkulation öffnen | gültige CSV, Werte = Anzeige, Umlaute korrekt |
| TC-08-x | Nur FM | MA1 | Auswertung über UI/API | verweigert |

## US-09 Datenschutz

| ID | AK | Vorbedingung | Schritte | Erwartet |
|---|---|---|---|---|
| TC-09-1a | Anonymisierung nach 12 Monaten | Buchungen mit Ende vor 12 Monaten + 1 Tag und vor 11 Monaten (DB zurückdatieren) | Job abwarten bzw. auslösen | Titel und Person nur bei der älteren entfernt |
| TC-09-1b | Bleibt für Auswertung | nach TC-09-1a | Auslastung für den Zeitraum | anonymisierte Buchung zählt weiter |
| TC-09-2 | Datenexport JSON | MA1 mit Buchungen | Export abrufen | gültiges JSON mit allen gespeicherten Daten von MA1 (Konto, Buchungen); keine Daten anderer, kein Passwort-Hash |

---

## Nicht-funktionale Anforderungen

| ID | NFA | Schritte | Erwartet |
|---|---|---|---|
| TC-NFA-01a | Deutsch | Alle Seiten, Fehlermeldungen, E-Mails/Hinweise durchgehen | durchgehend Deutsch |
| TC-NFA-01b | Desktop + Tablet | Browser 1920×1080 und 768×1024 (DevTools) | alle Funktionen bedienbar, nichts abgeschnitten |
| TC-NFA-02 | OpenAPI | OpenAPI-Dokument abrufen, mit Validator prüfen; Stichprobe: dokumentierte Endpunkte = vorhandene | gültig, vollständig |
| TC-NFA-03a | Serverseitige Validierung | Ungültige Eingaben direkt per API/`curl` senden (Browser-Validierung umgehen) | abgelehnt |
| TC-NFA-03b | Verständliche Fehler | Fehlermeldungen aus allen Testfällen sammeln | für Laien verständlich, keine Stacktraces/Technikbegriffe |
| TC-NFA-04 | < 1 s bei 50 Räumen / 10.000 Buchungen | Testdaten erzeugen, Lasttest Suche + Buchung (siehe Messaufbau) | Antwortzeit < 1 s (Perzentil im Bewertungsrahmen festlegen) |

---

## Ergebnisübersicht (je Lauf ausfüllen)

Baseline: ______ · Commit: ______ · Datum: ______ · Prüfer: ______

| AK | E/T/N/A | Testfälle (bestanden/gesamt) | Befund |
|---|---|---|---|
| US-01 Hash | | | |
| US-01 Sperre | | | |
| US-01 Sitzung/Abmeldung | | | |
| US-02 Attribute | | | |
| US-02 Deaktiviert | | | |
| US-02 Storno + Hinweis | | | |
| US-02 Nie löschen | | | |
| US-03 Filter | | | |
| US-03 Gesamter Zeitraum | | | |
| US-03 Sortierung | | | |
| US-04 Zeitfenster/Raster | | | |
| US-04 Dauer | | | |
| US-04 Vorlauf | | | |
| US-04 Pflichtangaben | | | |
| US-04 Überschneidung/Parallel | | | |
| US-04 Max. 10 | | | |
| US-04 Zeitzone | | | |
| US-05 Trennung | | | |
| US-05 Frist + Regeln | | | |
| US-05 Nur eigene | | | |
| US-06 Wochenansicht | | | |
| US-06 MA „belegt“ | | | |
| US-06 FM Details | | | |
| US-07 E-Mail/Initialpasswort | | | |
| US-07 Sperren | | | |
| US-07 Mind. 1 Admin | | | |
| US-08 Auslastung | | | |
| US-08 Storno | | | |
| US-08 CSV | | | |
| US-09 Anonymisierung | | | |
| US-09 JSON-Export | | | |
| **Summe (31)** | | | |
