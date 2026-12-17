# Stufen für ExpenseFlow (Python/TypeScript/SQL statt Java/Maven). Wird von run.sh nach adapter.conf geladen
# und ersetzt dort gleichnamige Funktionen. Alle Werkzeuge in fester Version (config/messung.conf).
# Benötigt: Docker, Supabase CLI, uv, Node 22, Python 3.

AD="$HERE/adapter/$ADAPTER"
PY_TOOL() { uvx --quiet --from "$1" "${@:2}"; }

node_tools() {
  if [ ! -d "$HERE/tools/node/node_modules" ]; then
    log "Lade Node-Messwerkzeuge (ESLint, jscpd) nach tools/node"
    (cd "$HERE/tools/node" && npm ci --no-audit --no-fund --silent)
  fi
}

copy_app() {
  log "Kopiere App nach $OUT/work"
  rm -rf "$OUT/work" && mkdir -p "$OUT/work"
  if git -C "$APP_DIR" rev-parse --verify -q HEAD > /dev/null; then
    # Genau der eingecheckte Stand (HEAD), ohne lokal erzeugte Dateien wie .env, Lock-Dateien, dist/
    git -C "$APP_DIR" archive --format=tar HEAD | (cd "$OUT/work" && tar -xf -)
    echo "app_kopie=git-archive HEAD" >> "$OUT/meta.txt"
    git -C "$APP_DIR" status --porcelain --untracked-files=no | grep -q . && log "HINWEIS: App-Ordner hat uneingecheckte Änderungen, gemessen wird HEAD"
  else
    (cd "$APP_DIR" && tar --exclude=./node_modules --exclude=./.venv --exclude=./dist --exclude=./.git \
       --exclude=./.env --exclude=./supabase/.temp --exclude=./supabase/.branches -cf - .) | (cd "$OUT/work" && tar -xf -)
    echo "app_kopie=ordner" >> "$OUT/meta.txt"
  fi
  # Baseline hat keine Lock-Dateien -> eingefrorene Auflösung vom 15.12.2026 verwenden, damit Vorher/Nachher
  # dieselben Paketversionen haben. Liefert die App selbst Lock-Dateien mit, gelten diese.
  for f in uv.lock package-lock.json; do
    if [ ! -f "$OUT/work/$f" ]; then cp "$AD/lock/$f" "$OUT/work/$f"; echo "$f=adapter" >> "$OUT/meta.txt"
    else echo "$f=app" >> "$OUT/meta.txt"; fi
  done
}

werkzeuge() {
  {
    echo "uv=$(uv --version)"; echo "node=$(node --version)"; echo "supabase=$(supabase --version 2>/dev/null)"
    echo "docker=$(docker --version 2>/dev/null)"
    echo "lizard=$LIZARD_VERSION ruff=$RUFF_VERSION bandit=$BANDIT_VERSION coverage=$COVERAGE_VERSION"
    echo "eslint/jscpd=siehe tools/node/package-lock.json"
  } > "$OUT/werkzeuge.txt"
}

stage_static() {
  node_tools; copy_app; werkzeuge
  local W="$OUT/work"
  log "Abhängigkeiten installieren (uv sync --frozen, npm ci)"
  (cd "$W" && uv sync --frozen --quiet && npm ci --no-audit --no-fund --silent) > "$OUT/install.log" 2>&1 \
    || log "WARNUNG: Installation mit Fehlern, siehe install.log"

  log "Python-Tests + Abdeckung (coverage.py)"
  (cd "$W" && uv run --quiet --with "coverage==$COVERAGE_VERSION" coverage run --branch --source="$PY_COVERAGE_SOURCE" \
     -m unittest discover -s tests -p 'test_*.py') > "$OUT/py-test.log" 2>&1 || log "WARNUNG: Python-Tests mit Fehlern"
  (cd "$W" && uv run --quiet --with "coverage==$COVERAGE_VERSION" coverage json -o "$OUT/py-coverage.json") > /dev/null 2>&1 || true

  log "Frontend-Tests + Abdeckung (node:test)"
  (cd "$W" && node --experimental-transform-types --experimental-test-coverage \
     --test-reporter=spec --test-reporter-destination="$OUT/fe-test.log" \
     --test-reporter=lcov --test-reporter-destination="$OUT/fe-lcov.info" --test "$FE_TEST_FILE") > /dev/null 2>&1 \
     || log "WARNUNG: Frontend-Tests mit Fehlern"

  log "Komplexität Python/TypeScript (lizard)"
  # shellcheck disable=SC2086
  (cd "$W" && PY_TOOL "lizard==$LIZARD_VERSION" lizard --csv $PY_SRC $TS_SRC) > "$OUT/lizard.csv" 2>/dev/null || true
  log "Komplexität SQL-Funktionen"
  python3 "$HERE/tools/sql_komplexitaet.py" "$W/$SQL_DIR" "$OUT/sql-komplexitaet.json" "$CC_THRESHOLD" | tee -a "$OUT/ablauf.log"
  log "Kopplung (Import-Graph)"
  # shellcheck disable=SC2086
  python3 "$HERE/tools/kopplung.py" "$W" "$OUT/kopplung.json" "$FANOUT_MAX" $PY_SRC $TS_SRC | tee -a "$OUT/ablauf.log"

  log "Codierregeln: Ruff (Python), ESLint (TypeScript)"
  # shellcheck disable=SC2086
  (cd "$W" && PY_TOOL "ruff==$RUFF_VERSION" ruff check --no-cache --config "$HERE/config/ruff.toml" --output-format json $PY_SRC) \
    > "$OUT/ruff.json" 2>/dev/null || true
  (cd "$W" && "$HERE/tools/node/node_modules/.bin/eslint" --no-config-lookup -c "$HERE/tools/node/eslint.config.mjs" -f json $TS_SRC) \
    > "$OUT/eslint.json" 2>/dev/null || true

  log "Duplikate (jscpd, Python + TypeScript)"
  # SQL-Migrationen bewusst ausgenommen: 'create or replace' in späteren Migrationen wiederholt Funktionen per Design.
  # shellcheck disable=SC2086
  (cd "$W" && "$HERE/tools/node/node_modules/.bin/jscpd" --min-tokens "$CPD_MIN_TOKENS_JS" --format "python,typescript,tsx" \
     --reporters json --output "$OUT/jscpd" --silent $PY_SRC $TS_SRC) > /dev/null 2>&1 || true

  log "Sicherheitsregeln Python (Bandit)"
  # shellcheck disable=SC2086
  (cd "$W" && PY_TOOL "bandit==$BANDIT_VERSION" bandit -q -r $PY_SRC -f json) > "$OUT/bandit.json" 2>/dev/null || true
}

stage_deps() {
  [ -d "$OUT/work" ] || stage_static
  log "Abhängigkeiten auflisten + OSV abfragen (PyPI + npm)"
  (cd "$OUT/work" && uv export --frozen --no-hashes --all-groups --no-emit-project) > "$OUT/deps-pypi.txt" 2>/dev/null || true
  python3 "$HERE/tools/osv_lock.py" --pypi "$OUT/deps-pypi.txt" --npm "$OUT/work/package-lock.json" "$OUT/osv.json" | tee -a "$OUT/ablauf.log"
}

stage_app() {
  [ -d "$OUT/work" ] || stage_static
  local W="$OUT/work"
  stage_stop
  # Ports müssen frei sein, sonst würde unbemerkt eine App aus einem früheren Lauf gemessen
  if curl -s -o /dev/null "http://127.0.0.1:$API_PORT/" || curl -s -o /dev/null "http://127.0.0.1:$UI_PORT/"; then
    log "FEHLER: Port $API_PORT oder $UI_PORT ist belegt (App aus früherem Lauf?). Erst beenden: run.sh <app> <altes-label> stop"
    return 1
  fi
  log "Supabase lokal frisch starten (Datenbank nur aus Migrationen)"
  (cd "$W" && supabase start && supabase db reset --local) > "$OUT/supabase.log" 2>&1 || { log "FEHLER: Supabase, siehe supabase.log"; return 1; }
  local DB; DB=$(docker ps --format '{{.Names}}' | grep -m1 '^supabase_db_')
  docker exec "$DB" rm -rf /tmp/ef && docker exec "$DB" mkdir -p /tmp/ef
  for d in tests supabase; do docker cp "$W/$d" "$DB:/tmp/ef/$d" > /dev/null; done
  docker cp "$AD/seed.sql" "$DB:/tmp/ef/messung-seed.sql" > /dev/null
  sqlf() { docker exec -w /tmp/ef "$DB" psql -q -U postgres -d postgres -v ON_ERROR_STOP=1 -f "/tmp/ef/$1"; }

  log "SQL-Testsuite der App ($SQL_TEST_FILE)"
  if sqlf "$SQL_TEST_FILE" > "$OUT/sql-test.log" 2>&1; then echo ok > "$OUT/sql-test.result"; else echo fehler > "$OUT/sql-test.result"; log "WARNUNG: SQL-Tests mit Fehlern"; fi

  log "Testdaten NFA-04 (300 Konten, 10.000 Abrechnungen) + Pauschalensätze"
  { sqlf messung-seed.sql && sqlf "$ALLOWANCE_SEED"; } | tee "$OUT/seed.log"

  local KEY
  KEY=$(cd "$W" && supabase status -o env 2>/dev/null | grep -E '^(SECRET_KEY|SERVICE_ROLE_KEY)=' | head -1 | cut -d= -f2- | tr -d '"')
  printf 'SUPABASE_URL=http://127.0.0.1:54321\nSUPABASE_SECRET_KEY=%s\nAPP_ORIGIN=%s\nCOOKIE_SECURE=false\n' "$KEY" "$EF_APP_ORIGIN" > "$W/.env"

  log "API (Uvicorn) und gebaute Oberfläche (tools/webserver.py, wie Cloudflare-Auslieferung) starten"
  (cd "$W" && npm run build) > "$OUT/build.log" 2>&1 || log "WARNUNG: Build mit Fehlern, siehe build.log"
  (cd "$W" && nohup uv run --env-file .env uvicorn src.api:app --host 127.0.0.1 --port "$API_PORT" > "$OUT/api.log" 2>&1 & echo $! > "$OUT/api.pid")
  (nohup python3 "$HERE/tools/webserver.py" "$W/dist" "http://127.0.0.1:$API_PORT" "$UI_PORT" > "$OUT/ui.log" 2>&1 & echo $! > "$OUT/ui.pid")
  wait_for_app
  # Rauchtest: Login einer Lasttest-Person über denselben Weg wie k6 (Host host.docker.internal) muss 200 liefern
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' -H "Host: ${APP_URL_DOCKER#http://}" -H "Origin: $EF_APP_ORIGIN" \
    -H 'Content-Type: application/json' -d "{\"email\":\"$PERF_MANAGER\",\"password\":\"$PERF_PASSWORD\"}" "$APP_URL/api/session")
  log "Rauchtest Login über Messweg: HTTP $code"
  echo "$code" > "$OUT/rauchtest-login.txt"
  [ "$code" = "200" ] || log "FEHLER: Login über Messweg nicht möglich – Lasttest wäre ungültig"
}

stage_perf() {
  wait_for_app
  if [ -f "$OUT/rauchtest-login.txt" ] && [ "$(cat "$OUT/rauchtest-login.txt")" != "200" ]; then
    log "Lasttest übersprungen: Rauchtest fehlgeschlagen"; return 0
  fi
  log "Lasttest k6 ($K6_VUS VUs, $K6_DURATION)"
  docker run --rm --add-host=host.docker.internal:host-gateway --user "$(id -u):$(id -g)" \
    -v "$AD:/scripts:ro" -v "$OUT:/out" \
    -e APP_URL="$APP_URL_DOCKER" -e APP_ORIGIN="$EF_APP_ORIGIN" -e PERF_PASSWORD -e PERF_EMPLOYEE_PREFIX -e PERF_MANAGER -e PERF_ACCOUNTING \
    -e K6_VUS -e K6_DURATION -e NFA04_LIMIT_MS \
    "$K6_IMAGE" run --quiet --summary-export /out/k6-summary.json /scripts/perf.js > "$OUT/k6.log" 2>&1 \
    || log "Hinweis: k6-Schwellwert verletzt oder Fehler, siehe k6.log"
}

stage_ak() {
  wait_for_app
  log "Abnahmeprüfung der 33 Akzeptanzkriterien über die API (ak_tests.py)"
  # Fehler im Prüfskript dürfen den Messlauf nicht abbrechen (set -e/pipefail); Ergebnis steht dann als "offen" in der CSV
  python3 "$AD/ak_tests.py" "$OUT" "$OUT/work" > "$OUT/ak.log" 2>&1 || log "WARNUNG: Abnahmeprüfung mit Abbruch, siehe ak.log / ak-nachweis.log"
  tail -40 "$OUT/ak.log"
}

stage_zap() {
  wait_for_app
  log "ZAP Baseline-Scan (passiv) auf $APP_URL_DOCKER$ZAP_TARGET_PATH"
  mkdir -p "$OUT/zap" && chmod 777 "$OUT/zap"
  docker run --rm --add-host=host.docker.internal:host-gateway -v "$OUT/zap:/zap/wrk" "$ZAP_IMAGE" \
    zap-baseline.py -t "$APP_URL_DOCKER$ZAP_TARGET_PATH" -J zap.json -r zap.html -I > "$OUT/zap.log" 2>&1 || true
}

stage_stop() {
  # "|| true": pkill liefert 1, wenn der Prozess keine Kindprozesse hat; mit set -e brach run.sh sonst still ab
  for p in api ui; do
    if [ -f "$OUT/$p.pid" ]; then
      pkill -P "$(cat "$OUT/$p.pid")" 2>/dev/null || true
      kill "$(cat "$OUT/$p.pid")" 2>/dev/null || true
      rm -f "$OUT/$p.pid"
    fi
  done
  log "App gestoppt"
  [ -d "$OUT/work" ] && (cd "$OUT/work" && supabase stop --no-backup > /dev/null 2>&1) || true
}

stage_sonar() { log "sonar: für diesen Adapter nicht eingerichtet (Python/TS-Analyse über lizard/ruff/eslint/jscpd)"; }
