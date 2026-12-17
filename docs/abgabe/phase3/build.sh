#!/usr/bin/env bash
# Baut die Abgabe-PDFs Phase 2/3 aus den Markdown-Quellen (pandoc -> HTML mit Mermaid -> PDF über Chrome).
# KI-unterstützt: Claude. Aufruf: MERMAID_JS=/pfad/mermaid.min.js bash docs/abgabe/phase3/build.sh
set -euo pipefail
export LC_ALL=C.UTF-8 LANG=C.UTF-8
HERE="$(cd "$(dirname "$0")" && pwd)"; DOCS="$(cd "$HERE/../.." && pwd)"
CHROME="${CHROME:-google-chrome}"; MERMAID_JS="${MERMAID_JS:?Pfad zu mermaid.min.js fehlt}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
cat > "$TMP/style.css" <<'CSS'
@page { size: A4; margin: 18mm 16mm; }
body { font-family: "DejaVu Sans", Calibri, sans-serif; font-size: 10pt; line-height: 1.4; color: #1B2A33; }
h1 { color: #0B4F6C; font-size: 20pt; } h2 { color: #0B4F6C; font-size: 14pt; margin-top: 1.4em; } h3 { font-size: 11.5pt; }
table { border-collapse: collapse; width: 100%; margin: .6em 0; font-size: 8.5pt; page-break-inside: auto; }
th, td { border: 1px solid #DDE5EA; padding: 3px 5px; vertical-align: top; } th { background: #EEF3F5; text-align: left; }
tr { page-break-inside: avoid; } code { font-size: 8.5pt; word-break: break-word; } pre { background: #F4F6F7; padding: 6px; white-space: pre-wrap; font-size: 8pt; }
blockquote { color: #5B7A8C; border-left: 3px solid #9FB8C6; margin-left: 0; padding-left: 10px; }
.mermaid { text-align: center; margin: 1em 0; page-break-inside: avoid; } .mermaid svg { max-height: 235mm; max-width: 100%; } #TOC { font-size: 9pt; } a { color: #0B4F6C; }
.titel { color: #5B7A8C; font-size: 9pt; margin-bottom: 1.5em; }
CSS
printf '%s\n' '<p class="titel">Programmierprojekt W4WI_302 · Gruppe RoomBook (Robin Burkert, Luca Bader, Lucas Ringer, Fabian Groß) · DHBW Mosbach WWI24B · WS 2026/27</p>' > "$TMP/kopf.html"
build() {  # build <ausgabe.pdf> <titel> <md...>
  local out="$1" title="$2"; shift 2
  local mds=(); for f in "$@"; do mds+=("$DOCS/$f"); done
  pandoc "${mds[@]}" -f gfm -t html5 -s --toc --toc-depth=2 --metadata title="$title" --metadata lang=de \
    -c "$TMP/style.css" --resource-path="$DOCS" -o "$TMP/doc.html" --include-before-body="$TMP/kopf.html"
  # Mermaid-Blöcke (pandoc: <pre class="mermaid"><code>…) in <div class="mermaid"> umwandeln und rendern lassen
  python3 - "$TMP/doc.html" "$MERMAID_JS" <<'PY'
import html, re, sys
path, js = sys.argv[1], open(sys.argv[2], encoding="utf-8").read()
text = open(path, encoding="utf-8").read()
text = re.sub(r'<pre class="mermaid"><code>(.*?)</code></pre>', lambda m: '<div class="mermaid">' + m.group(1) + '</div>', text, flags=re.S)
text = text.replace("</body>", "<script>" + js + "</script><script>mermaid.initialize({startOnLoad:true, theme:'neutral'});</script></body>")
open(path, "w", encoding="utf-8").write(text)
PY
  "$CHROME" --headless=new --no-sandbox --disable-gpu --virtual-time-budget=15000 --no-pdf-header-footer \
    --print-to-pdf="$HERE/$out" "file://$TMP/doc.html" 2>/dev/null
  echo "$out"
}
build 03_Bewertungsrahmen.pdf "Bewertungsrahmen ExpenseFlow" 03-bewertungsrahmen/README.md
build 04_Bewertungsbericht.pdf "Bewertungsbericht der Baseline ExpenseFlow" 04-bewertungsbericht/README.md 04-bewertungsbericht/ist-architektur.md 04-bewertungsbericht/abnahme-testfaelle.md
build 05_Reengineeringkonzept.pdf "Reengineeringkonzept mit Zielarchitektur" 05-reengineering/README.md
build 06_Abschlussbewertung.pdf "Abschlussbewertung: Vorher-Nachher-Vergleich und Reflexion" 06-abschluss/README.md
build 07_Technische_Dokumentation.pdf "Technische Dokumentation ExpenseFlow" 07-dokumentation/technisch.md
build 08_Benutzerdokumentation.pdf "Benutzerdokumentation ExpenseFlow" 07-dokumentation/benutzer.md
build 09_Projektmanagement.pdf "Projektmanagement-Dokumentation" 00-projektmanagement/projektplan.md 00-projektmanagement/product-backlog.md 00-projektmanagement/entscheidungen.md 00-projektmanagement/abgleich-aufgabenstellung.md ki-nutzung.md
build 10_Erklaerungen_Reengineering.pdf "Erklärungen zum Reengineering je Person" 05-reengineering/erklaerungen/README.md 05-reengineering/erklaerungen/luca-backend.md 05-reengineering/erklaerungen/lucas-frontend.md 05-reengineering/erklaerungen/fabian-tests.md 05-reengineering/erklaerungen/robin-bericht.md
build 11_Spickzettel_Praesentation.pdf "Spickzettel Abschlusspräsentation" abgabe/phase3/Spickzettel_Praesentation.md
