#!/usr/bin/env python3
"""Fragt die OSV-Datenbank (https://osv.dev) nach bekannten Schwachstellen in PyPI- und npm-Abhängigkeiten.

Eingaben (je optional):
  --pypi <datei>   Ausgabe von `uv export --frozen --no-hashes --all-groups` (Zeilen name==version)
  --npm  <datei>   package-lock.json (lockfileVersion 2/3)
Ausgabe: JSON im selben Format wie osv_check.py (Maven), damit auswertung.py beides versteht.
Hinweis: Die OSV-Datenbank wächst. Vorher/Nachher daher mit Messdatum vergleichen (steht in meta.txt).
"""
import argparse
import json
import re
import urllib.request

ap = argparse.ArgumentParser()
ap.add_argument("--pypi")
ap.add_argument("--npm")
ap.add_argument("out")
a = ap.parse_args()

pkgs = []  # (ecosystem, name, version, dev)
if a.pypi:
    for line in open(a.pypi, encoding="utf-8"):
        m = re.match(r"^([A-Za-z0-9_.\-]+)==([^\s;]+)", line.strip())
        if m:
            pkgs.append(("PyPI", m.group(1).lower(), m.group(2), False))
if a.npm:
    lock = json.load(open(a.npm, encoding="utf-8"))
    for path, info in lock.get("packages", {}).items():
        if not path or "version" not in info:
            continue
        name = info.get("name") or path.split("node_modules/")[-1]
        pkgs.append(("npm", name, info["version"], bool(info.get("dev"))))
pkgs = sorted(set(pkgs))

queries = [{"package": {"ecosystem": e, "name": n}, "version": v} for e, n, v, _ in pkgs]
results = []
for i in range(0, len(queries), 500):
    req = urllib.request.Request("https://api.osv.dev/v1/querybatch",
                                 data=json.dumps({"queries": queries[i:i + 500]}).encode(),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        results += json.load(r)["results"]

treffer = []
for (eco, name, ver, dev), res in zip(pkgs, results):
    ids = [v["id"] for v in res.get("vulns", [])]
    if ids:
        treffer.append({"paket": f"{eco}:{name}", "version": ver, "nur_entwicklung": dev, "schwachstellen": ids})

json.dump({"pakete_geprueft": len(pkgs),
           "pakete_laufzeit": sum(1 for p in pkgs if not p[3]),
           "pakete_mit_schwachstellen": len(treffer),
           "pakete_mit_schwachstellen_laufzeit": sum(1 for t in treffer if not t["nur_entwicklung"]),
           "treffer": treffer}, open(a.out, "w"), indent=2, ensure_ascii=False)
print(f"OSV: {len(pkgs)} Pakete geprüft, {len(treffer)} mit bekannten Schwachstellen")
