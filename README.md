# ExpenseFlow

ExpenseFlow bildet die Reisekostenabrechnung von der Erfassung über Genehmigung und Freigabe bis zum Finanzexport ab. Die Anwendung ist die KI-generierte Baseline des DHBW-Projekts W4WI_302.

## Technik

- React mit TypeScript und Vite für die deutschsprachige Weboberfläche.
- Python und FastAPI für die REST-API. OpenAPI liegt unter `/api/openapi.json` und Swagger UI unter `/api/docs`.
- PostgreSQL und privater Dateispeicher über Supabase.
- Cloudflare Python Worker für API, Weboberfläche und zeitgesteuerte Bereinigung.

## Lokal starten

Benötigt werden Node.js 22, npm, Python 3.13, uv, Supabase CLI und Docker.

~~~powershell
npm install
uv sync
supabase start
supabase migration up --local
Copy-Item .env.example .env
~~~

Trage den lokalen Secret- oder Service-Role-Key aus `supabase status` ausschließlich in `.env` ein. API und Frontend laufen in zwei Terminals.

~~~powershell
uv run --env-file .env python -m scripts.bootstrap
uv run --env-file .env uvicorn src.api:app --host 127.0.0.1 --port 8000
~~~

~~~powershell
npm run dev
~~~

Öffne `http://localhost:5173` und melde dich mit dem beim Bootstrap vergebenen Initialpasswort an. Für eine fachliche Demo lege synthetische Konten und Kostenstellen an. Initialisiere die Inlandssätze mit `psql -v ON_ERROR_STOP=1 -f supabase/seeds/20261207_domestic_allowance_rates.sql` gegen die lokale Datenbank. Die Aufbewahrungsfrist setzt die Administration.

## Prüfen und bereitstellen

~~~powershell
uv run python -m unittest discover -s tests -p 'test_*.py'
node --experimental-transform-types --test tests/frontend.test.mjs
npm run build
~~~

- [Deployment und Konfiguration](docs/DEPLOYMENT.md)
- [Benutzeranleitung](docs/USER_GUIDE.md)
- [Übergabe an die Projektgruppe](docs/HANDOVER.md)
- [Übergabe an einen KI-Agenten](docs/AI_HANDOVER.md)
- [Tests und Ergebnisse](docs/TEST_REPORT.md)
- [Zuordnung der Anforderungen](docs/REQUIREMENTS_TRACEABILITY.md)
- [Definition of Done der NFAs](docs/NFA_DEFINITION_OF_DONE.md)
- [Projektstand](docs/PROJECT_STATUS.md)
- [Sicherheitsprüfung](docs/SECURITY_REVIEW.md)
- [Hochschulabgabe nach V10](docs/SUBMISSION.md)
