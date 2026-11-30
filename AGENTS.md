# ExpenseFlow

Deutschsprachige Reisekostenabrechnung für die DHBW-Baseline. Maßgeblich ist Abschnitt 4 der Hochschulspezifikation. Architektur und Funktionsumfang sind in `docs/HANDOVER.md` beschrieben.

- Weboberfläche in `frontend/`, API in `src/`, Cloudflare-Einstieg in `worker.py`.
- Schema und transaktionale Regeln in `supabase/migrations/`. Neue Änderungen an bereits angewandten Migrationen als weitere Migration hinzufügen.
- Lokal mit `supabase start`, `uv run --env-file .env uvicorn src.api:app` und `npm run dev` starten.
- Mit `npm run build`, `uv run python -m unittest discover -s tests` und den in `docs/TEST_REPORT.md` beschriebenen Integrationsprüfungen testen.
- Konfigurationsnamen stehen in `.env.example`. Zugangsdaten nur in der lokalen Konfiguration oder der Secret-Verwaltung des Workers hinterlegen.
- Entwicklungszweig `develop`, Pull Request nach `main`. Technische Entscheidungen und ausführbare Prüfungen in `docs/` dokumentieren.
- Für Verifikation und Änderungen siehe `docs/REQUIREMENTS_TRACEABILITY.md` und `docs/AI_HANDOVER.md`.
