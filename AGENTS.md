# ExpenseFlow

Deutschsprachige Reisekostenabrechnung für die DHBW-Baseline. Maßgeblich ist Abschnitt 4 der Hochschulspezifikation. Architektur und Funktionsumfang sind in `docs/HANDOVER.md` beschrieben.

- Weboberfläche in `frontend/`, API in `src/`, Cloudflare-Einstieg in `worker.py`.
- Schema und transaktionale Regeln in `supabase/migrations/`. Neue Änderungen an bereits angewandten Migrationen als weitere Migration hinzufügen.
- Lokal mit `supabase start`, `uv run --env-file .env uvicorn src.api:app` und `npm run dev` starten.
- Mit `npm run build`, `npm run lint`, `uv run python -m unittest discover -s tests`, `node --experimental-transform-types --test tests/frontend.test.mjs` und den in `docs/TEST_REPORT.md` beschriebenen Integrationsprüfungen testen (dazu `tests/parallel_transition.sh`).
- Struktur nach dem Reengineering (Gruppe RoomBook, Phase 3): je Datenbankoperation eine SQL-Funktion, Python über `src/repositories.py` und `src/commands.py`, Oberfläche über `frontend/endpoints.ts`; Grenzwerte in `src/rules.py` müssen zu den Migrationen passen (`tests/test_rule_sync.py`).
- Konfigurationsnamen stehen in `.env.example`. Zugangsdaten nur in der lokalen Konfiguration oder der Secret-Verwaltung des Workers hinterlegen.
- Entwicklungszweig `develop`, Pull Request nach `main`. Technische Entscheidungen und ausführbare Prüfungen in `docs/` dokumentieren.
- Für Verifikation und Änderungen siehe `docs/REQUIREMENTS_TRACEABILITY.md` und `docs/AI_HANDOVER.md`.
