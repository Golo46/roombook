#!/usr/bin/env python3
"""Zyklomatische Komplexität (Näherung) der SQL/PL-pgSQL-Funktionen einer Anwendung.

Warum: Bei ExpenseFlow liegt ein großer Teil der Fachlogik in Datenbankfunktionen (RPCs). Werkzeuge wie
lizard/PMD erfassen PL/pgSQL nicht. Ohne diese Messung fehlte ein Großteil des Codes in der Wartbarkeit.

Verfahren (bewusst einfach und deterministisch, damit Vorher/Nachher identisch gemessen wird):
- Alle *.sql-Dateien des Migrationsordners in Dateinamen-Reihenfolge lesen.
- Jede `create [or replace] function|procedure` erfassen. Bei mehrfacher Definition zählt die LETZTE
  (= Stand nach allen Migrationen). Schlüssel: Funktionsname ohne Schema + Parameterliste.
- `drop function|procedure [if exists] name(typen)` entfernt die Funktion wieder (Abgleich über Name und
  Parametertypen), damit auch gelöschte Funktionen dem Stand nach allen Migrationen entsprechen.
  (Ergänzt 17.12.2026 für das Reengineering; auf der Baseline ohne Wirkung, da sie kein DROP enthält.)
- Kommentare und String-Literale entfernen.
- CC = 1 + Anzahl Entscheidungspunkte: IF, ELSIF, WHEN (CASE und EXCEPTION), WHILE, FOR, FOREACH.
  `END IF`, `IF EXISTS`/`IF NOT EXISTS` in DDL werden nicht gezählt. AND/OR werden nicht gezählt
  (entspricht der klassischen McCabe-Zählung ohne Bedingungsoperatoren).
- NLOC = nicht-leere Zeilen ohne reine Kommentarzeilen im Funktionsrumpf.

Aufruf: sql_komplexitaet.py <migrationsordner> <ausgabe.json> [cc-schwellwert]
"""
import glob
import json
import os
import re
import sys

src, dst = sys.argv[1], sys.argv[2]
limit = int(sys.argv[3]) if len(sys.argv) > 3 else 10

HEAD = re.compile(r"create\s+(?:or\s+replace\s+)?(function|procedure)\s+([\w.\"]+)\s*\(", re.I)
DROP = re.compile(r"drop\s+(?:function|procedure)\s+(?:if\s+exists\s+)?([\w.\"]+)\s*\(([^)]*)\)", re.I)
DOLLAR = re.compile(r"\$(\w*)\$")


def strip(body: str) -> str:
    body = re.sub(r"/\*.*?\*/", " ", body, flags=re.S)
    body = re.sub(r"--[^\n]*", " ", body)
    body = re.sub(r"'(?:[^']|'')*'", "''", body)
    return body


def params_end(text: str, start: int) -> int:
    depth = 0
    for i in range(start, len(text)):
        if text[i] == "(":
            depth += 1
        elif text[i] == ")":
            depth -= 1
            if depth == 0:
                return i
    return len(text)


def decisions(code: str) -> int:
    c = code.lower()
    c = re.sub(r"\bend\s+if\b", " ", c)
    c = re.sub(r"\bif\s+(not\s+)?exists\b(?!\s*\()", " ", c)  # DDL-Klausel, kein Zweig
    c = re.sub(r"\bend\s+loop\b", " ", c)
    n = 0
    for kw in ("if", "elsif", "when", "while", "for", "foreach"):
        n += len(re.findall(rf"\b{kw}\b", c))
    # "for update"/"for share" in SELECT ist Sperre, keine Schleife
    n -= len(re.findall(r"\bfor\s+(no\s+key\s+)?(update|share|key\s+share)\b", c))
    return n


def arg_types(params: str) -> list:
    """Parametertypen einer Definition ('p_a text default null, p_b jsonb' -> ['text', 'jsonb'])."""
    types = []
    for part in re.split(r",(?![^(]*\))", params):
        words = re.sub(r"\s+default\s.*$|\s*=.*$", "", part.strip(), flags=re.I).split()
        if words and words[0].lower() in ("in", "out", "inout", "variadic"):
            words = words[1:]
        if words:
            types.append((words[1] if len(words) > 1 else words[0]).lower())
    return types


def drop(funcs: dict, name: str, types: str) -> None:
    wanted = [t.strip().lower() for t in types.split(",") if t.strip()]
    for key in [k for k in funcs if k[0] == name.split(".")[-1].replace('"', "")]:
        if arg_types(key[1]) == wanted:
            del funcs[key]


funcs = {}
for path in sorted(glob.glob(os.path.join(src, "**", "*.sql"), recursive=True)):
    text = open(path, encoding="utf-8").read()
    drops = [(m.start(), m.group(1), m.group(2)) for m in DROP.finditer(text)
             if "--" not in text[text.rfind("\n", 0, m.start()) + 1:m.start()]]
    for m in HEAD.finditer(text):
        while drops and drops[0][0] < m.start():
            drop(funcs, *drops.pop(0)[1:])
        pe = params_end(text, m.end() - 1)
        params = re.sub(r"\s+", " ", text[m.end():pe]).strip()
        d = DOLLAR.search(text, pe)
        if not d:
            continue
        tag = d.group(0)
        end = text.find(tag, d.end())
        if end < 0:
            continue
        body = text[d.end():end]
        clean = strip(body)
        nloc = sum(1 for line in clean.splitlines() if line.strip())
        name = m.group(2).replace('"', "")
        # Schema weglassen: unqualifizierte Namen landen über search_path im App-Schema,
        # eine spätere qualifizierte Definition ersetzt dieselbe Funktion.
        key = (name.split(".")[-1], params)
        funcs[key] = {
            "funktion": name, "parameter": params, "datei": os.path.relpath(path, src),
            "zeile": text.count("\n", 0, m.start()) + 1, "nloc": nloc, "ccn": 1 + decisions(clean),
        }
    for _, name, types in drops:
        drop(funcs, name, types)

rows = sorted(funcs.values(), key=lambda r: -r["ccn"])
total = len(rows)
ok = sum(1 for r in rows if r["ccn"] <= limit)
res = {
    "funktionen": total,
    "nloc": sum(r["nloc"] for r in rows),
    "ccn_mittel": round(sum(r["ccn"] for r in rows) / total, 2) if total else None,
    "ccn_max": rows[0]["ccn"] if rows else None,
    "anteil_ccn_ok_pct": round(100 * ok / total, 1) if total else None,
    "schwellwert": limit,
    "details": rows,
}
json.dump(res, open(dst, "w"), indent=2, ensure_ascii=False)
print(f"SQL: {total} Funktionen, {res['nloc']} NLOC, CCN Ø {res['ccn_mittel']}, max {res['ccn_max']}, "
      f"{res['anteil_ccn_ok_pct']} % <= {limit}")
