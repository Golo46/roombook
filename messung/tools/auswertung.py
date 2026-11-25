#!/usr/bin/env python3
"""Fasst die Rohdaten einer Messung zu Kennzahlen zusammen.
Aufruf: auswertung.py <ergebnis-ordner> <cc-schwellwert> <nfa04-limit-ms>
Schreibt kennzahlen.json und zusammenfassung.md in den Ergebnisordner.
Fehlt eine Quelle (Stufe nicht gelaufen), bleibt die Kennzahl leer."""
import csv
import glob
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

out, cc_limit, nfa_limit = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
k = {}


def q(path):
    p = os.path.join(out, path)
    return p if os.path.exists(p) else None


def strip_ns(root):
    for el in root.iter():
        if "}" in el.tag:
            el.tag = el.tag.split("}", 1)[1]
    return root


# --- Größe ---------------------------------------------------------------------
src = os.path.join(out, "work", "src", "main", "java")
if os.path.isdir(src):
    loc = files = 0
    for f in glob.glob(os.path.join(src, "**", "*.java"), recursive=True):
        files += 1
        loc += sum(1 for line in open(f, encoding="utf-8", errors="ignore")
                   if line.strip() and not line.strip().startswith(("//", "*", "/*")))
    k["groesse_dateien"] = files
    k["groesse_loc"] = loc

# --- Tests + Abdeckung -----------------------------------------------------------
reports = glob.glob(os.path.join(out, "surefire", "*.xml"))
if reports:
    t = f = 0
    for r in reports:
        root = ET.parse(r).getroot()
        t += int(root.get("tests", 0))
        f += int(root.get("failures", 0)) + int(root.get("errors", 0))
    k["tests_anzahl"], k["tests_fehlgeschlagen"] = t, f
if q("jacoco.csv"):
    s = {"LINE_MISSED": 0, "LINE_COVERED": 0, "BRANCH_MISSED": 0, "BRANCH_COVERED": 0}
    for row in csv.DictReader(open(q("jacoco.csv"))):
        for key in s:
            s[key] += int(row[key])
    lines = s["LINE_MISSED"] + s["LINE_COVERED"]
    br = s["BRANCH_MISSED"] + s["BRANCH_COVERED"]
    k["abdeckung_zeilen_pct"] = round(100 * s["LINE_COVERED"] / lines, 1) if lines else None
    k["abdeckung_zweige_pct"] = round(100 * s["BRANCH_COVERED"] / br, 1) if br else None

# --- PMD -----------------------------------------------------------------------
if q("pmd.xml"):
    root = strip_ns(ET.parse(q("pmd.xml")).getroot())
    cc, cog, regeln = [], [], {}
    for v in root.iter("violation"):
        rule, ruleset, msg = v.get("rule"), v.get("ruleset"), (v.text or "").strip()
        m = re.search(r"The (?:method|constructor) .* has a cyclomatic complexity of (\d+)", msg)
        if rule == "CyclomaticComplexity":
            if m:
                cc.append(int(m.group(1)))
            continue
        if rule == "CognitiveComplexity":
            m = re.search(r"cognitive complexity of (\d+)", msg)
            if m:
                cog.append(int(m.group(1)))
            continue
        regeln.setdefault(ruleset, {}).setdefault(rule, 0)
        regeln[ruleset][rule] += 1
    if cc:
        k["methoden_anzahl"] = len(cc)
        k["cc_mittel"] = round(sum(cc) / len(cc), 2)
        k["cc_max"] = max(cc)
        k[f"cc_anteil_methoden_le_{cc_limit}_pct"] = round(100 * sum(1 for c in cc if c <= cc_limit) / len(cc), 1)
    if cog:
        k["kognitiv_mittel"] = round(sum(cog) / len(cog), 2)
        k["kognitiv_max"] = max(cog)
    for rs, rules in regeln.items():
        key = "pmd_" + re.sub(r"\W+", "_", rs.lower()).strip("_")
        k[key] = sum(rules.values())
    k["pmd_godclass"] = regeln.get("Design", {}).get("GodClass", 0)
    k["pmd_kopplung_cbo"] = regeln.get("Design", {}).get("CouplingBetweenObjects", 0)
    if k.get("groesse_loc"):
        gesamt = sum(sum(r.values()) for r in regeln.values())
        k["pmd_verstoesse_gesamt"] = gesamt
        k["pmd_verstoesse_pro_kloc"] = round(1000 * gesamt / k["groesse_loc"], 1)
    k["_pmd_regeln"] = regeln

# --- Duplikate -----------------------------------------------------------------
if q("cpd.xml"):
    root = strip_ns(ET.parse(q("cpd.xml")).getroot())
    dup = 0
    blocks = 0
    for d in root.iter("duplication"):
        blocks += 1
        dup += int(d.get("lines", 0)) * (len(d.findall("file")) - 1)
    k["duplikate_bloecke"] = blocks
    k["duplikate_zeilen"] = dup
    if k.get("groesse_loc"):
        k["duplikate_anteil_pct"] = round(100 * dup / k["groesse_loc"], 1)

# --- Abhängigkeiten --------------------------------------------------------------
if q("osv.json"):
    o = json.load(open(q("osv.json")))
    k["abh_pakete"] = o["pakete_geprueft"]
    k["abh_mit_schwachstellen"] = o["pakete_mit_schwachstellen"]
    k["abh_schwachstellen_ids"] = sum(len(t["schwachstellen"]) for t in o["treffer"])

# --- ZAP ------------------------------------------------------------------------
if q("zap/zap.json"):
    z = json.load(open(q("zap/zap.json")))
    risk = {"3": "hoch", "2": "mittel", "1": "niedrig", "0": "info"}
    cnt = {v: 0 for v in risk.values()}
    namen = []
    for site in z.get("site", []):
        for a in site.get("alerts", []):
            cnt[risk[str(a["riskcode"])]] += 1
            namen.append(f'{risk[str(a["riskcode"])]}: {a["name"]}')
    for r, n in cnt.items():
        k[f"zap_warnungen_{r}"] = n
    k["_zap_warnungen"] = sorted(namen)

# --- Lasttest --------------------------------------------------------------------
if q("k6-summary.json"):
    m = json.load(open(q("k6-summary.json")))["metrics"]
    for name in ("suche", "buchung"):
        d = m.get(f"http_req_duration{{name:{name}}}")
        if d:
            k[f"nfa04_{name}_p95_ms"] = round(d["p(95)"], 1)
            k[f"nfa04_{name}_mittel_ms"] = round(d["avg"], 1)
            k[f"nfa04_{name}_max_ms"] = round(d["max"], 1)
            k[f"nfa04_{name}_erfuellt"] = d["p(95)"] < nfa_limit
    if "http_req_failed" in m:
        k["nfa04_fehlerquote_pct"] = round(100 * m["http_req_failed"].get("value", m["http_req_failed"].get("rate", 0)), 2)
    if "http_reqs" in m:
        k["nfa04_anfragen"] = m["http_reqs"]["count"]

# --- SonarQube (optional) ---------------------------------------------------------
if q("sonar-measures.json"):
    try:
        for me in json.load(open(q("sonar-measures.json")))["component"]["measures"]:
            k["sonar_" + me["metric"]] = me.get("value")
    except (KeyError, json.JSONDecodeError):
        pass

# --- Funktionale Eignung (manuell, optional) ----------------------------------------
# ak-ergebnis.csv: Spalten AK;Ergebnis  (Ergebnis: E, T, N oder A)
if q("ak-ergebnis.csv"):
    erg = [r["Ergebnis"].strip().upper() for r in csv.DictReader(open(q("ak-ergebnis.csv")), delimiter=";")]
    for code in "ETNA":
        k[f"ak_{code}"] = erg.count(code)
    k["ak_gesamt"] = len(erg)
    k["ak_erfuellungsgrad_pct"] = round(100 * (erg.count("E") + 0.5 * erg.count("T")) / len(erg), 1) if erg else None

json.dump(k, open(os.path.join(out, "kennzahlen.json"), "w"), indent=2, ensure_ascii=False)

# --- Markdown ----------------------------------------------------------------------
meta = dict(line.strip().split("=", 1) for line in open(os.path.join(out, "meta.txt")) if "=" in line)
md = [f"# Messung `{meta.get('label')}`", "",
      f"- Datum: {meta.get('datum')}",
      f"- App-Commit: `{meta.get('app_commit')}` · Messaufbau-Commit: `{meta.get('messung_commit')}`",
      f"- Adapter: `{meta.get('adapter')}`", "",
      "| Kennzahl | Wert |", "|---|---|"]
for key, val in k.items():
    if not key.startswith("_"):
        md.append(f"| `{key}` | {val} |")
if k.get("_zap_warnungen"):
    md += ["", "## ZAP-Warnungen", ""] + [f"- {n}" for n in k["_zap_warnungen"]]
if k.get("_pmd_regeln"):
    md += ["", "## PMD-Verstöße nach Regel", "", "| Kategorie | Regel | Anzahl |", "|---|---|---|"]
    for rs, rules in sorted(k["_pmd_regeln"].items()):
        for r, n in sorted(rules.items(), key=lambda x: -x[1]):
            md.append(f"| {rs} | {r} | {n} |")
open(os.path.join(out, "zusammenfassung.md"), "w").write("\n".join(md) + "\n")
print("\n".join(md[:40]))
