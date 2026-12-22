# Bewertungsbericht Baseline ExpenseFlow (Phase 2)

> **Status:** Entwurf vollständig (15.12.2026): alle 11 Maße aus dem finalen Lauf `vorher`, Ist-Architektur, Schwachstellenkatalog #40–#50. Text-Überarbeitung: Robin (E-013); Prüfung der Maß-IDs am Normtext offen.
> KI-unterstützt (Claude), siehe `docs/ki-nutzung.md`. Bewertung und Priorisierung entscheidet die Gruppe.

Gliederung:
1. Erhobene Metriken (alle Maße aus dem [Bewertungsrahmen](../03-bewertungsrahmen/README.md))
2. Rekonstruierte Ist-Architektur (Diagramm)
3. Prüfung aller Akzeptanzkriterien: erfüllt / teilweise / nicht erfüllt / abweichend ([Testfälle](abnahme-testfaelle.md))
4. Schwachstellenkatalog, priorisiert nach Schwere und Aufwand → GitHub Issues mit Label `befund`

## 1. Vorher-Messung `vorher` (15.12.2026, 12:20 – 12:24)

| Angabe | Wert |
|---|---|
| App-Stand | `325e1a1` (Tag `expenseflow-baseline-v1.0.0` = `v0-baseline-extern`), Kopie per `git archive` |
| Messaufbau | `messung/` Stand Branch `docs/expenseflow-phase2-start`, Fingerabdruck `messung_sha256=7d1b86a7ca1620c4` ([meta.txt](messung-vorher/meta.txt)) |
| Rechner | MacBook (Apple Silicon) von Luca, Docker Desktop, lokal (keine Cloud), frische Datenbank |
| Rohdaten | [`messung-vorher/`](messung-vorher/) (Zusammenfassung, Kennzahlen, AK-Ergebnis + Nachweis-Log, k6, ZAP, SQL-Komplexität, Kopplung, Ruff, lizard, API-Log) |

Ablauf-Hinweise (ehrlich dokumentiert): Vor dem gültigen Lauf gab es am 15.12. mehrere ungültige Probeläufe – alle wegen Fehlern **im Messaufbau**, nicht in der Baseline: k6-Skript (Cookie-Jars), `vite preview` lehnte den Docker-Host ab (alle Lasttest-/ZAP-Anfragen 403), Stopp-Stufe brach still ab, Abnahmeprüfung anfangs fehlerhaft, ein Lauf maß versehentlich API-Prozesse eines Vorlaufs. Jeder Fehler wurde behoben und mit einer Schutzprüfung versehen (Rauchtest, Gültigkeitskennzahl `nfa04_messung_gueltig`, Portprüfung). Der Lauf `vorher` ist vollständig und ohne Warnung durchgelaufen.

### Werte der Maße aus dem Bewertungsrahmen

| # | Maß | Ergebnis | Zielwert (Vorschlag) | Bewertung |
|---|---|---|---|---|
| 1 | FCp-1-G Funktionale Abdeckung | **1,0** (33 von 33 AK erfüllt) * | ≥ 0,95 | erfüllt |
| 2 | FCr-1-G Funktionale Korrektheit | **1,0** (19 von 19 Rechen-/Regelfällen) * | 1,0 | erfüllt |
| 3 | MMo-1-G Kopplung | **0,923** (12 von 13 Modulen; Ausreißer `frontend/main.tsx` mit Fan-out 6), keine Zyklen | ≥ 0,9 | erfüllt |
| 4 | MMo-2-S Angemessenheit der zyklomatischen Komplexität | **0,953** (325 von 341 Funktionen CCN ≤ 10). Je Sprache: Python 0,976 · TypeScript 0,961 · **SQL 0,792** | ≥ 0,95, keine Funktion > 20 | teilweise: 6 Funktionen > 20 (s. u.) |
| 5 | MRe-2-S Konformität mit Codierregeln | **0,769** (10 von 13 Modulen ohne Verstoß; 8 Ruff-Verstöße in `api.py`, `gateway.py`, `models.py`; ESLint 0) | ≥ 0,9 | nicht erfüllt |
| 6 | SCo-1-G Zugriffskontrollierbarkeit | **1,0** (20 von 20 unberechtigten Zugriffen abgewiesen) * | 1,0 | erfüllt |
| 7 | SAu-1-G Authentifizierungsmechanismen | **1,0** (15 von 15 Prüfpunkten) * | 1,0 | erfüllt |
| 8 | SAc-1-G Audit-Trail | **1,0** (27 von 27 Statuswechseln protokolliert, mit Zeit/Person/Begründung) * | 1,0 | erfüllt |
| 9 | PTb-1-G Mittlere Antwortzeit | **33–41 ms** Übersichten, **36–50 ms** Statuswechsel | < 500 ms | erfüllt |
| 10 | PTb-2-G Angemessenheit der Antwortzeit | **1,0** (100 % ≤ 1.000 ms; Maximum 221 ms) | 1,0 | erfüllt (lokal) |
| 11 | PTb-5-G Durchsatz | **137,5 Anfragen/s** bei 5 parallelen Nutzern, 8.268 Anfragen in 60 s | – | dokumentiert |

\* Maße 1, 2, 6, 7, 8 aus der automatisierten Abnahmeprüfung (`ak_tests.py`, Lauf-ID 075295, Ergebnis je AK mit Begründung in [ak-ergebnis.csv](messung-vorher/ak-ergebnis.csv)); in allen Läufen des Tages identisch. Info AK-02.2: 30 Kalendertage + 1 min über den Sommerzeitbeginn werden angenommen, weil die Dauer absolut (720 h) gemessen wird – Auslegungsfrage, im Bericht nennen.

**Komplexeste Funktionen (CCN > 20):** `frontend/main.tsx:Workspace` 48 · `frontend/claims.tsx:ClaimDetail` 44 · SQL `ef_claims` 37 · `frontend/organization.tsx:Organization` 34 · `src/gateway.py:request` 31 · SQL `ef_admin` 26. (Ruff zählt für `request` nach McCabe ohne Boolesche Operatoren 17; lizard zählt `and`/`or` mit. Maßgeblich für MMo-2-S ist lizard, da einheitlich für alle Sprachen.)

### Ergänzende Kennzahlen

| Kennzahl | Wert |
|---|---|
| Größe | 2.826 Zeilen: Python 770 · TypeScript 1.433 · SQL-Funktionen 623; 13 Module, 24 SQL-Funktionen |
| Tests | Python 21/21 grün · Frontend 5/5 grün · SQL-Suite `tests/db.sql` grün |
| Abdeckung | Python Zeilen 80,4 % / Zweige 62,5 % · Frontend Zeilen 78,3 % (nur von Tests geladene Module) |
| Duplikate (Python + TS) | 0,6 % (2 Blöcke, 16 Zeilen) |
| Abhängigkeiten | 259 Pakete (PyPI + npm), 0 mit bekannter Schwachstelle (OSV, 15.12.2026) |
| Bandit (Python) | 0 Befunde |
| ZAP Baseline (passiv) | 0 hoch · 0 mittel · 3 niedrig · 3 Info. Relevant: *Permissions Policy Header Not Set*, *Insufficient Site Isolation Against Spectre* (fehlende COOP/COEP/CORP-Header). „ZAP is Out of Date“ betrifft das Werkzeug, nicht die App. |
| Lasttest-Gültigkeit | 99,9 % Checks ok, Fehlerquote 0,06 % (5 von 8.268: Genehmigungen mit 404, siehe B-007), 7× 409 bei parallelen Statuswechseln (fachlich korrekt) |

### Beobachtungen für den Schwachstellenkatalog (vorläufig, Gruppe priorisiert)

| Nr. | Beobachtung | Merkmal | Quelle |
|---|---|---|---|
| V-01 | Sehr komplexe UI-Komponenten und SQL-RPCs (6 Funktionen CCN > 20), Fachlogik in wenigen großen Funktionen `ef_claims`/`ef_admin` gebündelt | Wartbarkeit | lizard, `sql_komplexitaet.py` |
| V-02 | Keine Lock-Dateien (`uv.lock`, `package-lock.json`) im Repo → Builds nicht reproduzierbar, Lieferkette nicht fixiert | Wartbarkeit, Sicherheit | Repo-Inhalt |
| V-03 | Parallele Genehmigung desselben Vorgangs liefert teils **404** statt **409** (5× im finalen Lasttest, 9× im Probelauf). Ursache im Code: nach dem ersten Wechsel liefert `may_read` für die Vorgesetzte `false`, die zweite, wartende Transaktion meldet daher „nicht gefunden“: Vorgang verschwindet aus dem Zuständigkeitsbereich, bevor der Konflikt gemeldet wird → uneinheitliches Fehlerverhalten | Funktionale Eignung (NFA-03), Zuverlässigkeit | `k6.log`, `api.log` |
| V-04 | Fehlende Sicherheitsheader Permissions-Policy, Cross-Origin-Opener/Embedder/Resource-Policy | Sicherheit | ZAP |
| V-05 | Codierregel-Verstöße: zu lange Zeilen, `gateway.request` zu komplex | Wartbarkeit | Ruff |
| V-06 | NFA-04 lokal klar erfüllt (max. 364 ms); die Erstellergruppe meldet in der Cloud Kaltstarts bis 1,3 s → Abweichung liegt an der Betriebsumgebung (Cloudflare Python Worker), nicht am Code. Im Bericht einordnen | Leistungseffizienz | Testbericht D-NFA-04 |
| V-07 | Prompt-Protokoll nur zusammengefasst, KI-Werkzeug OpenAI Codex ohne Modellversion | Projekt / Reflexion | `docs/AI_DEVELOPMENT_LOG.md` der Baseline |

## 2. Ist-Architektur

Siehe [ist-architektur.md](ist-architektur.md) (aus dem Code rekonstruiert, Mermaid-Diagramm, Beobachtungen IA-1 – IA-7).

## 3. AK-Prüfung

Alle 33 Akzeptanzkriterien der ExpenseFlow-Spezifikation sind in der Baseline **erfüllt** (33 erfüllt, 0 teilweise, 0 nicht erfüllt, 0 abweichend). Geprüft am 15.12.2026 automatisiert über die REST-API (`messung/adapter/expenseflow/ak_tests.py`), Testfälle in [abnahme-testfaelle.md](abnahme-testfaelle.md), Rohdaten in [ak-ergebnis.csv](messung-vorher/ak-ergebnis.csv).

| AK | Kriterium | Ergebnis | Geprüft |
|---|---|---|---|
| AK-01.1 | Passwort nur als Hash (bcrypt/Argon2) | erfüllt | Hash im bcrypt-Format ($2a$/$2b$), kein Klartext |
| AK-01.2 | 5 Fehlversuche → 15 min Sperre | erfüllt | nach 5 Fehlversuchen gesperrt (auch mit richtigem Passwort), Sperrdauer 15 min (DB: 15 min), nach Ablauf wieder möglich (Zeit in DB vorgestellt), nur aufeinanderfolgende Fehlversuche zählen |
| AK-01.3 | Sitzung endet nach 30 min Inaktivität, Abmeldung jederzeit | erfüllt | Sitzung nach 29 min Inaktivität gültig, nach 31 min beendet, Abmeldung möglich, alte Sitzung nach Abmeldung ungültig |
| AK-02.1 | Felder: Beginn/Ende (Datum+Uhrzeit), Reiseziel, Anlass 3–200 Zeichen, Kostenstelle | erfüllt | Anlass 2 Zeichen abgewiesen (422 + Feldmeldung), Anlass 3 Zeichen akzeptiert, Anlass 200 Zeichen akzeptiert, Anlass 201 Zeichen abgewiesen, Reiseziel fehlt abgewiesen, unbekannte Kostenstelle abgewiesen |
| AK-02.2 | Ende nach Beginn, max. 30 Tage | erfüllt | Ende = Beginn abgewiesen, Ende < Beginn abgewiesen, genau 30 Tage akzeptiert, 30 Tage + 1 min abgewiesen; Info Zeitumstellung: 30 Kalendertage + 1 min über Sommerzeitbeginn -> HTTP 201 (Dauer wird absolut, 720 h, gemessen) |
| AK-02.3 | Keine Überschneidung von Reisen derselben Person | erfüllt | überlappende Reise derselben Person abgewiesen, andere Person im selben Zeitraum erlaubt; Grenzfall angrenzende Reise: HTTP 201 (laut Doku zulässig) |
| AK-02.4 | Genau eine Abrechnung je Reise, Status „Entwurf“ beim Anlegen | erfüllt | neue Reise erzeugt Abrechnung im Status Entwurf, Reise und Abrechnung sind ein Objekt (keine API für zweite Abrechnung) |
| AK-03.1 | Felder: Datum, Kategorie (Fahrtkosten/Übernachtung/Sonstiges), Bruttobetrag €, MwSt 0/7/19 % | erfüllt | Kategorie transport, Kategorie lodging, Kategorie other, MwSt 16 % abgewiesen, unbekannte Kategorie abgewiesen, Betrag 0 abgewiesen, Betrag -100 abgewiesen |
| AK-03.2 | Belegdatum in der Reise; Fahrkarten bis 90 Tage vorher | erfüllt | Übernachtung vor Reisebeginn abgewiesen, Fahrkarte 90 Tage vorher akzeptiert, Fahrkarte 91 Tage vorher abgewiesen, Beleg nach Reiseende abgewiesen |
| AK-03.3 | Datei PDF/JPG/PNG, ≤ 5 MB, Inhaltsprüfung | erfüllt | b.pdf akzeptiert, b.jpg akzeptiert, b.png akzeptiert, 5,1 MB abgewiesen, 4,9 MB akzeptiert, Textdatei mit Endung .pdf abgewiesen, GIF abgewiesen, Beleg ohne Datei abgewiesen |
| AK-03.4 | Centgenau, Netto/MwSt kaufmännisch gerundet | erfüllt | 10.00 € @19 % -> netto 8.40 / MwSt 1.60, 0.05 € @7 % -> netto 0.05 / MwSt 0.00, 1.07 € @7 % -> netto 1.00 / MwSt 0.07, 0.01 € @19 % -> netto 0.01 / MwSt 0.00, Speicherung ganzzahlig in Cent (Typ bigint) |
| AK-04.1 | Pauschale je Kalendertag nach Abwesenheit (> 8 h / An-/Abreisetag / 24 h) | erfüllt | eintägig 8:00 h -> 0 € (ist 0), eintägig 8:01 h -> 14 € (ist 1400), Mo 14:00 – Mi 10:00 -> 14+28+14 = 56 € (ist 5600) |
| AK-04.2 | Tabelle mit Gültigkeitsdatum, Satz am jeweiligen Reisetag | erfüllt | Satzwechsel in der Reise: 14 (alt) + 32 + 16 (neu) = 62 € (ist 6200), Sätze von Buchhaltung mit Gültigkeitsdatum pflegbar |
| AK-04.3 | Kürzung Frühstück 20 %, Mittag/Abend je 40 % der 24-h-Pauschale, nie negativ | erfüllt | voller Tag mit Frühstück 28 − 5,60 = 22,40 € (ist 2240), Anreisetag mit Mittag+Abend: 14 − 22,40 -> 0 € (ist 0), Summe 36,40 € (ist 3640) |
| AK-04.4 | Reise ohne Übernachtung über Mitternacht → Tag mit überwiegender Abwesenheit | erfüllt | 17:00–03:00 ohne Übernachtung (10 h) -> 14 € (ist 1400), dem Tag mit überwiegender Abwesenheit zugerechnet (2026-10-31) |
| AK-05.1 | Einreichen frühestens nach Reiseende, höchstens 6 Monate danach | erfüllt | Einreichen vor Reiseende abgewiesen, Einreichen > 6 Monate nach Reiseende abgewiesen, Einreichen nach Reiseende innerhalb 6 Monaten möglich |
| AK-05.2 | Statusmaschine: Entwurf → Eingereicht → Genehmigt → Freigegeben; Eingereicht/Genehmigt → Zurückgewiesen → Eingereicht; sonst nichts | erfüllt | Entwurf -> Genehmigt verboten, Entwurf -> Freigegeben verboten, Eingereicht -> Zurückgewiesen, Zurückgewiesen -> Genehmigt verboten, Zurückgewiesen -> Eingereicht (erneut), Eingereicht -> Genehmigt, Genehmigt -> Zurückgewiesen, Genehmigt -> Freigegeben, Freigegeben -> Zurückgewiesen verboten, Freigegeben -> Eingereicht verboten |
| AK-05.3 | Nur direkte Vorgesetzte genehmigen; niemand eigene Abrechnung genehmigen/freigeben (auch API) | erfüllt | Genehmigung durch andere Mitarbeitende abgewiesen, Genehmigung durch Buchhaltung abgewiesen, Genehmigung durch Administration/GF (nicht direkt) abgewiesen, Selbstgenehmigung (API) abgewiesen, direkte Vorgesetzte darf genehmigen, Vorgesetzte genehmigt eigene Abrechnung nicht, Buchhaltung gibt eigene Abrechnung nicht frei, Geschäftsführung: keine Selbstgenehmigung, Buchhaltung genehmigt |
| AK-05.4 | Zurückweisung mit Pflichtbegründung; jeder Statuswechsel protokolliert (Zeit, Person, Begründung) | erfüllt | Zurückweisung ohne Begründung abgewiesen, Begründung nur Leerzeichen abgewiesen, Verlauf vollständig (8 Einträge für 8 Wechsel), jeder Eintrag mit Zeitpunkt und Person, Zurückweisungen mit Begründung im Verlauf |
| AK-05.5 | Reise und Belege nur in Entwurf/Zurückgewiesen änderbar | erfüllt | Reise im Status Eingereicht nicht änderbar, Beleg im Status Eingereicht nicht hinzufügbar, Beleg im Status Eingereicht nicht löschbar, Reise im Status Freigegeben nicht änderbar, Entwurf änderbar, Zurückgewiesen änderbar |
| AK-06.1 | BH sieht alle genehmigten Abrechnungen mit Belegdateien | erfüllt | Buchhaltung sieht genehmigte Abrechnung fremder Teams im Postfach, Buchhaltung kann Abrechnung öffnen, Buchhaltung kann Belegdatei öffnen, fremde Mitarbeitende erhält Belegdatei nicht |
| AK-06.2 | Freigabe oder Zurückweisung mit Begründung | erfüllt | Zurückweisung durch Buchhaltung ohne Begründung abgewiesen, Zurückweisung mit Begründung, Freigabe zur Auszahlung |
| AK-06.3 | CSV-Export: Personalnummer, Kostenstelle, Gesamtbetrag, MwSt je Satz; jede Abrechnung genau einmal | erfüllt | Spalten Personalnummer/Kostenstelle/Gesamtbetrag/MwSt je Satz (Personalnummer;Kostenstelle;Gesamtbetrag;MwSt 0 %;MwSt 7 %;MwSt 19 %), freigegebene Abrechnungen von MA1 im 1. Export (2), 2. Export enthält sie nicht erneut (HTTP 409, 0 Zeilen), neue Freigabe bei parallelem Export genau einmal (1) |
| AK-07.1 | E-Mail eindeutig; Initialpasswort muss bei erster Anmeldung geändert werden | erfüllt | doppelte E-Mail (andere Schreibweise) abgewiesen, Initialpasswort-Kennzeichen bei Erstanmeldung, Nutzung vor Wechsel gesperrt, Wechsel möglich und danach Nutzung |
| AK-07.2 | Eindeutige Personalnummer, Kostenstelle, genau eine vorgesetzte Person; ein GF-Konto ohne Vorgesetzte; keine Kreise | erfüllt | doppelte Personalnummer abgewiesen, zweites Konto ohne Vorgesetzte abgewiesen, Kreis VG -> MA1 -> VG abgewiesen, Selbstzuordnung abgewiesen, Konto hat Personalnummer, Kostenstelle, Vorgesetzte |
| AK-07.3 | Gesperrte Konten können sich nicht anmelden; wartende Abrechnungen gehen an deren Vorgesetzte über | erfüllt | Sperren möglich, gesperrtes Konto kann sich nicht anmelden, bestehende Sitzung des gesperrten Kontos beendet, wartende Abrechnung geht an dessen Vorgesetzte (GF genehmigt) |
| AK-07.4 | Immer mind. ein aktives Admin-Konto | erfüllt | einziges Admin-Konto deaktivieren abgewiesen, Rolle des einzigen Admin-Kontos entziehen abgewiesen, danach weiterhin aktives Admin-Konto (1) |
| AK-08.1 | Summe freigegebener Kosten je Kostenstelle und Kategorie, Zeitraum wählbar, Pauschalen eigene Kategorie | erfüllt | Summen je Kostenstelle und Kategorie, Verpflegungspauschale eigene Kategorie, nur freigegebene Belege (10083 = 10083; mit nicht freigegebenen wären es 87783) |
| AK-08.2 | Maßgeblich ist das Freigabedatum | erfüllt | Abrechnung nicht im Zeitraum ihrer Reise, wenn dort nicht freigegeben, Abrechnung im Zeitraum ihres Freigabedatums |
| AK-08.3 | CSV-Export | erfüllt | CSV-Datei als Download, Kopfzeile vorhanden, Kostenstelle des Tests enthalten; Öffnen in Excel (Umlaute, Trennzeichen) manuell bestätigen |
| AK-09.1 | Eigene Daten als JSON abrufen (Art. 15/20) | erfüllt | JSON-Datei abrufbar, eigene Kontodaten enthalten, eigene Abrechnungen enthalten, keine fremden Kontodaten |
| AK-09.2 | Freigegebene Abrechnungen + Belege nach konfigurierbarer Frist automatisch gelöscht; Frist beginnt Ende des Kalenderjahrs der Freigabe | erfüllt | Frist konfigurierbar (1 Jahr gesetzt), Freigabe 2024: nach Ablauf Ende 2025 gelöscht, Freigabe 2025: Frist läuft bis Ende 2026, bleibt, Belegdatei im Speicher gelöscht (Objekte: 0) |
| AK-09.3 | Konto mit aufzubewahrenden Abrechnungen nur sperrbar, nicht löschbar | erfüllt | Löschen mit aufzubewahrender Abrechnung abgewiesen, Sperren stattdessen möglich |

### Nicht-funktionale Anforderungen

| NFA | Anforderung | Ergebnis | Nachweis |
|---|---|---|---|
| NFA-01 | Oberfläche auf Deutsch, Desktop und Tablet | **offen** (Sichtprüfung Fabian) | – |
| NFA-02 | REST-API als OpenAPI dokumentiert | **offen** (Prüfung Fabian) | – |
| NFA-03 | serverseitige Validierung, verständliche Fehlermeldungen | **offen** (Prüfung Fabian) | – |
| NFA-04 | Übersichten und Statuswechsel < 1 s bei 300 Benutzern und 10.000 Abrechnungen | erfüllt (lokal) | 100 % der Antworten ≤ 1.000 ms, Maximum 221 ms (Lauf `vorher`); Cloud siehe B-011 |

## 4. Schwachstellenkatalog

Priorisiert nach Schwere und Aufwand; beschlossen am 17.12.2026 (E-012): zuerst die beiden Sicherheitsbefunde, dann der Fehler B-007, danach die Befunde mit dem größten Hebel für die Wartbarkeit. Aufwand: S = klein, M = mittel, L = groß. Beschreibung und Nachweis je Befund stehen im jeweiligen GitHub-Issue.

| Rang | Befund | Merkmal | Schwere | Aufwand | Issue |
|---|---|---|---|---|---|
| 1 | B-005 Keine Lock-Dateien | Sicherheit | mittel | S | #44 |
| 1 | B-006 Fehlende Sicherheitsheader | Sicherheit | niedrig | S | #45 |
| 2 | B-007 Paralleler Statuswechsel: 404 statt 409 | Funktionale Eignung | mittel | S | #46 |
| 3 | B-001 SQL-Dispatcher `ef_claims`/`ef_admin` zu komplex | Wartbarkeit | mittel | L | #40 |
| 4 | B-002 Sehr komplexe React-Komponenten | Wartbarkeit | mittel | M | #41 |
| 4 | B-008 Fachlogik nur in der DB, untypisierte Schnittstelle | Wartbarkeit | mittel | L | #47 |
| 5 | B-003 `gateway.request` und `api.ts:api` zu komplex | Wartbarkeit | niedrig | S | #42 |
| 5 | B-004 Verstöße gegen Codierregeln (Ruff) | Wartbarkeit | niedrig | S | #43 |
| 6 | B-010 Lücken in der Testabdeckung | Wartbarkeit (Testbarkeit) | mittel | M | #49 |
| 7 | B-009 Doppelte Regeln in Python und SQL | Wartbarkeit | niedrig | M | #48 |
| 8 | B-011 NFA-04 in der Cloud bei Kaltstarts verletzt | Leistungseffizienz | niedrig | M | #50 |
