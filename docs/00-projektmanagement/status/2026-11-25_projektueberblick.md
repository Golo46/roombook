# RoomBook – Projektüberblick & Stand (25.11.2026)

Programmierprojekt W4WI_302 · Gruppe Burkert, Sommerfeld, Bader, Ringer, Groß


## Worum es geht

Wir lassen die App **RoomBook** (Raumbuchung) nur per KI erstellen. Am **15.12.** tauschen wir mit der anderen Gruppe. Danach **bewerten und reengineeren wir deren App „ExpenseFlow“** (Reisekostenabrechnung, Abschnitt 4 der Aufgabe) nach ISO/IEC 25010/25023. Die andere Gruppe macht dasselbe mit unserer App.

**Note:** Reengineering 50 % · Projektmanagement 20 % · Präsentation 15 % · Doku 10 % · Gesamteindruck 5 %

## Team

| Person | Rolle | Schwerpunkt |
|--------------------|----------------------------------|------------------------------------------------------------|
| Robin Burkert | Teamsprecher (Scrum Master), Doku | Kontakt Dozent, Meetings, PM-Doku, Präsentation |
| Ramona Sommerfeld | Doku | Bewertungsrahmen/-bericht, techn. und Benutzerdoku |
| Luca Bader | Entwicklung | Auth, Benutzer, Datenschutz, Sicherheit, Infrastruktur |
| Lucas Ringer | Entwicklung | fachliche Kernfunktionen, Performance |
| Fabian Groß | Finisher (QA), Product Owner | Backlog, Abnahme der Akzeptanzkriterien, Endkontrolle |

Methode: Scrum (angepasst), **Sprint = Phase**, Dozententermine = Reviews, Board und Issues auf GitHub.

## Phasen, Termine, Stand

| Phase | Zeitraum | Inhalt | Stand |
|------------------|--------------|--------------------------------------------------------|----------------------------------------|
| 0 Setup | 24.–29.11. | Gruppe, Rollen, Repo, Backlog, Planung | **fast fertig** (siehe ToDos) |
| 1 KI-Erstellung | 30.11.–14.12. | Baseline nur per KI + Prompt-Protokoll | **inhaltlich fertig** (am 25.11. vorgezogen) |
| 2 Bewertung | 15.12.–10.01. | Bewertungsrahmen, Messung **ExpenseFlow**, Schwachstellenkatalog | Messaufbau vorbereitet |
| 3 Reengineering | 11.–25.01. | Zielarchitektur, Umbau, Nachmessung, Reflexion | offen |
| Abschluss | tba | Präsentation + Live-Demo + Projekt-Review | offen |

**Dozententermine:** 30.11. (Setup, Fragen) · **15.12.** (Vorstellung Baseline + Übergabe) · 13.01. (Bewertungsergebnisse)

## Tech-Stack und Werkzeuge

| Bereich | Wahl |
|----------------------|----------------------------------------------------------------------------------------------------|
| Unsere App (RoomBook) | Java 21, Spring Boot 3, Maven, PostgreSQL 16 (Flyway), Thymeleaf, REST-API + OpenAPI/Swagger, Docker Compose |
| KI-Werkzeug | Claude (Claude Code), Freigabe durch Dozent **offen** |
| Versionierung / PM | GitHub (privat): `github.com/Golo46/roombook`, Issues, Milestones, PRs, Board |
| Messaufbau Phase 2 | `messung/run.sh`: JaCoCo (Tests/Abdeckung), PMD (Komplexität, Kopplung), CPD (Duplikate), OSV (Abhängigkeiten), OWASP ZAP (Sicherheit), k6 (Last/NFA-04), optional SonarQube |
| Betrieb | lokal per `docker compose up`; Testinstanz unter **roombook.bader-hosting.de** (Zugang separat) |

## Ist-Stand

- **Phase 0:** Gruppe in Moodle eingetragen, Rollen und PO festgelegt, Stack beschlossen, Repo mit Projektplan, Backlog (Issues), Entscheidungslog und Fragenliste fertig.
- **Phase 1:** Baseline am 25.11. in **einem Prompt** von einer frischen KI-Sitzung generiert, ohne manuelle Codeänderung. Läuft lokal und auf dem Server. Tag `v0-baseline`. Prompt-Protokoll und Abgabe-PDFs liegen als **Entwurf** vor (`docs/abgabe/phase1/`).
- **Phase 2 vorbereitet:** Messaufbau ist allgemein nutzbar, getestet und wiederholbar. Für ExpenseFlow muss der Adapter noch angepasst werden. Messwerte unserer eigenen App sind bewusst nicht im Repo.
- **Wichtig:** Wir tauschen mit ExpenseFlow und geben **nur `app/` + Prompt-Protokoll** weiter, nicht unser Repo.

## ToDos

| Was | Wer | Bis | Phase |
|--------------------------------------------------------------------------------|--------------------------|--------------|-------|
| Mail an Schalles: Freigabe Claude Code + GitHub-Account | Robin | 26.11. | 0 |
| Team + Dozent ins Repo einladen | Luca | 29.11. | 0 |
| GitHub Project Board anlegen | Luca | 29.11. | 0 |
| Kommunikationsplattform + feste Sync-Termine (2×/Woche) | alle | 29.11. | 0 |
| Zugang zu ISO/IEC 25010 + 25023 (Bibliothek) | Ramona | 29.11. | 0 |
| Stack der ExpenseFlow-Gruppe erfragen (Java/Python?) | Robin | 29.11. | 0 |
| Abgabe-PDFs Phase 1 gegenlesen, Endkontrolle | Ramona, Robin, Fabian | 14.12. | 1 |
| Vorstellung der Baseline für 15.12. vorbereiten | Luca, Lucas | 14.12. | 1 |
| Bewertungsrahmen: Normen darstellen, ≥ 4 Merkmale, je ≥ 2 Maße, Werkzeugvergleich, Schwellwerte begründen | Ramona, Fabian, alle | nach 30.11. | 2 |
| ExpenseFlow: Adapter Messaufbau, Abnahme-Testfälle, Messung, Ist-Architektur, Schwachstellenkatalog | alle | 10.01. | 2 |
| Zielarchitektur, ≥ 3 Design Patterns, alle Sicherheitsmängel beheben, Nachmessung, Reflexion | alle | 25.01. | 3 |
| Doku, Folien, Live-Demo, Projekt-Review / Lessons Learned | Robin, Ramona, alle | Abschluss | 3 |

## Fragen an den Dozenten (30.11.)

1. Ist **Claude Code** freigegeben? Welches Konto ist zulässig?
2. **Hinweis von uns:** Die Baseline ist schon am 25.11. entstanden, also vor Phase 1 und vor der Freigabe. Alles ist mit echtem Datum protokolliert. Ist das in Ordnung, oder sollen wir neu generieren?
3. GitHub-Account für die Repo-Einladung?
4. **Ablauf der Übergabe** am 15.12.: Repo, ZIP? Bekommen wir das Prompt-Protokoll der anderen Gruppe?
5. Dürfen wir der anderen Gruppe Material geben, z. B. Testfälle aus der Spezifikation?
6. Gilt **ISO/IEC 25010:2023 oder :2011**? 25023:2016 baut noch auf dem Modell von 2011 auf.
7. Zugang zu den Normtexten über die Hochschule?
8. Abgabeform: einzelne PDFs oder ein Gesamtdokument, wohin? Termin der Abschlusspräsentation?
9. Phase 2/3 und der 13.1. sind in den Unterlagen mit „26“ datiert. Gemeint ist 2027, richtig?

## Wichtig zum Lesen

1. **Aufgabenstellung**, vor allem Abschnitt 4 **ExpenseFlow**, Abschnitt 5 KI-Regeln und die Bewertungskriterien
2. Repo: `README.md`, `docs/00-projektmanagement/projektplan.md`, `entscheidungen.md`
3. Für den 15.12.: `docs/abgabe/phase1/*.pdf`, `app/README.md`
4. Für Phase 2: `docs/00-projektmanagement/recherche/iso-25010-25023.md`, `messung/README.md`

*KI-Nutzung: Dieses Dokument wurde mit Claude erstellt (siehe `docs/ki-nutzung.md`).*
