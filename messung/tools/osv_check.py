#!/usr/bin/env python3
"""Fragt die OSV-Datenbank (https://osv.dev) nach bekannten Schwachstellen der Maven-Abhängigkeiten ab.
Eingabe: Ausgabe von `mvn dependency:list -DoutputFile=...`. Ausgabe: JSON mit Treffern je Paket."""
import json
import re
import sys
import urllib.request

src, dst = sys.argv[1], sys.argv[2]
pkgs = []
for line in open(src, encoding="utf-8", errors="ignore"):
    m = re.match(r"\s*([\w.\-]+):([\w.\-]+):(?:jar|pom|war):(?:[\w.\-]+:)?([\w.\-]+):(compile|runtime)", line)
    if m:
        pkgs.append((f"{m.group(1)}:{m.group(2)}", m.group(3)))
pkgs = sorted(set(pkgs))

queries = [{"package": {"ecosystem": "Maven", "name": n}, "version": v} for n, v in pkgs]
results = []
for i in range(0, len(queries), 500):
    req = urllib.request.Request("https://api.osv.dev/v1/querybatch",
                                 data=json.dumps({"queries": queries[i:i + 500]}).encode(),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        results += json.load(r)["results"]

treffer = []
for (name, ver), res in zip(pkgs, results):
    ids = [v["id"] for v in res.get("vulns", [])]
    if ids:
        treffer.append({"paket": name, "version": ver, "schwachstellen": ids})

json.dump({"pakete_geprueft": len(pkgs), "pakete_mit_schwachstellen": len(treffer), "treffer": treffer},
          open(dst, "w"), indent=2, ensure_ascii=False)
print(f"OSV: {len(pkgs)} Pakete geprüft, {len(treffer)} mit bekannten Schwachstellen")
