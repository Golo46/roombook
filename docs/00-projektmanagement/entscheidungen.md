# Entscheidungslog

Jede projektrelevante Entscheidung mit Datum, Begründung und Status. (Bewertungsrahmen, Priorisierung und Zielarchitektur sind laut Aufgabenstellung Entscheidungen der Gruppe → hier dokumentieren.)

| Nr. | Datum | Entscheidung | Status |
|---|---|---|---|
| E-001 | 25.11.2026 | Gruppe: Robin Burkert, Ramona Sommerfeld, Luca Bader, Lucas Ringer, Fabian Groß | beschlossen |
| E-002 | 25.11.2026 | Rollen: Robin Teamsprecher + Doku, Ramona Doku, Luca + Lucas Development, Fabian Finisher (QA) | beschlossen |
| E-003 | 25.11.2026 | Tech-Stack Java 21 / Spring Boot 3 / PostgreSQL | beschlossen |
| E-004 | 25.11.2026 | KI-Werkzeug Phase 1: Claude Code | beschlossen im Team, **Abstimmung Dozent offen** |
| E-005 | 25.11.2026 | PM-Methode: Scrum (angepasst), Sprint = Phase | beschlossen |
| E-006 | 25.11.2026 | Product Owner: Fabian Groß | beschlossen |
| E-007 | 25.11.2026 | Tauschpartner: die andere Gruppe (ExpenseFlow). Ab 15.12. bewerten und reengineeren wir **ExpenseFlow**. Unser Projekt-Repo wird nicht weitergegeben, nur `app/` + Prompt-Protokoll. Vorarbeiten speziell für ExpenseFlow erst nach Erhalt der Baseline. | beschlossen |
| E-008 | 15.12.2026 | Messung und Reengineering **lokal** (Supabase CLI + Uvicorn), nicht in der Cloud der anderen Gruppe; kein Transfer von Supabase/Cloudflare | **beschlossen** 17.12.2026 (Luca, Vorschlag unverändert übernommen), **Bestätigung Team ausstehend** |
| E-009 | 15.12.2026 | Viertes Qualitätsmerkmal: **Leistungseffizienz** (Begründung im Bewertungsrahmen, Abschnitt 2) | **beschlossen** 17.12.2026 (Luca, Vorschlag unverändert übernommen), **Bestätigung Team ausstehend** |
| E-010 | 15.12.2026 | Zielwerte der 11 Maße wie im Bewertungsrahmen, Abschnitt 3 | **beschlossen** 17.12.2026 (Luca, Vorschlag unverändert übernommen), **Bestätigung Team ausstehend** |
| E-011 | 15.12.2026 | Akzeptanzkriterien werden **automatisiert** über die API geprüft (`messung/adapter/expenseflow/ak_tests.py`), damit Vorher/Nachher identisch sind; Testfälle bleiben in `abnahme-testfaelle.md` | **beschlossen** 17.12.2026 (Luca, Vorschlag unverändert übernommen), **Bestätigung Team ausstehend** |
| E-012 | 15.12.2026 | Schwachstellenkatalog B-001 – B-011 als Issues #40 – #50 (Label `befund`, Milestone Sprint 3). Priorisierung nach Schwere × Aufwand: 1. #44, #45 (Sicherheit) · 2. #46 · 3. #40 · 4. #47, #41 · 5. #42, #43 · 6. #49 · 7. #48 · 8. #50 nur im Bericht einordnen, keine Codeänderung | **beschlossen** 17.12.2026, Vorschlag Luca, bestätigt von Fabian (PO) per Nachricht, unverändert |
| E-013 | 15.12.2026 | Ramona Sommerfeld scheidet aus der Gruppe aus. Ihre Aufgaben: Bewertungsrahmen/-bericht (Text) → Robin, technische Doku + Benutzerdoku → Fabian | beschlossen (Luca, 15.12.) – Dozent informieren (Robin) |
| E-014 | 15.12.2026 | Reengineering-Strategie: Fachlogik bleibt in der DB, wird in Einzeloperationen zerlegt und typisiert angesprochen (Command, Repository, Chain of Responsibility, Container/Hooks); Arbeitsbranch `reengineering` auf `baseline`, je Befund ein PR, Merge erst nach grüner Messung (33 AK) | **beschlossen** 17.12.2026, Vorschlag Luca, bestätigt von Fabian (PO) per Nachricht, unverändert |
| E-015 | 17.12.2026 | Leistungsmaße (PTb-1/2/5) je Stand aus **mindestens drei Läufen** angeben (Median + Spannweite). Grund: Die Baseline schwankt allein durch den Rechnerzustand um rund 40 % im Durchsatz (`vorher` 137,5 req/s, `wiederholung-baseline` 194,1 req/s, gleicher Code `325e1a1`, gleicher Messaufbau) | **beschlossen** 17.12.2026 (Luca, Vorschlag unverändert übernommen), **Bestätigung Team ausstehend** |
| E-016 | 17.12.2026 | Messwerkzeug `sql_komplexitaet.py` berücksichtigt `DROP FUNCTION` (nötig, weil B-001 die Dispatcher per Migration löscht). Auf der Baseline byte-gleiches Ergebnis, Vorher-Werte bleiben gültig; Messaufbau-Fingerabdruck ändert sich, wird im Bericht genannt | **beschlossen** 17.12.2026 (Luca, Vorschlag unverändert übernommen), **Bestätigung Team ausstehend** |
| E-017 | 17.12.2026 | Luca: Umsetzung von B-001, B-007, B-008 (PRs #52–#54) **vor** dem formalen Beschluss von E-012/E-014 gestartet, Merge nach grüner AK-Prüfung. Laut Aufgabenstellung (Abschnitt 5) sind Priorisierung und Zielarchitektur Gruppenentscheidungen → Beschluss im Team nachholen und hier eintragen | beschlossen (Luca, 17.12.); E-012/E-014 am selben Tag nachträglich bestätigt (Fabian, PO). Im Bericht offen benennen: Umsetzung begann vor dem Beschluss |

## E-003 Tech-Stack (beschlossen 25.11.2026)

| Bereich | Wahl |
|---|---|
| Sprache / Framework | Java 21 (LTS), Spring Boot 3 (Web, Security, Data JPA, Validation) |
| Build | Maven |
| Datenbank | PostgreSQL 16, Migrationen mit Flyway |
| API-Doku | springdoc-openapi (OpenAPI 3 + Swagger UI) → NFA-02 |
| Frontend | Thymeleaf (serverseitiges Rendering), responsive CSS → NFA-01 |
| Tests | JUnit 5, Spring Boot Test, Testcontainers (echte PostgreSQL) |
| Betrieb | Docker Compose (App + DB) |

**Begründung**
1. **Gängige Praxis:** Spring Boot + PostgreSQL ist der Standard für betriebliche Web-Anwendungen im Mittelstand/Enterprise-Umfeld – genau der Kontext der Spezifikation.
2. **Messbarkeit (Phase 2, 50 % der Bewertung):** Für Java gibt es die ausgereiftesten, kostenlosen Werkzeuge für ISO-25023-Maße: SonarQube (Wartbarkeit, Komplexität, Duplikate), JaCoCo (Testabdeckung), SpotBugs/PMD, OWASP Dependency-Check, OWASP ZAP gegen die laufende App.
3. **Design Patterns (Phase 3):** Literatur der Veranstaltung (Musch, Larman, Fowler) ist Java-basiert; Patterns wie Strategy, Factory, Observer/Events, Repository lassen sich in Spring sauber zeigen und begründen.
4. **Anforderungen direkt abbildbar:** Spring Security (bcrypt, Session-Timeout, Login-Sperre), Bean Validation (NFA-03), PostgreSQL-Exclusion-Constraint für überschneidungsfreie Buchungen bei parallelen Anfragen (US-04).
5. **SSR statt SPA:** weniger Code, kleinere Angriffsfläche, schneller generiert – die Zeit geht in Bewertung und Reengineering, wo die Punkte liegen.

**Alternative:** Python 3.12 + FastAPI + SQLAlchemy + Jinja2 – schneller zu schreiben, OpenAPI eingebaut, aber schwächere Werkzeuglandschaft für Wartbarkeitsmetriken und weniger Nähe zur Pattern-Literatur.

**Hinweis:** Ab Phase 2 arbeitet ihr mit der Baseline der anderen Gruppe – die kann einen anderen Stack haben. Bewertungsrahmen und Messaufbau deshalb so formulieren, dass sie für Java und Python funktionieren.
