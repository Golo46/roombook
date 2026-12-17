#!/usr/bin/env bash
# Start-Test ExpenseFlow-Baseline (Phase 2, Gruppe RoomBook). Lokal, ohne Cloud.
# Aufruf: bash /Users/lbader/Downloads/bergabe_-_ExpenseFlow/starttest.sh
set -uo pipefail
BASE="/Users/lbader/Downloads/bergabe_-_ExpenseFlow"
REPO="$BASE/ExpenseFlow-Uebergabe"
LOG="$BASE/starttest.log"
exec > >(tee "$LOG") 2>&1
step() { echo; echo "=== [$(date +%H:%M:%S)] $*"; }
ok()   { echo "ERGEBNIS: $1 -> OK"; }
fail() { echo "ERGEBNIS: $1 -> FEHLER"; }

step "Werkzeuge"
for t in git docker node npm uv supabase; do printf '%-9s ' "$t"; command -v "$t" >/dev/null && ("$t" --version 2>&1 | head -1) || echo "FEHLT"; done
command -v supabase >/dev/null || { echo "Supabase CLI fehlt: brew install supabase/tap/supabase  -> danach Skript erneut starten"; exit 1; }
command -v uv >/dev/null || { echo "uv fehlt: brew install uv  -> danach Skript erneut starten"; exit 1; }
command -v node >/dev/null || { echo "Node fehlt: brew install node@22 && brew link --force --overwrite node@22  -> danach Skript erneut starten"; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker laeuft nicht: Docker Desktop starten -> danach Skript erneut starten"; exit 1; }

cd "$REPO" || exit 1
step "Baseline-Stand auschecken"
git fetch -q --tags
git checkout -q expenseflow-baseline-v1.0.0 && git rev-parse HEAD
[ "$(git rev-parse HEAD)" = "325e1a173164c91cf23a69ed6092f58e46d06801" ] && ok "Commit = Sollwert" || fail "Commit weicht ab"

step "Abhaengigkeiten"
npm install --no-audit --no-fund >/dev/null 2>&1 && ok "npm install" || fail "npm install"
uv sync -q && ok "uv sync" || fail "uv sync"

step "Supabase lokal starten (erster Start laedt Images, dauert einige Minuten)"
supabase start && ok "supabase start" || { fail "supabase start"; exit 1; }
supabase db reset --local && ok "Datenbank frisch aus Migrationen (db reset)" || fail "db reset"

DB=$(docker ps --format '{{.Names}}' | grep -m1 '^supabase_db_')
echo "DB-Container: $DB"
# SQL-Dateien mit relativen Includes (\\ir) brauchen ihre Ordnerstruktur im Container
docker exec "$DB" rm -rf /tmp/ef && docker exec "$DB" mkdir -p /tmp/ef/supabase
docker cp tests "$DB":/tmp/ef/tests >/dev/null && docker cp supabase/seeds "$DB":/tmp/ef/supabase/seeds >/dev/null && docker cp supabase/migrations "$DB":/tmp/ef/supabase/migrations >/dev/null
psqlf() { docker exec -w /tmp/ef "$DB" psql -q -U postgres -d postgres -v ON_ERROR_STOP=1 -f "/tmp/ef/$1"; }

step "SQL-Testsuite tests/db.sql (Rollback, hinterlaesst nichts)"
psqlf tests/db.sql && ok "tests/db.sql" || fail "tests/db.sql"

step "Pauschalensaetze einspielen"
psqlf supabase/seeds/20261207_domestic_allowance_rates.sql && ok "Seed Pauschalen" || fail "Seed Pauschalen"

step ".env erzeugen (nur lokale Schluessel)"
eval "$(supabase status -o env 2>/dev/null | grep -E '^(SECRET_KEY|SERVICE_ROLE_KEY)=')"
KEY="${SECRET_KEY:-${SERVICE_ROLE_KEY:-}}"
[ -n "$KEY" ] || { fail "kein lokaler Secret-Key"; exit 1; }
sed "s|^SUPABASE_SECRET_KEY=.*|SUPABASE_SECRET_KEY=$KEY|" .env.example > .env && ok ".env"

step "Erstes Admin-Konto (synthetisch)"
uv run --env-file .env python - <<'PY' && ok "Bootstrap" || fail "Bootstrap (evtl. schon vorhanden)"
import asyncio
from src.gateway import Settings, Supabase
async def m():
    r = await Supabase(Settings.local()).rpc("identity","bootstrap", email="admin@expenseflow.test",
        name="Admin Test", personnel_no="0001", cost_center="1000", cost_center_name="Verwaltung",
        password="Starttest-Admin-2026")
    print("Admin-ID", r["id"])
asyncio.run(m())
PY

step "Python- und Frontend-Tests, Build"
uv run python -m unittest discover -s tests -p 'test_*.py' 2>&1 | tail -3
node --experimental-transform-types --test tests/frontend.test.mjs 2>&1 | grep -E '^# (pass|fail)'
npm run build >/dev/null 2>&1 && ok "npm run build" || fail "npm run build"

step "API starten und pruefen"
uv run --env-file .env uvicorn src.api:app --host 127.0.0.1 --port 8000 > "$BASE/api.log" 2>&1 &
API=$!; sleep 6
curl -s -o /dev/null -w 'health: %{http_code}\n' http://127.0.0.1:8000/api/health
curl -s -o /dev/null -w 'openapi: %{http_code}\n' http://127.0.0.1:8000/api/openapi.json
curl -s -o /dev/null -w 'login admin: %{http_code}\n' -H 'Content-Type: application/json' -H 'Origin: http://localhost:5173' \
  -d '{"email":"admin@expenseflow.test","password":"Starttest-Admin-2026"}' http://127.0.0.1:8000/api/session
kill $API 2>/dev/null

git checkout -q main
step "Fertig. Supabase laeuft weiter (stoppen: cd \"$REPO\" && supabase stop). Log: $LOG"
