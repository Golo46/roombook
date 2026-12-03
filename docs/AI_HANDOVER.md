# Einstieg für einen KI-Entwicklungsagenten

- Umfang aus Abschnitt 4 der DHBW-Spezifikation, Zuordnung zu Dateien in `REQUIREMENTS_TRACEABILITY.md`. Arbeitsstand in `PROJECT_STATUS.md`.
- Einstieg lokal `src.api:app`, online `worker.py:Default`. `src/api.py` enthält die API-Grenze, `src/models.py` die Validierung. Frontend-Einstieg `frontend/main.tsx`, UI-Typen und REST-Helfer in `frontend/api.ts`.
- Fachliche Sperren und transaktionale Regeln stehen in den Migrationen. RPCs `ef_identity`, `ef_claims`, `ef_admin`, `ef_reports` und `ef_retention` nehmen eine Aktion, Nutzlast und bei Benutzeroperationen einen Sitzungstoken entgegen.
- Bei Workflow-Änderungen Zustandsautomat, Protokoll, Berechtigungen, `ClaimDetail` und SQL-/Browserfälle gemeinsam prüfen. Storage-Löschung erfolgt über den Gateway-Aufruf vor Bestätigung der Warteschlange.
- Geldbeträge sind ganzzahlige Cent. PostgreSQL speichert Zeitpunkte, Fachkalender verwenden `Europe/Berlin`. Pauschalen werden bei Einreichung als Snapshot gespeichert. Die Abrechnung ist gleichzeitig der Reise-Datensatz.
- Befehle `uv sync`, `npm install`, `supabase start`, `supabase migration up --local`, `uv run --env-file .env uvicorn src.api:app`, `npm run dev`, `npm run build` und `uv run python -m unittest discover -s tests`. Für den Worker `uv run pywrangler dev --port 8787`.
- Runtime-Variablen und Dashboard-Werte in `DEPLOYMENT.md`. Prüfungen und Befunde in `TEST_REPORT.md`, technische Gründe in `DECISIONS.md`.

## Fortsetzung der Nachbearbeitung vom 03.12.2026

Die Änderungen liegen auf `develop` im [Entwurfs-PR #2](https://github.com/luzBluemlein/ExpenseFlow/pull/2). Die Auswertung unten dient als Übergabepunkt. Die aktuellste CI und das Ergebnis der Kostenstellenprüfung sind vor einer Änderung des Abnahmestands zu prüfen.

| Priorität | Stand und offene Arbeit |
| --- | --- |
| P1, A-01 | Zwei reale Browserprüfungen meldeten beim Speichern der Kostenstelle HTTP 500. Der Parameter `name` des gemeinsamen API-Helfers kollidierte mit dem fachlichen JSON-Feld in Benutzer- und Kostenstellendaten. Der korrigierte Helfer trennt beide. In [CI-Lauf 16](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47083544370) bestand die HTTP-Regression für Anlage und Änderung beider Datentypen. Die reale Kostenstellenanlage erreichte HTTP 201 und zeigte den neuen Datensatz an. Der Selektor für die Kostenstelle im Benutzerformular wurde korrigiert. Der anschließende Browser-Nachtest für Benutzeranlage und Initialpasswortwechsel läuft mit dieser Korrektur. |
| P1, A-02, A-03, A-04, C-02, C-06, C-10 | Revisionskonflikte, ausgewählte Rollenübergänge und die simulierte Kontosperre wurden im isolierten Stack nachgewiesen. Der reale Ablauf über 15 Minuten auf dem neuen Stand, eine vollständige Rollen-/Objektmatrix und die Cloudflare-Limitprüfung in der Zielumgebung stehen aus. |
| P2, A-05 bis A-10, B-01 bis B-09 | CI deckt Direktlinks, ungespeicherte Eingaben, Einreichung, Auswertung, Feldfehler und Formularfokus ab. Die Layoutmatrix prüft Chromium, Firefox und WebKit mit synthetischen API-Antworten. Die vollständige manuelle Bedien- und Barrierefreiheitsprüfung auf physischen Geräten steht aus. |
| P1, C-07, C-11 bis C-14 | Privatheit, Dateilimit und erlaubte Medientypen des Buckets wurden lesend bestätigt. Die tatsächliche Löschung aus Storage nach einem Cron-Lauf sowie die vollständige Datenschutz- und Upload-Abnahme stehen aus. [CI-Lauf 14](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47082040745) meldete keinen High-Befund bei JavaScript-Abhängigkeiten, keine bekannten Python-Abhängigkeitslücken und keine erkannten Secrets. |
| D-01 bis D-04, E-01 bis E-03 | Die neun User Stories und 33 Kriterien sind in `REQUIREMENTS_TRACEABILITY.md` zugeordnet. Die erneute vollständige Abnahme inklusive der übrigen Lasttest-Statuswechsel bei NFA-04 steht aus. Der DB-Linter zeigte Hinweise zu Funktionsdeklarationen, Zuweisungstypen und einer ungenutzten Variablen. |
| F-03 bis G-03 | Das bereitgestellte Supabase-Projekt meldete fünf angewandte Migrationen. Die beiden jüngeren Migrationen und der Cloudflare-Release sind für die autorisierte Bereitstellung einzuplanen. Vorher Zielumgebung, Backup und Migrationsreihenfolge gemäß `DEPLOYMENT.md` prüfen. |

Die früheren Baseline-Nachweise, der neue Prüfstand und die übrigen offenen Nachweise stehen in `TEST_REPORT.md` und `SECURITY_REVIEW.md`.
