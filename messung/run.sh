#!/usr/bin/env bash
# Reproduzierbarer Messaufbau RoomBook (Bewertungsrahmen Phase 2, Nachmessung Phase 3).
#
# Aufruf:   messung/run.sh <app-ordner> <label> [stufen...]
# Beispiel: messung/run.sh app baseline-extern
#           messung/run.sh app nachher static deps summary
#
# Stufen (Standard: alle außer sonar):
#   static   Build, Tests, Testabdeckung (JaCoCo), PMD-Regeln, Duplikate (CPD), Codegröße
#   deps     bekannte Schwachstellen in Abhängigkeiten (OSV-Datenbank)
#   app      App frisch starten (docker compose down -v / up --build) und Testdaten laden
#   perf     Lasttest NFA-04 (k6)
#   zap      passiver Sicherheitsscan (OWASP ZAP Baseline)
#   sonar    SonarQube-Analyse (optional, braucht ~3 GB RAM)
#   stop     laufende App beenden (nur Adapter mit eigener App-Stufe, z. B. expenseflow)
#   summary  Kennzahlen zusammenfassen -> ergebnisse/<label>/zusammenfassung.md
#
# Adapter mit anderem Stack liefern adapter/<name>/stages.sh, das einzelne Stufen ersetzt (siehe README).
#
# Die Anwendung selbst wird NICHT verändert: Analysen laufen auf einer Kopie unter ergebnisse/<label>/work.
# Umgebungsvariablen: MVN_SETTINGS (optional, eigene settings.xml), SKIP_APP_START=1 (App läuft schon).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$(cd "${1:?App-Ordner fehlt}" && pwd)"
LABEL="${2:?Label fehlt (z. B. baseline-extern, nachher)}"
shift 2
STAGES=("$@")

set -a
source "$HERE/config/messung.conf"
source "$HERE/adapter/$ADAPTER/adapter.conf"
set +a
# Standard-Stufen: aus dem Adapter (STAGES_DEFAULT), sonst wie bisher
if [ ${#STAGES[@]} -eq 0 ]; then
  read -r -a STAGES <<< "${STAGES_DEFAULT:-static deps app perf zap summary}"
fi

OUT="$HERE/ergebnisse/$LABEL"
mkdir -p "$OUT"
MVN=(mvn -B -q)
[ -n "${MVN_SETTINGS:-}" ] && MVN+=(-s "$MVN_SETTINGS")
log() { echo "[$(date +%H:%M:%S)] $*" | tee -a "$OUT/ablauf.log"; }

meta() {
  {
    echo "label=$LABEL"
    echo "datum=$(date +%Y-%m-%dT%H:%M:%S%z)"
    echo "app_dir=$APP_DIR"
    echo "app_commit=$(git -C "$APP_DIR" rev-parse HEAD 2>/dev/null || echo unbekannt)"
    if git -C "$HERE" ls-files --error-unmatch run.sh > /dev/null 2>&1; then
      echo "messung_commit=$(git -C "$HERE" rev-parse HEAD)"
    else
      echo "messung_commit=nicht-versioniert"
    fi
    # Fingerabdruck des Messaufbaus (alle Skripte/Konfigurationen), belegt identischen Aufbau auch ohne Git
    echo "messung_sha256=$(cd "$HERE" && find run.sh config tools adapter -type f ! -path '*/node_modules/*' ! -path 'tools/lib/*' \
      -print0 | LC_ALL=C sort -z | xargs -0 cat | (shasum -a 256 2>/dev/null || sha256sum) | cut -c1-16)"
    echo "adapter=$ADAPTER"
    echo "java=$(java -version 2>&1 | grep -m1 version)"
    echo "maven=$(mvn -v 2>/dev/null | head -1)"
  } > "$OUT/meta.txt"
}

tools() {
  if [ ! -d "$HERE/tools/lib" ]; then
    log "Lade Messwerkzeuge (PMD) nach tools/lib"
    "${MVN[@]}" -f "$HERE/tools/pom.xml" dependency:copy-dependencies -DoutputDirectory=lib
  fi
}

pmd() { java -cp "$HERE/tools/lib/*" net.sourceforge.pmd.cli.PmdCli "$@"; }

stage_static() {
  tools
  log "Kopiere App nach $OUT/work"
  rm -rf "$OUT/work" && mkdir -p "$OUT/work"
  (cd "$APP_DIR" && tar --exclude=./target -cf - .) | (cd "$OUT/work" && tar -xf -)

  log "Build + Tests + JaCoCo"
  "${MVN[@]}" -f "$OUT/work/pom.xml" \
    "org.jacoco:jacoco-maven-plugin:${JACOCO_VERSION}:prepare-agent" test \
    "org.jacoco:jacoco-maven-plugin:${JACOCO_VERSION}:report" > "$OUT/maven-test.log" 2>&1 \
    || log "WARNUNG: Build/Tests mit Fehlern, siehe maven-test.log"
  cp "$OUT/work/target/site/jacoco/jacoco.csv" "$OUT/" 2>/dev/null || log "WARNUNG: kein JaCoCo-Bericht"
  mkdir -p "$OUT/surefire" && cp "$OUT"/work/target/surefire-reports/*.xml "$OUT/surefire/" 2>/dev/null || true

  log "PMD"
  pmd check -d "$OUT/work/$SRC_MAIN" -R "$HERE/config/pmd-ruleset.xml" -f xml -r "$OUT/pmd.xml" \
      --no-cache --no-progress || true
  log "CPD (Duplikate)"
  pmd cpd -d "$OUT/work/$SRC_MAIN" --minimum-tokens "$CPD_MIN_TOKENS" -l java -f xml > "$OUT/cpd.xml" || true
}

stage_deps() {
  log "Abhängigkeiten auflisten + OSV abfragen"
  [ -d "$OUT/work" ] || stage_static
  "${MVN[@]}" -f "$OUT/work/pom.xml" dependency:list -DincludeScope=runtime \
    -DoutputFile="$OUT/dependencies.txt" -DoutputAbsoluteArtifactFilename=false > /dev/null 2>&1 || true
  python3 "$HERE/tools/osv_check.py" "$OUT/dependencies.txt" "$OUT/osv.json"
}

wait_for_app() {
  for _ in $(seq 1 90); do
    curl -s -o /dev/null -w '%{http_code}' "$APP_URL$ZAP_TARGET_PATH" | grep -qE '^(200|302|401)$' && return 0
    sleep 2
  done
  log "FEHLER: App unter $APP_URL nicht erreichbar"; return 1
}

stage_app() {
  if [ "${SKIP_APP_START:-0}" != "1" ]; then
    log "Starte App frisch (docker compose down -v / up --build)"
    docker compose -f "$APP_DIR/docker-compose.yml" down -v > /dev/null 2>&1 || true
    docker compose -f "$APP_DIR/docker-compose.yml" up -d --build > "$OUT/compose.log" 2>&1
  fi
  wait_for_app
  sleep 5
  log "Lade Testdaten (seed.sql)"
  eval "$DB_EXEC" < "$HERE/adapter/$ADAPTER/seed.sql" | tee "$OUT/seed.log"
}

stage_perf() {
  wait_for_app
  log "Lasttest k6 ($K6_VUS VUs, $K6_DURATION)"
  docker run --rm --network host --user "$(id -u):$(id -g)" -v "$HERE/adapter/$ADAPTER:/scripts:ro" -v "$OUT:/out" \
    -e APP_URL -e PERF_USER -e PERF_PASSWORD -e K6_VUS -e K6_DURATION -e NFA04_LIMIT_MS \
    "$K6_IMAGE" run --quiet --summary-export /out/k6-summary.json /scripts/perf.js > "$OUT/k6.log" 2>&1 \
    || log "Hinweis: k6-Schwellwert verletzt oder Fehler, siehe k6.log"
}

stage_zap() {
  wait_for_app
  log "ZAP Baseline-Scan"
  mkdir -p "$OUT/zap" && chmod 777 "$OUT/zap"
  docker run --rm --network host -v "$OUT/zap:/zap/wrk" "$ZAP_IMAGE" \
    zap-baseline.py -t "$APP_URL$ZAP_TARGET_PATH" -J zap.json -r zap.html -I > "$OUT/zap.log" 2>&1 || true
}

stage_sonar() {
  [ -d "$OUT/work/target" ] || stage_static
  log "SonarQube starten"
  docker rm -f rb-sonar > /dev/null 2>&1 || true
  docker run -d --name rb-sonar -p 9000:9000 -e SONAR_ES_BOOTSTRAP_CHECKS_DISABLE=true "$SONAR_IMAGE" > /dev/null
  for i in $(seq 1 60); do
    curl -s http://localhost:9000/api/system/status | grep -q '"status":"UP"' && break
    if [ "$(docker inspect -f '{{.State.Running}}' rb-sonar 2>/dev/null)" != "true" ] || [ "$i" -eq 60 ]; then
      log "FEHLER: SonarQube startet nicht (Speicher/RAM?), siehe sonar-start.log – Stufe übersprungen"
      docker logs rb-sonar > "$OUT/sonar-start.log" 2>&1; docker rm -f rb-sonar > /dev/null 2>&1
      return 0
    fi
    sleep 5
  done
  local pw="Messung-$(date +%s)-Rb"
  curl -s -u admin:admin -X POST "http://localhost:9000/api/users/change_password?login=admin&previousPassword=admin&password=$pw" > /dev/null
  local token
  token=$(curl -s -u "admin:$pw" -X POST "http://localhost:9000/api/user_tokens/generate?name=messung" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
  log "Sonar-Analyse"
  "${MVN[@]}" -f "$OUT/work/pom.xml" "org.sonarsource.scanner.maven:sonar-maven-plugin:${SONAR_SCANNER_VERSION}:sonar" \
    -Dsonar.host.url=http://localhost:9000 -Dsonar.token="$token" -Dsonar.projectKey="roombook-$LABEL" \
    -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml -Dsonar.qualitygate.wait=true \
    > "$OUT/sonar.log" 2>&1 || log "WARNUNG: Sonar-Analyse mit Fehlern, siehe sonar.log"
  curl -s -u "admin:$pw" "http://localhost:9000/api/measures/component?component=roombook-$LABEL&metricKeys=ncloc,complexity,cognitive_complexity,duplicated_lines_density,code_smells,sqale_index,sqale_rating,bugs,reliability_rating,vulnerabilities,security_hotspots,security_rating,coverage" > "$OUT/sonar-measures.json"
  docker rm -f rb-sonar > /dev/null
}

# Adapter mit anderem Technologie-Stack ersetzen hier einzelne Stufen (z. B. ExpenseFlow: Python/TS/SQL).
# Muss nach allen Standard-Stufen stehen, damit die Funktionen des Adapters gewinnen.
ADAPTER_STAGES="$HERE/adapter/$ADAPTER/stages.sh"

stage_summary() {
  log "Zusammenfassung"
  python3 "$HERE/tools/auswertung.py" "$OUT" "$CC_THRESHOLD" "$NFA04_LIMIT_MS"
}

[ -f "$ADAPTER_STAGES" ] && source "$ADAPTER_STAGES"

meta
for s in "${STAGES[@]}"; do "stage_$s"; done
log "Fertig: $OUT"
