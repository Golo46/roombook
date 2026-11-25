# Projektplan RoomBook

## 1. Projektmanagementmethode

**Scrum (angepasst)** – Begründung:
- Die Aufgabe ist bereits in Phasen mit festen Ergebnissen gegliedert → jede Phase = ein Sprint mit Sprint Goal.
- Der Schwachstellenkatalog aus der Bewertung wird laut Aufgabenstellung zum Product Backlog für das Reengineering → Backlog-getriebenes Vorgehen passt direkt.
- Dozententermine dienen als Sprint Reviews.

Anpassungen für ein Studienprojekt:
- Kein Daily, stattdessen **2× pro Woche 15-min-Sync** (z. B. Mo + Do, online).
- Sprint Planning und Retro je Sprint (je 30–45 min), Protokoll in `meetings/`.
- Werkzeug: **GitHub Issues + GitHub Project (Board)**, Milestones = Sprints.

### Rollen

| Rolle | Aufgabe |
|---|---|
| Product Owner | pflegt Backlog, priorisiert, Ansprechpartner Dozent, prüft Akzeptanzkriterien |
| Scrum Master | moderiert Meetings, Protokolle, Termine, PM-Doku |
| Development Team | Umsetzung; jede Person hat einen festen Verantwortungsbereich (muss in der Abschlusspräsentation erklärt werden) |

Vorschlag Verantwortungsbereiche: (1) Auth & Benutzerverwaltung (US-01, US-07, US-09) · (2) Räume & Suche (US-02, US-03) · (3) Buchung & Belegung (US-04–06) · (4) Auswertung, Messaufbau, CI/Tooling (US-08, NFA).

## 2. Sprints

### Sprint 0 – Setup (24.11. – 29.11.2026)
**Ziel:** Team arbeitsfähig, Entscheidungen für Phase 1 getroffen.
- [ ] Gruppeneinteilung in Moodle eintragen (**bis 26.11.**)
- [ ] Rollen & Verantwortungsbereiche festlegen
- [ ] Kommunikationsplattform (z. B. Discord/Teams/WhatsApp) + feste Sync-Termine
- [ ] GitHub-Repo, Board, Labels, Milestones; Dozent einladen
- [ ] **KI-Werkzeug wählen und mit Dozent abstimmen** (Vorschlag: Claude Code) – Konto muss Hochschulvorgaben entsprechen
- [ ] **Tech-Stack festlegen** (Pflicht vor Phase 1) – Vorschlag siehe Abschnitt 4
- [ ] Prompt-Protokoll-Verfahren festlegen (Export des Verlaufs + Tabelle)
- [ ] Recherche-Start: ISO/IEC 25010 und 25023 (Zugang über Hochschulbibliothek / Normenportal prüfen)
- [ ] Fragenliste für Termin 30.11. vorbereiten

### Sprint 1 – KI-Generierung (30.11. – 14.12.2026)
**Ziel:** Lauffähige Baseline, ausschließlich KI-generiert, vollständig protokolliert.
- [ ] Spezifikation (`docs/01-spezifikation`) als einzige Eingabe an das KI-Werkzeug
- [ ] Generierung in `app/`, Fehlerbehebung **nur per Prompt**
- [ ] Jeder Prompt + wesentliche Antwort ins Prompt-Protokoll
- [ ] Lauffähigkeit prüfen (Start per Docker Compose), Seed-/Testdaten nur synthetisch
- [ ] Baseline taggen: `v0-baseline`
- [ ] PDF-Abgabe: KI-Anwendung (Baseline), Prompt-Protokoll
- [ ] Parallel: Bewertungsrahmen vorbereiten (Normen, Werkzeugrecherche) – darf schon laufen
- **15.12.: Vorstellung + Übergabe an die andere Gruppe**

### Sprint 2 – Bewertung (15.12.2026 – 10.01.2027)
**Ziel:** Bewertungsrahmen fertig, fremde Baseline vollständig vermessen.
- [ ] Fremde Baseline importieren → Branch `baseline`, Tag `v0-baseline-extern`
- [ ] Bewertungsrahmen: Normen darstellen (Merkmal → Teilmerkmal → Qualitätsmaß), Auswahl begründen
- [ ] ≥ 4 Merkmale: **funktionale Eignung, Wartbarkeit, Sicherheit** + 1 eigenes (Vorschlag: **Leistungseffizienz** – direkt über NFA-04 messbar)
- [ ] ≥ 2 Maße je Merkmal aus ISO 25023, operationalisiert; ≥ 50 % werkzeuggestützt
- [ ] Werkzeugvergleich (siehe Abschnitt 5) und **reproduzierbarer Messaufbau** (Skript im Repo)
- [ ] Metriken erheben, Ist-Architektur rekonstruieren (Diagramm)
- [ ] Jedes Akzeptanzkriterium prüfen: erfüllt / teilweise / nicht erfüllt / abweichend
- [ ] Schwachstellenkatalog (Issues `befund`, priorisiert nach Schwere × Aufwand)
- Achtung Weihnachtspause: Aufgaben vor dem 20.12. verteilen
- **13.01.: Vorstellung Bewertungsergebnisse**

### Sprint 3 – Reengineering (11.01. – 25.01.2027)
**Ziel:** Priorisierte Befunde behoben, Messung wiederholt.
- [ ] Zielarchitektur entwerfen + Abweichungen zur Ist-Architektur begründen (vor Umsetzung!)
- [ ] ≥ 3 Design Patterns begründet einsetzen
- [ ] **Alle Sicherheitsmängel beheben**
- [ ] Automatisierte Tests (Unit, Integration, AK-Tests)
- [ ] Jede Maßnahme = PR mit Verweis auf Befund-Issue
- [ ] Nachmessung mit identischem Messaufbau, Vorher-Nachher-Gegenüberstellung
- [ ] Reflexion: typische Schwächen/Stärken des KI-Codes
- [ ] Technische Doku + Benutzerdoku, PM-Doku, Folien, Live-Demo proben

## 3. Lieferobjekte (PDF) → Ablage

| Lieferobjekt | Ordner | Sprint |
|---|---|---|
| KI-Anwendung (Baseline) | `app/` + Tag | 1 |
| Prompt-Protokoll | `docs/02-prompt-protokoll` | 1 |
| Bewertungsrahmen | `docs/03-bewertungsrahmen` | 1–2 |
| Bewertungsbericht Baseline | `docs/04-bewertungsbericht` | 2 |
| Reengineeringkonzept + Zielarchitektur | `docs/05-reengineering` | 3 |
| Reengineerte Anwendung inkl. Testing | `app/` + Tag `v1` | 3 |
| Abschlussbewertung Vorher/Nachher + Reflexion | `docs/06-abschluss` | 3 |
| Projektmanagement-Dokumentation | `docs/00-projektmanagement` | laufend |
| Technische + Benutzerdokumentation | `docs/07-dokumentation` | 3 |
| Präsentationsfolien + Live-Demo | `docs/06-abschluss` | Ende |

Bewertung: Doku 10 % · **PM 20 %** · **Reengineering 50 %** · Präsentation 15 % · Gesamteindruck 5 %.

## 4. Tech-Stack (Entscheidung bis 29.11.)

Vorschlag – final im Team entscheiden und begründen:

| Bereich | Vorschlag | Begründung |
|---|---|---|
| Backend | Python 3.12 + FastAPI | OpenAPI (NFA-02) automatisch, schnell generierbar, gute Analysewerkzeuge |
| Alternative | Java 21 + Spring Boot | Design Patterns / Literatur (Musch, Larman) sehr Java-nah, SonarQube-Regeln umfangreich |
| DB | PostgreSQL 16 | Vorgabe; Exclusion Constraint (`tstzrange`) für überschneidungsfreie Buchungen auch bei Parallelität (US-04) |
| Frontend | serverseitig (Jinja/Thymeleaf) oder React-SPA | SSR = weniger Angriffsfläche und schneller generiert |
| Betrieb | Docker Compose | identischer Messaufbau vorher/nachher |

Hinweis: Den Stack in der Spezifikation **nicht** verändern – er wird der KI als Rahmenbedingung im ersten Prompt mitgegeben und protokolliert.

## 5. Kandidaten Messwerkzeuge (Recherche Sprint 0/1)

| Merkmal | Mögliche Maße (ISO 25023) | Werkzeuge |
|---|---|---|
| Funktionale Eignung | funktionale Vollständigkeit, funktionale Korrektheit | AK-Checkliste, automatisierte AK-Tests (pytest/JUnit, Playwright) |
| Wartbarkeit | Modularität, Wiederverwendbarkeit, Analysierbarkeit, Testbarkeit | SonarQube, radon/lizard (Komplexität), Coverage (coverage.py/JaCoCo) |
| Sicherheit | Vertraulichkeit, Integrität, Authentizität | OWASP ZAP, Semgrep/Bandit/SpotBugs, Dependency-Check/Trivy |
| Leistungseffizienz (Vorschlag) | Antwortzeit, Durchsatz | k6/Locust/JMeter mit 50 Räumen / 10.000 Buchungen (NFA-04) |

## 6. Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| Manuelle Code-Änderung in Phase 1 (Regelverstoß) | Branch-Schutz, Commits in Phase 1 nur durch KI-Sitzungen, Protokoll |
| Fremde Baseline läuft nicht | früh (15.12.) Start testen, Rückfragen direkt an andere Gruppe |
| ISO-Normen nicht frei verfügbar | Zugang über Bibliothek klären (Sprint 0) |
| Messaufbau nicht reproduzierbar | Messung als Skript + fixe Versionen + gleiche Testdaten |
| Weihnachtspause | Aufgaben vor 20.12. fix verteilen, Zwischenstand 06.01. |
| Reengineering wird Neuentwicklung | jede Änderung nur mit Befund-Issue |

## 7. Definition of Done

- Code im PR, Review durch mind. 1 andere Person
- PR verweist auf Issue (Befund oder User Story)
- Tests grün (ab Phase 3), Messskript läuft
- Doku im zugehörigen Ordner aktualisiert
- KI-Nutzung im PR offengelegt (ab Phase 2)
