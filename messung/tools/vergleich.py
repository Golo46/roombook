#!/usr/bin/env python3
"""Vorher-Nachher-Vergleich zweier Messungen.
Aufruf: messung/tools/vergleich.py messung/ergebnisse/<vorher> messung/ergebnisse/<nachher> [> vergleich.md]"""
import json
import os
import sys

a_dir, b_dir = sys.argv[1], sys.argv[2]
a = json.load(open(os.path.join(a_dir, "kennzahlen.json")))
b = json.load(open(os.path.join(b_dir, "kennzahlen.json")))
print(f"| Kennzahl | {os.path.basename(a_dir)} | {os.path.basename(b_dir)} | Δ |")
print("|---|---|---|---|")
for key in sorted(set(a) | set(b)):
    if key.startswith("_"):
        continue
    va, vb = a.get(key), b.get(key)
    delta = ""
    if isinstance(va, (int, float)) and isinstance(vb, (int, float)) and not isinstance(va, bool):
        delta = f"{vb - va:+.1f}" if isinstance(va, float) or isinstance(vb, float) else f"{vb - va:+d}"
    print(f"| `{key}` | {va if va is not None else '–'} | {vb if vb is not None else '–'} | {delta} |")
