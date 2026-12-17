# Abgleich mit Aufgabenstellung und Rahmenbedingungen

> Stand 17.12.2026, KI-unterstützt (Claude). Grundlage: „Thema: Reengineering KI-generierter Software“ (V10, im Folgenden **Thema**) und „Aufgabenbeschreibung Programmierprojekt 5. Semester“ (im Folgenden **Rahmen**). Prüfen und laufend fortschreiben: Robin (PM), Fabian (QA).
> Legende: ✅ erfüllt · 🟡 in Arbeit / Entwurf · ⚠ offen, Handlung nötig

## Hinweis zur Phasenzählung

Das **Thema** zählt vier Phasen (1 Generierung, 2 Bewertungsrahmen, 3 Bewertung, 4 Reengineering). Der **Rahmen** zählt drei Phasen mit Terminen (1 Erstellung bis 14.12., 2 „Bewertung & Konzept Reengineering“ 15.12.–10.01., 3 „Umsetzung Reengineering“ 11.01.–25.01.). Unsere Doku folgt dem **Rahmen**. In Bericht und Präsentation einmal erklären, damit der Dozent die Zuordnung sieht. (Im Rahmen steht „10.01.26“ / „11.01.26“ / „13.1.26“, gemeint ist offensichtlich Januar 2027.)

## Termine (Rahmen)

| Termin | Inhalt | Status |
|---|---|---|
| bis 10.01. | Phase 2: Bewertung & Konzept Reengineering | 🟡 Bewertung inhaltlich fertig (PR #51), Konzept-Entwurf, Beschlüsse offen |
| 13.01. | Treffen: Vorstellung Bewertungsergebnisse, **Besprechung Umsetzung Reengineering** | ⚠ Folien vorhanden; Umsetzungsstand (PR #52–#54) und E-017 dort offen ansprechen |
| 11.01.–25.01. | Phase 3: Umsetzung Reengineering | 🟡 vorgezogen begonnen (E-017) |
| tbd | Abschlusspräsentation mit Live-Demo | ⚠ Termin abwarten, Demo-Umgebung festlegen (lokal, E-008) |

## Bewertungsrahmen (Thema, Phase 2)

| Anforderung | Status | Nachweis / offen |
|---|---|---|
| ISO/IEC 25010 (Qualitätsmodell) + 25023 (Messmodell), Zusammenhang Merkmal → Teilmerkmal → Maß darstellen | ✅ | `03-bewertungsrahmen/README.md` Abschnitt 1 |
| mind. 4 Merkmale: funktionale Eignung, Wartbarkeit, Sicherheit + 1 eigenes **begründet** | 🟡 | Leistungseffizienz begründet; E-009 beschlossen (Luca), Bestätigung Team ausstehend |
| je Merkmal mind. 2 Maße aus 25023, operationalisiert | ✅ | 11 Maße (2/3/3/3) · ⚠ Maß-IDs und Seitenangaben am Normtext prüfen (Robin) |
| mind. die Hälfte werkzeuggestützt, Werkzeuge recherchiert und verglichen | ✅ | alle 11 automatisiert; Werkzeugvergleich Abschnitt 4 |
| funktionale Eignung = Erfüllungsgrad der AK | ✅ | FCp-1-G, 33 AK |
| Messaufbau identisch wiederholbar | 🟡 | `messung/`; Werkzeugänderung E-016 (auf Baseline ohne Wirkung) dokumentieren; Leistung mehrfach messen (E-015) |
| Bewertungsrahmen ist **Entscheidung der Gruppe** (Thema Abschnitt 5) | 🟡 | E-009–E-011 beschlossen (Luca), Bestätigung Team ausstehend |

## Bewertung der Baseline (Thema, Phase 3)

| Anforderung | Status | Nachweis / offen |
|---|---|---|
| alle Metriken erhoben | ✅ | Lauf `vorher` |
| tatsächliche Architektur rekonstruiert, als Diagramm | ✅ | `04-bewertungsbericht/ist-architektur.md` |
| jedes AK: erfüllt / teilweise / nicht erfüllt / abweichend | ✅ | `ak-ergebnis.csv` (E/T/N/A) · ⚠ Abnahme der Testfälle durch PO (Fabian) |
| Schwachstellenkatalog, **priorisiert nach Schwere und Aufwand** | ✅ | Issues #40–#50, Priorisierung beschlossen E-012 (17.12.) |
| Ergebnis: Bewertungsbericht | 🟡 | Text-Überarbeitung Robin, als PDF abgeben |

## Reengineering (Thema, Phase 4)

| Anforderung | Status | Nachweis / offen |
|---|---|---|
| Zielarchitektur **vor** Umsetzung, Abweichungen zur Ist-Architektur begründet | ✅ | `05-reengineering/README.md`, beschlossen E-014 (17.12.) |
| priorisierte Maßnahmen umgesetzt | 🟡 | #42–#45 auf `reengineering`; #40, #46, #47 als PR #52–#54; offen #41, #48, #49, #50 |
| mind. 3 Design Patterns **begründet** | 🟡 | Chain of Responsibility (umgesetzt), Command (PR #52–#54) + Repository (PR #54); Begründung im Konzept Abschnitt 3 |
| **alle** Sicherheitsmängel behoben | ✅ | #44 Lock-Dateien, #45 Header (Zwischenmessung `zwischen-1`); Bandit 0, OSV 0, ZAP nur Werkzeughinweis |
| Nachmessung mit identischem Messaufbau, Vorher/Nachher gegenübergestellt | ⚠ | nach dem letzten Merge, Lauf `nachher` (3×, E-015) |
| Reflexion: typische Schwächen **und Nicht-Schwächen** des KI-Codes | ⚠ | `06-abschluss/README.md` Punkt 3 |
| **keine Neuentwicklung** von Grund auf | ✅ | Fachlogik bleibt in der DB, Zerlegung per neuer Migration, REST-API/OpenAPI unverändert |
| jede Maßnahme über Commits/PRs auf einen Befund rückführbar | ✅ | Commit-Texte und PRs nennen das Issue; erste drei Fixes als Commits direkt auf `reengineering` |
| Ergebnis: Prototyp v1 + Bericht mit Vorher-Nachher + Reflexion | ⚠ | |

## Regeln zur KI-Nutzung (Thema Abschnitt 5)

| Regel | Status | offen |
|---|---|---|
| KI offenlegen | ✅ | `ki-nutzung.md`, Commit-Zeile „KI-unterstützt: Claude“ |
| Quellen aus KI-Recherche selbst prüfen, Original zitieren | ⚠ | ISO-Normtext, Literatur (Fowler, Larman, Musch …) im Bericht mit Originalfundstelle |
| Bewertungsrahmen, Priorisierung, Zielarchitektur entscheidet und begründet die **Gruppe** | 🟡 | E-012, E-014 beschlossen (PO bestätigt); E-009–E-011 Bestätigung Team ausstehend |
| **jedes Teammitglied erklärt den Code seines Bereichs** in der Abschlusspräsentation | ⚠ | Luca: PR #52–#54 durchgehen (SQL-Zerlegung, B-007-Ursache, Repository/Command); Lucas: #41; Fabian: #48/#49 |
| keine personenbezogenen Echtdaten / Zugangsdaten in KI-Werkzeuge | ✅ | nur synthetische Testdaten |
| Prompt-Protokoll der anderen Gruppe | ⚠ | F-1 bis F-5 an die andere Gruppe (Rahmen verlangt Prompt-Protokoll als Lieferobjekt) |

## Lieferobjekte (Rahmen III, als PDF)

| Lieferobjekt | Status |
|---|---|
| KI-Anwendung (Baseline) + Prompt-Protokoll | ✅ Phase 1 (`abgabe/phase1/`) |
| Bewertungsrahmen | 🟡 Text final + PDF |
| Bewertungsbericht für die Baseline | 🟡 Text final + PDF |
| Reengineeringkonzept mit Zielarchitektur | 🟡 nach Beschluss E-014 als PDF |
| Reengineerte Anwendung inkl. Testing | 🟡 Branch `reengineering`; Teststrategie Konzept Abschnitt 5 |
| Abschlussbewertung mit Vorher-Nachher-Vergleich und Reflexion | ⚠ |
| Projektmanagement-Dokumentation (inkl. Review des Gesamtprojekts) | ⚠ Projektplan, Entscheidungslog, Meetings zusammenführen; Lessons Learned |
| Technische Dokumentation und Benutzerdokumentation | ⚠ `07-dokumentation/` ist nur Gliederung (Fabian, E-013) |
| Präsentationsfolien und Live-Demo | ⚠ Gesamtkonzept, Architektur, Live-Demo, Projektorganisation, **Zuständigkeiten je Person**, Lessons Learned |

## Organisatorisches (Rahmen)

| Punkt | Status |
|---|---|
| PM-Methode gewählt und angewendet | ✅ Scrum angepasst (E-005); Sprint-Artefakte aktuell halten (20 % der Note) |
| Kontakt Dozent per E-Mail an die **Dienstadresse** (nicht Moodle-Mail) | ⚠ Ramonas Ausscheiden mitteilen (Robin) |
| Dozent hat Zugriff auf das Git-Repository (Thema 4.5) | ⚠ prüfen: `Golo46/roombook` ist privat, Dozent als Mitarbeiter eingeladen? |

## Gewichtung (Rahmen IV) als Priorisierungshilfe

Reengineering-Planung und -Umsetzung 50 % · Projektmanagement 20 % · Präsentation inkl. Live-Demo 15 % · Dokumentation 10 % · Gesamteindruck 5 %.
