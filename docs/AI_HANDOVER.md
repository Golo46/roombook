# Einstieg für einen KI-Entwicklungsagenten

- Umfang aus Abschnitt 4 der DHBW-Spezifikation, Zuordnung zu Dateien in `REQUIREMENTS_TRACEABILITY.md`. Arbeitsstand in `PROJECT_STATUS.md`.
- Einstieg lokal `src.api:app`, online `worker.py:Default`. `src/api.py` enthält die API-Grenze, `src/models.py` die Validierung. Frontend-Einstieg `frontend/main.tsx`, UI-Typen und REST-Helfer in `frontend/api.ts`.
- Fachliche Sperren und transaktionale Regeln stehen in den Migrationen. RPCs `ef_identity`, `ef_claims`, `ef_admin`, `ef_reports` und `ef_retention` nehmen eine Aktion, Nutzlast und bei Benutzeroperationen einen Sitzungstoken entgegen.
- Bei Workflow-Änderungen Zustandsautomat, Protokoll, Berechtigungen, `ClaimDetail` und SQL-/Browserfälle gemeinsam prüfen. Storage-Löschung erfolgt über den Gateway-Aufruf vor Bestätigung der Warteschlange.
- Geldbeträge sind ganzzahlige Cent. PostgreSQL speichert Zeitpunkte, Fachkalender verwenden `Europe/Berlin`. Pauschalen werden bei Einreichung als Snapshot gespeichert. Die Abrechnung ist gleichzeitig der Reise-Datensatz.
- Befehle `uv sync`, `npm install`, `supabase start`, `supabase migration up --local`, `uv run --env-file .env uvicorn src.api:app`, `npm run dev`, `npm run build` und `uv run python -m unittest discover -s tests`. Für den Worker `uv run pywrangler dev --port 8787`.
- Runtime-Variablen und Dashboard-Werte in `DEPLOYMENT.md`. Prüfungen und Befunde in `TEST_REPORT.md`, technische Gründe in `DECISIONS.md`.

## Fortsetzung der Nachbearbeitung vom 03.12.2026

Die Änderungen liegen auf `develop` im [Entwurfs-PR #2](https://github.com/luzBluemlein/ExpenseFlow/pull/2). [CI-Lauf 17](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47085005613) bestätigte den Code-Stand `c0c0ef1e03e7d424ab6145b54afbd6163c9cc3d6`. Die nachfolgende Tabelle hält geprüfte Korrekturen und offene Abnahmen fest.

| Priorität | Stand und offene Arbeit |
| --- | --- |
| P1, A-01 | Behoben und getestet. Der Parameter `name` des gemeinsamen API-Helfers kollidierte mit dem fachlichen JSON-Feld in Benutzer- und Kostenstellendaten. Nach der Korrektur liefen die HTTP-Regression für Anlage und Änderung beider Datentypen sowie der vollständige Browser-Nachtest für Kostenstelle, Benutzerkonto und erzwungenen Initialpasswortwechsel auf Desktop und Tablet erfolgreich. |
| P1, A-02, A-03, A-04, C-02, C-06, C-10 | Revisionskonflikte, ausgewählte Rollenübergänge und die simulierte Kontosperre wurden im isolierten Stack nachgewiesen. Der reale Ablauf über 15 Minuten auf dem neuen Stand, eine vollständige Rollen-/Objektmatrix und die Cloudflare-Limitprüfung in der Zielumgebung stehen aus. |
| P2, A-05 bis A-10, B-01 bis B-09 | CI deckt Direktlinks, ungespeicherte Eingaben, Einreichung, Auswertung, Feldfehler und Formularfokus ab. Die Layoutmatrix prüft Chromium, Firefox und WebKit mit synthetischen API-Antworten. Die vollständige manuelle Bedien- und Barrierefreiheitsprüfung auf physischen Geräten steht aus. |
| P1, C-07, C-11 bis C-14 | Privatheit, Dateilimit und erlaubte Medientypen des Buckets wurden lesend bestätigt. Die tatsächliche Löschung aus Storage nach einem Cron-Lauf sowie die vollständige Datenschutz- und Upload-Abnahme stehen aus. [CI-Lauf 14](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47082040745) meldete keinen High-Befund bei JavaScript-Abhängigkeiten, keine bekannten Python-Abhängigkeitslücken und keine erkannten Secrets. |
| D-01 bis D-04, E-01 bis E-03 | Die neun User Stories und 33 Kriterien sind in `REQUIREMENTS_TRACEABILITY.md` zugeordnet. Die erneute vollständige Abnahme inklusive der übrigen Lasttest-Statuswechsel bei NFA-04 steht aus. Der DB-Linter zeigte Hinweise zu Funktionsdeklarationen, Zuweisungstypen und einer ungenutzten Variablen. |
| F-03 bis G-03 | Das bereitgestellte Supabase-Projekt meldete fünf angewandte Migrationen. Die beiden jüngeren Migrationen und der Cloudflare-Release sind für die autorisierte Bereitstellung einzuplanen. Vorher Zielumgebung, Backup und Migrationsreihenfolge gemäß `DEPLOYMENT.md` prüfen. |

Die früheren Baseline-Nachweise, der neue Prüfstand und die übrigen offenen Nachweise stehen in `TEST_REPORT.md` und `SECURITY_REVIEW.md`.

## Laufende Freigabeprüfung

Der separate [Echtzeittest aus Abschnitt 4](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47119093864) ist bestanden. Das isolierte Konto wurde nach genau fünf Fehlversuchen gesperrt. Das richtige Passwort wurde 11,7 Sekunden vor Ablauf abgelehnt und nach 900,7 Sekunden angenommen. Sperrende, Zählerrücksetzung, administrative Deaktivierung und Sitzungswiderruf sind nachgewiesen. Dieselbe serverseitige Sperrlogik gilt für den aktuell vorbereiteten Release. Die öffentliche Oberfläche zählt ausschließlich die im Formular beobachteten Fehlantworten.

Die normale CI führt die isolierte Releaseprüfung mit `uv run python -m scripts.acceptance_checks` und das erweiterte Lastprofil mit `uv run python -m scripts.benchmark` aus. Die Releaseprüfung verbindet eine Rollen- und Objektmatrix mit echten Storage-Downloads, Exporten und einer wiederholbaren Löschprüfung. Sie enthält eine simulierte HTTP-Fehlermeldung und einen Storage-Dienst, der vorübergehend einen Erfolg meldet, obwohl die Datei noch abrufbar ist. Diese Prüfungen gehören zum neuen Stand und benötigen ein erfolgreiches CI-Ergebnis.

Der lokale Worker-Test in CI-Lauf 22 hat einen konkreten Aufbewahrungsfehler gezeigt. Die Python-Laufzeit ruft `scheduled(controller, env, ctx)` auf, während der bisherige Handler nur den Controller annahm. Nach der Korrektur bestätigte CI-Lauf 23 Trigger und Login-Limit im lokalen Worker.

### Aktueller Abnahmestand

[CI-Lauf 23](https://github.com/luzBluemlein/ExpenseFlow/actions/runs/47123226909) bestätigte den technischen Stand `4a1f7a30ac64d4dc1d92099e4d508d933763ca7f`. Der Cron-Trigger, das lokale Cloudflare-Limit, der Upgrade-Test mit Altbestand, die Rollenmatrix und die tatsächliche Beleglöschung sind überprüft. Die [Anforderungsmatrix](REQUIREMENTS_TRACEABILITY.md) erfasst 33 bestandene Hochschulkriterien sowie drei vollständig und eine teilweise nachgewiesene NFA.

Offen sind die physische Geräteabnahme durch die Gruppe, der Ziel-Worker-Smoke-Test, die NFA-04-Messung mit Kaltstart am Ziel und die Bestätigung von Backup und Wiederherstellung vor dem Release. Die beiden produktiven Supabase-Migrationen, der Merge nach `main` und das damit ausgelöste Cloudflare-Deployment benötigen weiterhin die gemeinsame Freigabe.
