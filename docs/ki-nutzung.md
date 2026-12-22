# Offenlegung KI-Nutzung

Regeln (Aufgabenstellung Abschnitt 5):
- **Phase 1:** Code ausschließlich durch KI (Claude Code). Vollständiges Protokoll in `docs/02-prompt-protokoll/`.
- **Phase 0, 2–4:** KI darf unterstützen und wird hier offengelegt. Bewertungsrahmen, Priorisierung und Zielarchitektur entscheidet und begründet die Gruppe.

Kennzeichnung im Repo:
- Commits mit KI-Anteil haben die Zeile `KI-unterstützt: <Werkzeug> (<Zweck>)` und/oder einen `Co-Authored-By: Claude …`-Trailer.
- PRs füllen den Abschnitt „KI-Nutzung“ der PR-Vorlage aus.

## Protokoll

| Datum | Phase | Werkzeug | Wofür | Was hat die Gruppe entschieden / geprüft | PR/Commit |
|---|---|---|---|---|---|
| 25.11.2026 | 0 | Claude | Repo-Struktur, Projektplan-Entwurf, Backlog-Issues aus Spezifikation, Vorlagen | Methode, Rollen, Team, KI-Werkzeug | 2da5989 |
| 25.11.2026 | 0 | Claude | Entscheidungslog, Stack-Vorschlag mit Begründung | Stack Java/Spring Boot beschlossen (E-003) | #33 |
| 25.11.2026 | 0 | Claude | Vorrecherche ISO 25010/25023, Fragenliste Dozent, Prompt-Protokoll-Verfahren, Phase-1-Startprompt (Entwurf) | Quellen am Normtext prüfen | #33 |
| 25.11.2026 | 1 | Claude (frische Sitzung) | **Generierung der Baseline (P-001)**, vor formeller Freigabe durch Dozent | Gegenprüfung Build/Start, keine Codeänderung | phase1/baseline |
| 25.11.2026 | 1 | Claude | Entwurf der Abgabe-PDFs (Baseline-Beschreibung, Prompt-Protokoll) aus Repo-Material | Inhalt vor Abgabe durch Team prüfen | docs/phase1-abgabe |
| 25.11.2026 | 2 (Vorbereitung) | Claude | Entwurf Abnahme-Testfälle RoomBook; nach Klärung des Tauschpartners (ExpenseFlow, E-007) aus dem Repo entfernt, liegt lokal außerhalb des Repos | Weitergabe an andere Gruppe nur nach Rücksprache mit Dozent | PR #36 (geschlossen) |
| 25.11.2026 | 2 (Vorbereitung) | Claude | Messaufbau (`messung/`) entworfen und an eigener Baseline erprobt; Messwerte bewusst nicht im Repo | Werkzeugwahl, Maße und Schwellwerte entscheidet und begründet die Gruppe | #37 |
| 15.12.2026 | 2 | Claude | Entwurf Abnahme-Testfälle ExpenseFlow (33 AK aus Spezifikation Abschnitt 4, inkl. Grenzwerte und Rechenbeispiele), CSV-Vorlage, Übernahme-Checkliste | Testfälle und Sollwerte durch PO (Fabian) prüfen und abnehmen | docs/expenseflow-phase2-start |
| 15.12.2026 | 2 | Claude | Sichtung des Übergabepakets der ExpenseFlow-Gruppe (D00–D07, NFA-04-Bericht), Auswirkungen auf Messaufbau, offene Fragen | Infrastruktur-Option (E-008), Fragen F-1–F-5 klären | docs/expenseflow-phase2-start |
| 15.12.2026 | 2 | Claude | Import der Baseline (Bundle, Tag-Prüfung), Start-Test-Skript für lokale Umgebung, Auswertung Log | Luca hat das Skript lokal ausgeführt, Ergebnis geprüft | docs/expenseflow-phase2-start |
| 15.12.2026 | 2 | Claude | Messaufbau für ExpenseFlow (Adapter, SQL-Komplexität, Kopplung, OSV PyPI/npm, k6-Profil, Auswertung), Entwurf Bewertungsrahmen mit Maßen und Werkzeugvergleich | Merkmal 4, Maße, Zielwerte durch Gruppe entscheiden; Maß-IDs am Normtext prüfen | docs/expenseflow-phase2-start |
| 15.12.2026 | 2 | Claude | Fehlersuche Messaufbau (k6, vite-Host-Sperre, Stopp-Stufe), Auswertung der Vorher-Messung, Entwurf Abschnitt 1 Bewertungsbericht + vorläufige Beobachtungen | Messung von Luca lokal ausgeführt; Beobachtungen V-01–V-07 von der Gruppe prüfen und priorisieren | docs/expenseflow-phase2-start |
| 15.12.2026 | 2 | Claude | Automatisierte Abnahmeprüfung (33 AK) und Ableitung der Maße FCp/FCr/SCo/SAu/SAc; Ist-Architektur aus Code; Befund-Issues #40–#50; Auswertung finaler Lauf `vorher` | Lauf von Luca ausgeführt; Testfälle durch PO (Fabian), Befund-Priorisierung durch Team | docs/expenseflow-phase2-start |
| 17.12.2026 | 3 | Claude | Auswertung Zwischenmessung `zwischen-1` (Fixes #42–#45), Erkennen des Fehllaufs auf der Baseline (jetzt `wiederholung-baseline`), Issue-Kommentare #42–#45 | Lauf von Luca ausgeführt; Kommentare und Messwerte prüfen | Issues #42–#45 |
| 17.12.2026 | 3 | Claude | Umsetzung B-001 (SQL-Dispatcher `ef_claims`/`ef_admin` je Operation zerlegt) und B-007 (409 statt 404, Paralleltest) | Strategie E-014 und Priorisierung E-012 durch Team beschließen (E-017); Code durch Luca prüfen und in der Präsentation erklären können | PR #52, #53 |
| 17.12.2026 | 3 | Claude | Umsetzung B-008 (Repositories + Commands in Python, Tests mit Fake-Gateway) | wie oben | PR #54 |
| 17.12.2026 | 3 | Claude | Messwerkzeug: `DROP FUNCTION` in der SQL-Komplexität (E-016), Abgleich des Projektstands mit Aufgabenstellung und Rahmenbedingungen | E-016 bestätigen; Abgleich durch Robin/Fabian prüfen | docs/expenseflow-phase2-start |
| 17.12.2026 | 3 | Claude | Umsetzung B-002 (React zerlegt), B-003-Rest (`api.ts`), B-009 (Regeln an einer Stelle), B-010 (Tests), Ruff in CI; lokale Verifikation mit nachgebildetem Supabase-Dienst | Lucas/Fabian: Code anhand der Erklärseiten durchgehen; Freigabe erst nach `zwischen-3` auf Lucas Mac | PR #54, #55, #56 |
| 17.12.2026 | 3 | Claude | Erklärseiten je Person, technische Doku, Benutzerdoku, Abschlussbewertung, Abschlussfolien, PDF-Build, Messskript `messen.sh`, Auswertung `abschluss.py` | Texte durch Robin/Fabian prüfen und anpassen, Quellen im Original prüfen | docs/expenseflow-phase2-start |
| 17.12.2026 | 3 | Claude | Abgleich Umsetzung ↔ Konzept: typisierte Endpunkte im Frontend (PR #57), ESLint in CI (PR #58), App-Doku (PR #59), Abweichungen dokumentiert | Lucas: `endpoints.ts` durchgehen; Freigabe nach Messlauf `abschluss-*` | PR #57–#59 |
| 22.12.2026 | 3 | Claude | Abgleich der Abgabe-PDFs und des Repos mit der Aufgabenstellung; Korrektur-PRs für PM-Doku, Bericht, technische Doku, Folien; Anleitung je Person | Inhalte prüfen und mergen: Robin, Fabian, Lucas (je eigener PR) | Branches `docs/abgabe-*` |

- **17.12.2026, Abschlussmessung:** Claude hat die Läufe `abschluss-1..3` ausgewertet, PR #57–#59 nach grüner Messung gemerged, die Abschlusstabelle mit `messung/tools/abschluss.py` neu erzeugt und Folien/PDFs neu gebaut. Geprüft von Luca (Zahlen gegen `zusammenfassung.md` der drei Läufe).
