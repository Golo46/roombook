#!/usr/bin/env python3
"""Kopplung zwischen Modulen (Python + TypeScript) aus den Import-Anweisungen.

Komponente = Quelldatei (Modul). Gezählt werden nur Abhängigkeiten INNERHALB der Anwendung
(keine Bibliotheken). Ergebnis je Modul: Fan-out (nutzt n Module), Fan-in (wird von n Modulen genutzt),
Instabilität I = Fan-out / (Fan-in + Fan-out) nach R. C. Martin, Teilnahme an Zyklen.

Operationalisierung für ISO/IEC 25023 MMo-1-G (Kopplung von Komponenten), Festlegung der Gruppe:
  X = A / B, B = Anzahl Module, A = Module, die in keinem Abhängigkeitszyklus liegen UND Fan-out <= FANOUT_MAX haben.

Aufruf: kopplung.py <app-ordner> <ausgabe.json> <fanout-max> <ordner-oder-datei>...
"""
import json
import os
import re
import sys

app, dst, fan_max = sys.argv[1], sys.argv[2], int(sys.argv[3])
roots = sys.argv[4:]
EXT = (".py", ".ts", ".tsx")

files = []
for r in roots:
    p = os.path.join(app, r)
    if os.path.isfile(p):
        files.append(os.path.relpath(p, app))
    for d, _, fs in os.walk(p):
        files += [os.path.relpath(os.path.join(d, f), app) for f in fs if f.endswith(EXT)]
files = sorted({f for f in files if not f.endswith(".d.ts")})
known = set(files)


def resolve_ts(src, spec):
    if not spec.startswith("."):
        return None
    base = os.path.normpath(os.path.join(os.path.dirname(src), spec))
    for cand in (base, base + ".ts", base + ".tsx", os.path.join(base, "index.ts"), os.path.join(base, "index.tsx")):
        if cand in known:
            return cand
    return None


def resolve_py(src, mod, level):
    if level:
        base = os.path.dirname(src)
        for _ in range(level - 1):
            base = os.path.dirname(base)
        parts = [base] + (mod.split(".") if mod else [])
    else:
        parts = mod.split(".")
    path = os.path.join(*parts) if parts else ""
    for cand in (path + ".py", os.path.join(path, "__init__.py")):
        if cand in known:
            return cand
    return None


deps = {f: set() for f in files}
for f in files:
    text = open(os.path.join(app, f), encoding="utf-8").read()
    if f.endswith(".py"):
        for m in re.finditer(r"^\s*from\s+(\.*)([\w.]*)\s+import\s+(\([^)]*\)|[\w, ]+)", text, re.M):
            level, mod = len(m.group(1)), m.group(2)
            t = resolve_py(f, mod, level)
            if t is None and not mod:  # from . import x
                for name in m.group(3).strip("()").split(","):
                    t2 = resolve_py(f, name.strip(), level)
                    if t2 and t2 != f:
                        deps[f].add(t2)
            if t and t != f and not t.endswith("__init__.py"):
                deps[f].add(t)
        for m in re.finditer(r"^\s*import\s+([\w.]+)", text, re.M):
            t = resolve_py(f, m.group(1), 0)
            if t and t != f and not t.endswith("__init__.py"):
                deps[f].add(t)
    else:
        for m in re.finditer(r"""(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]""", text, re.M):
            t = resolve_ts(f, m.group(1) or m.group(2) or m.group(3))
            if t and t != f:
                deps[f].add(t)

# Zyklen über starke Zusammenhangskomponenten (Tarjan)
index, low, stack, on, sccs, counter = {}, {}, [], set(), [], [0]


def strong(v):
    index[v] = low[v] = counter[0]
    counter[0] += 1
    stack.append(v)
    on.add(v)
    for w in deps[v]:
        if w not in index:
            strong(w)
            low[v] = min(low[v], low[w])
        elif w in on:
            low[v] = min(low[v], index[w])
    if low[v] == index[v]:
        comp = []
        while True:
            w = stack.pop()
            on.discard(w)
            comp.append(w)
            if w == v:
                break
        sccs.append(comp)


for v in files:
    if v not in index:
        strong(v)
in_cycle = {v for c in sccs if len(c) > 1 for v in c}

fan_in = {f: 0 for f in files}
for f, ds in deps.items():
    for t in ds:
        fan_in[t] += 1
rows = []
for f in files:
    fo, fi = len(deps[f]), fan_in[f]
    rows.append({"modul": f, "fan_out": fo, "fan_in": fi,
                 "instabilitaet": round(fo / (fo + fi), 2) if fo + fi else 0.0,
                 "im_zyklus": f in in_cycle, "nutzt": sorted(deps[f])})
a = sum(1 for r in rows if not r["im_zyklus"] and r["fan_out"] <= fan_max)
res = {"module": len(rows), "abhaengigkeiten": sum(len(d) for d in deps.values()),
       "module_im_zyklus": len(in_cycle), "zyklen": [sorted(c) for c in sccs if len(c) > 1],
       "fan_out_max": fan_max, "mmo1_x": round(a / len(rows), 3) if rows else None,
       "fan_out_mittel": round(sum(r["fan_out"] for r in rows) / len(rows), 2) if rows else None,
       "details": rows}
json.dump(res, open(dst, "w"), indent=2, ensure_ascii=False)
print(f"Kopplung: {res['module']} Module, {res['abhaengigkeiten']} Abhängigkeiten, "
      f"{res['module_im_zyklus']} im Zyklus, MMo-1-G X = {res['mmo1_x']}")
