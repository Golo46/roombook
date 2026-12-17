# Fabian – Tests, Qualitätssicherung, Doku

> KI-unterstützt (Claude). PRs #54, #55, #56 (Tests), Befunde #49 B-010, #48 B-009, #43 B-004. Als PO/QA nimmst du außerdem die Testfälle ab (`docs/04-bewertungsbericht/abnahme-testfaelle.md`).

## Das Bild in einem Satz

Beim Reengineering ist die wichtigste Frage: **Ist das Verhalten gleich geblieben?** Dafür haben wir eine Testpyramide aufgebaut, die vor und nach jeder Änderung läuft. Neue Tests haben wir so geschrieben, dass sie **auch gegen die Baseline grün** sind (Charakterisierungstests nach Fowler/Feathers): Sie halten das alte Verhalten fest.

## Die Testpyramide

```
                 ┌──────────────────────────────┐
                 │ Abnahme: 33 AK über die API   │  messung/adapter/expenseflow/ak_tests.py
                 ├──────────────────────────────┤
                 │ Browser: 32 Playwright-Tests  │  tests/browser/*.spec.ts (Desktop + Tablet)
             ┌───┴──────────────────────────────┴───┐
             │ Datenbank: db.sql, upgrade.sql,       │  tests/*.sql, tests/parallel_transition.sh
             │ Paralleltest (2 gleichzeitige Sitzungen)
         ┌───┴──────────────────────────────────────┴───┐
         │ Unit: Python 49 Tests, Frontend 11 Tests       │  tests/test_*.py, tests/frontend.test.mjs
         └───────────────────────────────────────────────┘
```

| Ebene | Neu durch uns | Was es zeigt |
|---|---|---|
| Unit Python | `test_gateway.py` (Fehlerübersetzung), `test_commands.py` (Commands ohne DB), `test_routes.py` (alle Routen), `test_rule_sync.py` (Regeln Python = SQL) | Bausteine einzeln korrekt, ohne Datenbank |
| Unit Frontend | 6 Tests in `frontend.test.mjs` (Fehlermeldungen, Rechte, Einreichsperren, Reisetage, Navigation, 18 Endpunkt-Aufrufe) | Regeln der Oberfläche ohne Browser |
| Datenbank | `parallel_transition.sh` | B-007: 200 + 409 statt 200 + 404 |
| Browser | `ui-reengineering.spec.ts` (6 Szenarien × 2 Geräte) | Oberfläche verhält sich wie die Baseline |
| Abnahme | (Messaufbau, Phase 2) | alle 33 AK vorher und nachher erfüllt |

## Zahlen (lokal, Stand 17.12.)

| Kennzahl | vorher | nachher |
|---|---|---|
| Python-Tests | 21 | 49 |
| Python-Abdeckung (Zeilen + Zweige, coverage) | 80,4 % / 62,5 % | gesamt 95 % |
| Frontend-Tests | 5 | 11 (`claimRules.ts`, `workspaceRules.ts`, `endpoints.ts` geprüft) |
| Browser-Tests | 20 | 32 |
| AK | 33/33 | 33/33 |

Die offiziellen Werte kommen aus der Nachher-Messung auf Lucas Mac (gleicher Messaufbau).

## B-009: Doppelte Regeln (#48)

**Problem:** Dieselbe Regel stand in Python **und** SQL, z. B. „Reise höchstens 30 Tage“ (`timedelta(days=30)` in Python, `interval '720 hours'` in SQL). Ändert jemand nur eine Seite, laufen sie auseinander.

**Lösung:**
1. **Quelle der Wahrheit ist die Datenbank** (sie schützt die Daten immer). Python prüft vorab nur, damit die Fehlermeldung am richtigen Feld erscheint (NFA-03).
2. Alle Python-Grenzwerte stehen in **einer** Datei: `src/rules.py`.
3. `tests/test_rule_sync.py` liest die SQL-Migrationen und vergleicht jeden Wert. Ausprobiert: `PURPOSE_LENGTH` auf 201 geändert → Test schlägt fehl.

## B-004: Codierregeln in der CI (#43)

`pyproject.toml` und `eslint.config.mjs` haben jetzt denselben Regelsatz wie unsere Messung; die CI prüft `ruff check src worker.py` und `npm run lint` (PR #56, #58). Hinweis für den Bericht: Die GitHub-Workflows der Erstellergruppe laufen nur für deren Branches `develop`/`main`, nicht für unsere PRs nach `reengineering`. Unsere Nachweise kommen deshalb aus der Messung und den lokalen Läufen.

## Tests selbst ausführen

```bash
uv run python -m unittest discover -s tests                          # Python
node --experimental-transform-types --test tests/frontend.test.mjs    # Frontend-Regeln
npx playwright test                                                   # Browser (Dev-Server + API nötig)
bash tests/parallel_transition.sh                                     # B-007 (lokale Supabase)
```

Die Abnahmeprüfung (33 AK) läuft automatisch in der Messung (`messung/run.sh … ak`).

## In 2 Minuten erklärt

„Beim Reengineering darf sich das Verhalten nicht ändern. Deshalb haben wir vor jeder Umbaumaßnahme Tests geschrieben, die das alte Verhalten festhalten, und geprüft, dass sie gegen die Baseline grün sind. Nach dem Umbau laufen dieselben Tests wieder. Ganz oben stehen die 33 Akzeptanzkriterien aus der Spezifikation, die automatisch über die API geprüft werden, darunter Browser-, Datenbank- und Unit-Tests. Die Python-Abdeckung ist von etwa 80 auf 95 Prozent gestiegen. Für doppelt geprüfte Regeln gibt es einen Test, der Python und SQL vergleicht, damit sie nicht auseinanderlaufen.“

## Fragen des Dozenten

| Frage | Antwort |
|---|---|
| Was ist ein Charakterisierungstest? | Ein Test, der festhält, was der Code **heute** tut, damit man beim Umbau merkt, wenn sich etwas ändert. Er bewertet nicht, ob das Verhalten gut ist. |
| Warum testet ihr Routen ohne Datenbank? | Schnell und unabhängig. Die echten Regeln prüft die Datenbanksuite und die Abnahmeprüfung; die Routentests prüfen, dass jede Route die richtige Operation mit den richtigen Daten aufruft. |
| Sind 95 % Abdeckung genug? | Abdeckung sagt nur, welcher Code ausgeführt wurde, nicht ob er richtig ist. Deshalb zählen für uns die AK und die Charakterisierungstests mehr als die Prozentzahl. |
| Warum ist die DB die Quelle der Wahrheit? | Nur sie sieht alle gleichzeitigen Zugriffe. Eine Regel nur in Python könnte bei parallelen Anfragen umgangen werden. |
