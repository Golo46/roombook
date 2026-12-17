#!/usr/bin/env bash
# Ein Befehl für eine Messung auf Lucas Mac (Phase 3), KI-unterstützt: Claude.
# Startet Docker Desktop falls nötig, holt den gewünschten Stand aus Golo46/roombook in den App-Ordner
# und führt run.sh aus. Mit Anzahl > 1 entstehen <label>-1 … <label>-n (E-015: Leistung mehrfach messen).
#
# Aufruf: bash messen.sh <branch> <label> [anzahl]
# Beispiel: bash messen.sh messung/zwischen-3 zwischen-3
#           bash messen.sh reengineering nachher 3
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "$HERE/../ExpenseFlow-Uebergabe" && pwd)"
BRANCH="${1:?Branch fehlt}"; LABEL="${2:?Label fehlt}"; COUNT="${3:-1}"

if ! docker info >/dev/null 2>&1; then
  echo "Docker Desktop wird gestartet …"
  open -a Docker
  for _ in $(seq 1 90); do docker info >/dev/null 2>&1 && break; sleep 2; done
  docker info >/dev/null 2>&1 || { echo "FEHLER: Docker läuft nicht. Docker Desktop öffnen und erneut starten."; exit 1; }
fi

git -C "$APP" remote get-url roombook >/dev/null 2>&1 || git -C "$APP" remote add roombook https://github.com/Golo46/roombook.git
git -C "$APP" fetch -q roombook "$BRANCH"
git -C "$APP" checkout -q -B "messung-$LABEL" FETCH_HEAD
echo "Gemessen wird: $(git -C "$APP" log --oneline -1)"

for i in $(seq 1 "$COUNT"); do
  name="$LABEL"; [ "$COUNT" -gt 1 ] && name="$LABEL-$i"
  if [ -e "$HERE/ergebnisse/$name/zusammenfassung.md" ]; then echo "FEHLER: ergebnisse/$name gibt es schon (fertiger Lauf)."; exit 1; fi
  if [ -e "$HERE/ergebnisse/$name" ]; then   # abgebrochener Lauf: aufheben, nicht überschreiben
    mv "$HERE/ergebnisse/$name" "$HERE/ergebnisse/_abgebrochen-$name-$(date +%H%M%S)"
  fi
  bash "$HERE/run.sh" "$APP" "$name" stop >/dev/null 2>&1 || true
  rm -rf "$HERE/ergebnisse/$name"
  bash "$HERE/run.sh" "$APP" "$name"
done
echo "Fertig. Claude kann die Ergebnisse jetzt auslesen."
