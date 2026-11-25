#!/usr/bin/env bash
# Baut die Abgabe-PDFs aus den Markdown-Quellen (pandoc + xelatex)
set -e
cd "$(dirname "$0")"
cat > /tmp/wrap.tex <<'TEX'
\usepackage{fvextra}
\DefineVerbatimEnvironment{Highlighting}{Verbatim}{breaklines,breakanywhere,commandchars=\\\{\}}
\fvset{breaklines=true,breakanywhere=true}
TEX
for f in *.md; do
  pandoc "$f" -o "${f%.md}.pdf" --pdf-engine=xelatex -H /tmp/wrap.tex \
    -V geometry:margin=2.2cm -V mainfont="DejaVu Sans" -V monofont="DejaVu Sans Mono" \
    -V fontsize=10pt --toc -V toc-title="Inhalt" -V colorlinks=true --highlight-style=tango
done
