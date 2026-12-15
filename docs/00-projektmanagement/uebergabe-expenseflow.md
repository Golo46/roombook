# Übernahme der Baseline ExpenseFlow (Phase 2)

Stand: 15.12.2026 (Übergabe-Termin beim Dozenten). Grundlage: E-007, Projektplan Sprint 2.

Quelle: Repository der anderen Gruppe `luzBluemlein/ExpenseFlow-Uebergabe` (privat).

## 1. Import in unser Repo (einmalig, dann eingefroren)

- [ ] Lesezugriff auf `ExpenseFlow-Uebergabe` für alle Team-Mitglieder
- [ ] Commit-Hash des übergebenen Stands notieren: `________`
- [ ] Code nach `app/` unseres Repos übernehmen (eigene RoomBook-Baseline vorher als Tag `v0-baseline` sichern)
- [ ] Branch `baseline` + Tag `v0-baseline-extern` auf den unveränderten Import setzen → nie mehr ändern (Vorher-Messung)
- [ ] Prompt-Protokoll der anderen Gruppe nach `docs/02-prompt-protokoll/extern/` (nur lesen, Grundlage für Reflexion)
- [ ] Lizenz-/Herkunftsvermerk im README ergänzen

## 2. Start-Test (Risiko „fremde Baseline läuft nicht“)

- [ ] Tech-Stack festgestellt (Sprache, Framework, DB, Build): ________
- [ ] Startet mit der mitgelieferten Anleitung aus frischem Klon? ja / nein
- [ ] Testkonten je Rolle vorhanden? Zugangsdaten (nur synthetisch) in `messung/adapter/expenseflow/adapter.conf`
- [ ] Laufen die mitgelieferten Tests? Anzahl grün/rot: ________
- [ ] Probleme beim Start → **sofort** an die andere Gruppe, nicht selbst fixen (sonst ist die Baseline nicht mehr die Baseline). Jede Abweichung hier protokollieren.

## 3. Fragen an die andere Gruppe

| Nr. | Frage | Antwort | Datum |
|---|---|---|---|
| F-1 | Welches KI-Werkzeug/Modell, wie viele Prompts? Ist das Prompt-Protokoll vollständig? | | |
| F-2 | Gab es manuelle Eingriffe oder bekannte offene Fehler? | | |
| F-3 | Welche Testkonten/Initialdaten gibt es, wie wird die DB befüllt? | | |
| F-4 | Welche Teile der Spezifikation habt ihr bewusst nicht umgesetzt? | | |

## 4. Messaufbau anpassen (Adapter)

- [ ] `messung/adapter/roombook-baseline` → `messung/adapter/expenseflow` kopieren
- [ ] `adapter.conf`: DB-Befehl, Testkonto, ZAP-Startseite
- [ ] `seed.sql`: 300 Benutzer, 10.000 Abrechnungen (NFA-04), passend zum Schema der Baseline
- [ ] `perf.js`: Übersichten (Liste eigene Abrechnungen, Genehmigungsliste Vorgesetzte, Liste Buchhaltung) + Statuswechsel (einreichen, genehmigen)
- [ ] `config/messung.conf`: `ADAPTER=expenseflow`, ggf. `SRC_MAIN`
- [ ] Falls Python statt Java: Stufen `static`/`deps` ersetzen (radon/lizard, coverage.py, pip-audit) und im Bewertungsrahmen begründen
- [ ] Probelauf `messung/run.sh app baseline-extern` → Ergebnisse nur lokal
