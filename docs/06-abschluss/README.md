# Abschlussbewertung ExpenseFlow-Reengineering

> Entwurf 17.12.2026, KI-unterstützt (Claude). Textverantwortung: Robin. Zahlen in Abschnitt 3 werden aus der Nachher-Messung erzeugt (`messung/tools/abschluss.py`), bis dahin stehen die Werte der Zwischenmessungen. Quellen im Original prüfen.

## 1. Ausgangslage

Die Gruppe hat nach dem Baseline-Tausch die KI-generierte Anwendung **ExpenseFlow** (Reisekostenabrechnung, erstellt mit OpenAI Codex) bewertet. Der Bewertungsrahmen (ISO/IEC 25010/25023, vier Merkmale, elf Maße) ergab: **funktional korrekt und sicher, aber schwer zu ändern.** Alle 33 Akzeptanzkriterien waren erfüllt, Sicherheitswerkzeuge meldeten keine hohen Risiken. Die Fachlogik lag jedoch fast vollständig in wenigen sehr großen Funktionen (SQL-Dispatcher `ef_claims` CCN 37, React-Komponente `Workspace` CCN 48). Der Schwachstellenkatalog umfasst elf Befunde (#40–#50), priorisiert nach Schwere und Aufwand (E-012).

## 2. Umgesetzte Maßnahmen

Strategie (E-014): **Refactoring ohne Neuentwicklung.** Die Fachlogik bleibt in der Datenbank und wird zerlegt; Python und Oberfläche werden in kleinere, typisierte und testbare Bausteine aufgeteilt. Jede Maßnahme ist über einen Pull Request oder Commit auf einen Befund zurückführbar und wurde erst nach grüner Messung (33 AK) übernommen.

| Befund | Maßnahme | Nachweis | Pattern |
|---|---|---|---|
| #44 B-005 Lock-Dateien | Lock-Dateien eingecheckt, CI installiert nur gesperrte Versionen | Commit `0f01ea1` | – |
| #45 B-006 Sicherheitsheader | Permissions-Policy, COOP, CORP, COEP | Commit `2be6c03` | – |
| #42 B-003 Gateway / API-Client | Fehlerübersetzung als Kette, `api.ts` zerlegt | Commit `035870a`, PR #55 | Chain of Responsibility |
| #43 B-004 Codierregeln | Ruff-Verstöße behoben, Ruff in der CI | Commit `035870a`, PR #56 | – |
| #40 B-001 SQL-Dispatcher | `ef_claims`, `ef_admin` → je Operation eine Funktion | PR #52, #53 | Command |
| #46 B-007 404 statt 409 | zuständige Person erhält 409 bei paralleler Bearbeitung | PR #52, Paralleltest | – |
| #47 B-008 untypisierte Schnittstelle | Repositories + Commands in Python | PR #54 | Repository, Command |
| #41 B-002 React-Komponenten | Container/Presentational + Custom Hooks | PR #55 | Container/Hooks |
| #48 B-009 doppelte Regeln | Grenzwerte an einer Stelle, Gleichlauf-Test gegen SQL | PR #56 | – |
| #49 B-010 Testabdeckung | Unit-, Routen-, Browser- und Paralleltests | PR #54–#56 | – |
| #50 B-011 Cloud-Kaltstarts | Einordnung als Betriebsthema, keine Codeänderung | Abschnitt 5 | – |

**Design Patterns (Pflicht: mindestens drei, begründet)**

- **Chain of Responsibility** (Gamma et al. 1994): Die Übersetzung von Datenbank- und Storage-Fehlern in HTTP-Status war eine Methode mit CCN 31. Jetzt prüft eine Kette von Übersetzern nacheinander, ob sie zuständig sind. Neue Fehlerarten erfordern ein neues Glied, keine Änderung bestehender.
- **Command** (Gamma et al. 1994): Statt einer Funktion, die über einen Text-Schalter zehn Aktionen ausführt, gibt es je Operation eine eigene SQL-Funktion; in Python kapseln Command-Objekte (`execute()`) Anwendungsfälle mit eigener Ablauflogik (z. B. Beleg prüfen → Ablage reservieren → hochladen → speichern).
- **Repository** (Fowler 2002): Eine typisierte Methode je Datenbankoperation ersetzt Aufrufe über Textnamen und beliebige Dictionaries. Commands hängen nur vom Repository ab und sind ohne Datenbank testbar.
- Zusätzlich **Container/Presentational mit Custom Hooks** in React: Laden und Zustand in Hooks, Darstellung in kleinen Komponenten.

## 3. Vorher-Nachher-Vergleich

Gleicher Messaufbau und gleicher Rechner wie die Vorher-Messung. Leistung als Median aus drei Läufen (E-015). Rohdaten: `docs/04-bewertungsbericht/messung-vorher/`, `docs/05-reengineering/messungen/`.

<!-- TABELLE-NACHHER: wird mit messung/tools/abschluss.py aus vorher + nachher-1..3 erzeugt -->
*Wird nach der Nachher-Messung eingefügt.* Stand der Zwischenmessungen: alle Sicherheits- und Funktionsmaße unverändert 1,0; MRe-2-S 0,769 → 1,0; SQL-Funktionen mit CCN ≤ 10 79,2 % → 94,4 %; TypeScript-Funktionen mit CCN > 10 9 → 0; Kopplung 0,923 → 1,0; Lasttest-Fehlerquote 0,06 % → 0 %.

**Gültigkeit.** Die Baseline wurde zweimal gemessen (15.12. und 17.12., gleicher Code): Der Durchsatz unterschied sich um 41 %. Leistungsänderungen werden deshalb nicht einzelnen Maßnahmen zugeschrieben; maßgeblich für NFA-04 ist, dass jede Antwort unter einer Sekunde bleibt. Das Messwerkzeug für SQL-Komplexität wurde um gelöschte Funktionen erweitert (E-016); auf der Baseline ist das Ergebnis byte-gleich. Ein Lauf am 17.12. hat versehentlich die Baseline gemessen (am Commit in `meta.txt` erkannt) und wird als Wiederholungsmessung verwendet.

## 4. Zielarchitektur erreicht?

Die im Konzept beschlossene Zielarchitektur (E-014) ist umgesetzt: Dispatcher `ef_claims`/`ef_admin` entfallen, Python greift über Repositories zu, die Oberfläche ist in Hooks und Darstellungsbausteine zerlegt. **Bewusste Abweichung:** `ef_identity` (Anmeldung, CCN 16), `ef_reports` und `ef_retention` bleiben Dispatcher. Sie liegen unter dem Grenzwert 20, und die Anmeldelogik ist sicherheitskritisch; das Änderungsrisiko überwiegt den Nutzen.

## 5. B-011: Leistung in der Cloud

Lokal erfüllt ExpenseFlow NFA-04 vorher und nachher deutlich. Die Erstellergruppe berichtet Kaltstarts des Cloudflare Python Workers bis 1,3 s. Diese entstehen in der Betriebsumgebung (Start der Python-Laufzeit), nicht im Anwendungscode. Da Bewertung und Reengineering lokal stattfinden (E-008), haben wir hierzu nichts geändert. Maßnahmen im Betrieb wären Warmhalten des Workers oder eine Laufzeitumgebung ohne Kaltstart.

## 6. Reflexion: KI-generierter Code

**Typische Schwächen**

- **Große Funktionen statt Struktur:** Die KI hat Logik dort ergänzt, wo sie gerade gebraucht wurde. Ergebnis sind Funktionen mit sehr vielen Zweigen (`ef_claims` 37, `Workspace` 48, `ClaimDetail` 44), die funktionieren, aber jede Änderung riskant machen.
- **Schwache Schnittstellen:** Aufrufe über Textnamen und untypisierte Daten (`rpc(area, action, **jsonb)`), Fehler fallen erst zur Laufzeit auf.
- **Doppelte Regeln** in Python und SQL ohne Abgleich.
- **Grenzfälle bei Nebenläufigkeit:** Parallele Genehmigungen lieferten einen falschen Statuscode.
- **Projekthygiene:** fehlende Lock-Dateien und einzelne Sicherheitsheader.
- **Tests eher als End-to-End-Skripte**, wenige Unit-Tests (Zweigabdeckung Python 62,5 %).
- **Nachvollziehbarkeit des KI-Einsatzes:** Das Prompt-Protokoll lag nur zusammengefasst vor.

**Stärken (ausdrücklich)**

- Fachlich vollständig und korrekt: 33/33 AK, alle Rechenfälle richtig.
- Solide Sicherheit: bcrypt, HttpOnly-Sitzung, Origin-Prüfung, Rechte serverseitig, keine bekannten Schwachstellen.
- Parallelsicherheit in der Datenbank (Zeilensperren, Exclusion-Constraint gegen überlappende Reisen).
- Sorgfältige Behandlung von Zeitzone und Sommerzeit.
- Antwortzeiten weit unter der Vorgabe.

**Fazit:** KI liefert schnell funktional korrekten, aber monolithischen Code. Die Qualitätslücke liegt in der Wartbarkeit, nicht in der Funktion. Genau dort setzt Reengineering an – und genau dort braucht es menschliche Architekturentscheidungen.

## 7. Reflexion: eigene KI-Nutzung (Claude)

- **Nutzen:** Aufbau eines wiederholbaren Messaufbaus inklusive automatisierter Abnahmeprüfung; Refactoring großer Codemengen mit gleichzeitig geschriebenen Tests und Nachweisen.
- **Grenzen:** Entscheidungen über Bewertungsrahmen, Priorisierung und Zielarchitektur traf die Gruppe (E-009 bis E-016). Messungen liefen auf dem Rechner eines Teammitglieds; die KI konnte sie nur auswerten. Fehler wurden durch die Messung sichtbar (Lauf auf falschem Stand, Messwerkzeug zählte gelöschte Funktionen) – ohne Messung wären sie unbemerkt geblieben.
- **Prozess:** Die Umsetzung begann vor dem formalen Teambeschluss und wurde am selben Tag bestätigt (E-017). Wir würden die Beschlüsse künftig vor dem ersten Umbau einholen.
- **Regeln eingehalten:** Jede KI-Nutzung protokolliert (`docs/ki-nutzung.md`), Commits gekennzeichnet; jede Person kann den Code ihres Bereichs erklären (`docs/05-reengineering/erklaerungen/`).

## 8. Projekt-Review und Lessons Learned

- **Messbarkeit zuerst:** Der automatisierte Messaufbau aus Phase 2 war die wichtigste Investition. Ohne ihn wäre „Verhalten unverändert“ nicht belegbar gewesen.
- **Charakterisierungstests vor dem Umbau** (Feathers 2004): neue Tests zuerst gegen die Baseline grün, dann umbauen.
- **Kleine Pull Requests je Befund** machen den Umbau prüfbar und rückverfolgbar.
- **Leistungswerte schwanken:** mehrere Läufe einplanen.
- **Teamorganisation:** Nach dem Ausscheiden eines Mitglieds (E-013) wurden Aufgaben umverteilt; Zuständigkeiten siehe Präsentation.

## 9. Offene Punkte

- Teambestätigung E-008 bis E-011, E-015, E-016.
- Maß-IDs und Seitenangaben am Normtext ISO/IEC 25023 prüfen.
- Antwort der Erstellergruppe auf F-1 bis F-5 (Prompt-Protokoll).

## Literatur

- Fowler, M. (2018): *Refactoring*, 2. Aufl., Addison-Wesley.
- Fowler, M. (2002): *Patterns of Enterprise Application Architecture*, Addison-Wesley.
- Gamma, E.; Helm, R.; Johnson, R.; Vlissides, J. (1994): *Design Patterns*, Addison-Wesley.
- Feathers, M. (2004): *Working Effectively with Legacy Code*, Prentice Hall.
- ISO/IEC 25010 (Ausgabe 2011 oder 2023, Antwort Dozent offen) und ISO/IEC 25023:2016 – im Original prüfen.
