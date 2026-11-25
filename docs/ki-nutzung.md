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
