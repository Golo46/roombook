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
    if "pakete_mit_schwachstellen_laufzeit" in o:
        k["abh_mit_schwachstellen_laufzeit"] = o["pakete_mit_schwachstellen_laufzeit"]
    k["_osv_treffer"] = [f'{t["paket"]} {t["version"]}: {", ".join(t["schwachstellen"])}' for t in o["treffer"]]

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

# --- Lasttest (k6, generisch über alle Vorgänge mit Tag name, ohne login) ------------
if q("k6-summary.json"):
    m = json.load(open(q("k6-summary.json")))["metrics"]
    namen = sorted({key.split("{name:", 1)[1].rstrip("}") for key in m if key.startswith("http_req_duration{name:")})
    alle_ok = True
    for name in namen:
        if name == "login":
            continue
        d = m[f"http_req_duration{{name:{name}}}"]
        if not d.get("count", 1) and not d.get("max"):
            continue
        k[f"nfa04_{name}_mittel_ms"] = round(d["avg"], 1)
        k[f"nfa04_{name}_p95_ms"] = round(d["p(95)"], 1)
        k[f"nfa04_{name}_max_ms"] = round(d["max"], 1)
        u = m.get(f"unter_limit{{name:{name}}}")
        if u is not None:
            k[f"nfa04_{name}_unter_limit_pct"] = round(100 * u.get("value", u.get("rate", 0)), 1)
        n = m.get(f"http_reqs{{name:{name}}}")
        if n is not None:
            k[f"nfa04_{name}_anfragen"] = n["count"]
        anzahl = n["count"] if n is not None else None
        if anzahl == 0:
            k[f"nfa04_{name}_erfuellt"] = None  # Vorgang nicht ausgeführt -> keine Aussage
            continue
        k[f"nfa04_{name}_erfuellt"] = d["max"] < nfa_limit
        alle_ok = alle_ok and d["max"] < nfa_limit
    if "http_req_failed" in m:
        k["nfa04_fehlerquote_pct"] = round(100 * m["http_req_failed"].get("value", m["http_req_failed"].get("rate", 0)), 2)
    if "http_reqs" in m:
        k["nfa04_anfragen"] = m["http_reqs"]["count"]
        k["nfa04_durchsatz_req_s"] = round(m["http_reqs"]["rate"], 1)
    if "unter_limit" in m:
        k["nfa04_unter_limit_gesamt_pct"] = round(100 * m["unter_limit"].get("value", m["unter_limit"].get("rate", 0)), 1)
    if "fachlich_abgelehnt" in m:
        k["nfa04_fachlich_abgelehnt_409"] = m["fachlich_abgelehnt"]["count"]
    k["nfa04_alle_vorgaenge_max_unter_limit"] = alle_ok
    # Messung nur gültig, wenn (fast) alle Anfragen fachlich erfolgreich waren
    fq = k.get("nfa04_fehlerquote_pct")
    chk = m.get("checks", {})
    chk_rate = chk.get("value", chk.get("rate"))
    k["nfa04_checks_ok_pct"] = round(100 * chk_rate, 1) if chk_rate is not None else None
    k["nfa04_messung_gueltig"] = (fq is not None and fq <= 1.0) and (chk_rate is None or chk_rate >= 0.99)

# --- SonarQube (optional) ---------------------------------------------------------
if q("sonar-measures.json"):
    try:
        for me in json.load(open(q("sonar-measures.json")))["component"]["measures"]:
            k["sonar_" + me["metric"]] = me.get("value")
    except (KeyError, json.JSONDecodeError):
        pass

# ================= Python / TypeScript / SQL (Adapter expenseflow) =================
SPRACHE = {".py": "python", ".ts": "typescript", ".tsx": "typescript"}

# --- Größe + Komplexität (lizard) ----------------------------------------------------
fn_ccn = []  # (sprache, ccn)
if q("lizard.csv"):
    nloc = {}
    for row in csv.reader(open(q("lizard.csv"), encoding="utf-8")):
        if len(row) < 11:
            continue
        ext = os.path.splitext(row[6])[1]
        fn_ccn.append((SPRACHE.get(ext, ext), int(row[1]), f"{row[6]}:{row[7]}"))
    for spr in sorted({x[0] for x in fn_ccn}):
        werte = [c for s2, c, _ in fn_ccn if s2 == spr]
        k[f"komplexitaet_{spr}_funktionen"] = len(werte)
        k[f"komplexitaet_{spr}_ccn_mittel"] = round(sum(werte) / len(werte), 2)
        k[f"komplexitaet_{spr}_ccn_max"] = max(werte)
        k[f"komplexitaet_{spr}_anteil_ok_pct"] = round(100 * sum(1 for c in werte if c <= cc_limit) / len(werte), 1)
sqlk = json.load(open(q("sql-komplexitaet.json"))) if q("sql-komplexitaet.json") else None
if sqlk:
    k["komplexitaet_sql_funktionen"] = sqlk["funktionen"]
    k["komplexitaet_sql_ccn_mittel"] = sqlk["ccn_mittel"]
    k["komplexitaet_sql_ccn_max"] = sqlk["ccn_max"]
    k["komplexitaet_sql_anteil_ok_pct"] = sqlk["anteil_ccn_ok_pct"]
    fn_ccn += [("sql", r["ccn"], f'{r["datei"]}:{r["funktion"]}') for r in sqlk["details"]]
if fn_ccn:
    k["komplexitaet_gesamt_funktionen"] = len(fn_ccn)
    k["komplexitaet_gesamt_anteil_ok_pct"] = round(100 * sum(1 for x in fn_ccn if x[1] <= cc_limit) / len(fn_ccn), 1)
    k["_komplexitaet_top"] = sorted(fn_ccn, key=lambda x: -x[1])[:10]

# Größe (NLOC) je Sprache aus lizard-Dateisummen ist nicht in der CSV; daher Zeilen ohne Leer-/Kommentarzeilen zählen
work = os.path.join(out, "work")
if q("lizard.csv") and os.path.isdir(work):
    files = sorted({row[6] for row in csv.reader(open(q("lizard.csv"), encoding="utf-8")) if len(row) >= 11})
    groesse = {}
    # alle Quelldateien der analysierten Ordner (auch ohne Funktionen) zählen
    seen = set()
    for f in files:
        top = f.split("/")[0]
        base = os.path.join(work, top)
        cands = [base] if os.path.isfile(base) else [os.path.join(d, x) for d, _, xs in os.walk(base) for x in xs]
        for c in cands:
            ext = os.path.splitext(c)[1]
            if ext in SPRACHE and c not in seen and not c.endswith(".d.ts"):
                seen.add(c)
                n = sum(1 for line in open(c, encoding="utf-8", errors="ignore")
                        if line.strip() and not line.strip().startswith(("#", "//", "*", "/*")))
                groesse[SPRACHE[ext]] = groesse.get(SPRACHE[ext], 0) + n
    for spr, n in sorted(groesse.items()):
        k[f"groesse_{spr}_loc"] = n
    if sqlk:
        k["groesse_sql_loc"] = sqlk["nloc"]
    k["groesse_loc"] = sum(groesse.values()) + (sqlk["nloc"] if sqlk else 0)
    k["groesse_dateien"] = len(seen)

# --- Kopplung ----------------------------------------------------------------------
if q("kopplung.json"):
    kp = json.load(open(q("kopplung.json")))
    k["kopplung_module"] = kp["module"]
    k["kopplung_abhaengigkeiten"] = kp["abhaengigkeiten"]
    k["kopplung_fan_out_mittel"] = kp["fan_out_mittel"]
    k["kopplung_module_im_zyklus"] = kp["module_im_zyklus"]
    k["kopplung_mmo1_x"] = kp["mmo1_x"]

# --- Tests + Abdeckung --------------------------------------------------------------
if q("py-test.log"):
    t = open(q("py-test.log"), encoding="utf-8", errors="ignore").read()
    m = re.search(r"Ran (\d+) tests?", t)
    f = re.search(r"FAILED \(([^)]*)\)", t)
    fehl = sum(int(x) for x in re.findall(r"(?:failures|errors)=(\d+)", f.group(1))) if f else 0
    k["tests_python_anzahl"] = int(m.group(1)) if m else 0
    k["tests_python_fehlgeschlagen"] = fehl
if q("fe-test.log"):
    t = open(q("fe-test.log"), encoding="utf-8", errors="ignore").read()
    m = re.search(r"tests (\d+)", t)
    f = re.search(r"fail (\d+)", t)
    k["tests_frontend_anzahl"] = int(m.group(1)) if m else 0
    k["tests_frontend_fehlgeschlagen"] = int(f.group(1)) if f else 0
if q("sql-test.result"):
    k["tests_sql_suite_ok"] = open(q("sql-test.result")).read().strip() == "ok"
if q("py-coverage.json"):
    tot = json.load(open(q("py-coverage.json")))["totals"]
    k["abdeckung_python_zeilen_pct"] = round(100 * tot["covered_lines"] / tot["num_statements"], 1) if tot["num_statements"] else None
    if tot.get("num_branches"):
        k["abdeckung_python_zweige_pct"] = round(100 * tot["covered_branches"] / tot["num_branches"], 1)
if q("fe-lcov.info"):
    lf = lh = 0
    for line in open(q("fe-lcov.info")):
        if line.startswith("LF:"):
            lf += int(line[3:])
        elif line.startswith("LH:"):
            lh += int(line[3:])
    k["abdeckung_frontend_zeilen_pct"] = round(100 * lh / lf, 1) if lf else None

# --- Codierregeln (MRe-2-S: Anteil Module ohne Verstoß) -------------------------------
mod_gesamt = mod_ok = verst = 0
if q("ruff.json"):
    try:
        r = json.load(open(q("ruff.json")))
    except json.JSONDecodeError:
        r = []
    k["regeln_python_verstoesse"] = len(r)
    k["_ruff_regeln"] = {}
    for x in r:
        k["_ruff_regeln"][x["code"]] = k["_ruff_regeln"].get(x["code"], 0) + 1
    verst += len(r)
    py_files = {f for f in (os.path.relpath(c, work) for c in (seen if os.path.isdir(work) and q("lizard.csv") else [])) if f.endswith(".py")}
    bad = {os.path.relpath(x["filename"], work) if os.path.isabs(x["filename"]) else x["filename"] for x in r}
    mod_gesamt += len(py_files)
    mod_ok += len(py_files - bad)
if q("eslint.json"):
    try:
        e = json.load(open(q("eslint.json")))
    except json.JSONDecodeError:
        e = []
    k["regeln_typescript_verstoesse"] = sum(len(f["messages"]) for f in e)
    verst += k["regeln_typescript_verstoesse"]
    mod_gesamt += len(e)
    mod_ok += sum(1 for f in e if not f["messages"])
if mod_gesamt:
    k["regeln_module_ohne_verstoss_pct"] = round(100 * mod_ok / mod_gesamt, 1)
    if k.get("groesse_loc"):
        k["regeln_verstoesse_pro_kloc"] = round(1000 * verst / (k["groesse_loc"] - k.get("groesse_sql_loc", 0)), 2)

# --- Duplikate (jscpd) -----------------------------------------------------------------
if q("jscpd/jscpd-report.json"):
    tot = json.load(open(q("jscpd/jscpd-report.json")))["statistics"]["total"]
    k["duplikate_bloecke"] = tot["clones"]
    k["duplikate_zeilen"] = tot["duplicatedLines"]
    k["duplikate_anteil_pct"] = round(tot["percentage"], 1)

# --- Bandit ------------------------------------------------------------------------
if q("bandit.json"):
    try:
        b = json.load(open(q("bandit.json")))["results"]
    except (json.JSONDecodeError, KeyError):
        b = []
    for sev in ("HIGH", "MEDIUM", "LOW"):
        k[f"bandit_{sev.lower()}"] = sum(1 for x in b if x["issue_severity"] == sev)

# --- Funktionale Eignung (manuell, optional) ----------------------------------------
# ak-ergebnis.csv: Spalten AK;Ergebnis  (Ergebnis: E, T, N oder A)
if q("ak-ergebnis.csv"):
    alle = [r["Ergebnis"].strip().upper() for r in csv.DictReader(open(q("ak-ergebnis.csv"), encoding="utf-8"), delimiter=";")]
    erg = [e for e in alle if e]  # leere Zeilen = noch offen, zählen nicht in den Erfüllungsgrad
    for code in "ETNA":
        k[f"ak_{code}"] = erg.count(code)
    k["ak_offen"] = len(alle) - len(erg)
    k["ak_gesamt"] = len(erg)
    k["ak_erfuellungsgrad_pct"] = round(100 * (erg.count("E") + 0.5 * erg.count("T")) / len(erg), 1) if erg else None

# --- weitere ISO-25023-Maße aus der automatisierten Abnahmeprüfung (FCr-1-G, SCo-1-G, SAu-1-G, SAc-1-G) ---
if q("ak-masse.json"):
    for m, v in json.load(open(q("ak-masse.json"), encoding="utf-8")).items():
        key = m.lower().replace("-", "_")
        k[f"iso_{key}_x"] = v.get("X")
        k[f"iso_{key}_b"] = v.get("B")
        if v.get("nicht_ok"):
            k[f"_iso_{key}_nicht_ok"] = v["nicht_ok"]
if k.get("ak_erfuellungsgrad_pct") is not None:
    k["iso_fcp_1_g_x"] = round(k["ak_erfuellungsgrad_pct"] / 100, 3)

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
for key in sorted(x for x in k if x.startswith("_iso_") and x.endswith("_nicht_ok")):
    md += ["", f"## {key[5:-8].upper().replace('_', '-')}: nicht erfüllte Prüfpunkte", ""] + [f"- {n}" for n in k[key]]
if k.get("_osv_treffer"):
    md += ["", "## Abhängigkeiten mit bekannten Schwachstellen (OSV)", ""] + [f"- {n}" for n in k["_osv_treffer"]]
if k.get("_komplexitaet_top"):
    md += ["", "## Komplexeste Funktionen (CCN)", "", "| Sprache | Funktion | CCN |", "|---|---|---|"] + \
          [f"| {sp} | `{n}` | {c} |" for sp, c, n in k["_komplexitaet_top"]]
if k.get("_ruff_regeln"):
    md += ["", "## Ruff-Verstöße nach Regel", ""] + [f"- {r}: {n}" for r, n in sorted(k["_ruff_regeln"].items(), key=lambda x: -x[1])]
if k.get("_pmd_regeln"):
    md += ["", "## PMD-Verstöße nach Regel", "", "| Kategorie | Regel | Anzahl |", "|---|---|---|"]
    for rs, rules in sorted(k["_pmd_regeln"].items()):
        for r, n in sorted(rules.items(), key=lambda x: -x[1]):
            md.append(f"| {rs} | {r} | {n} |")
open(os.path.join(out, "zusammenfassung.md"), "w").write("\n".join(md) + "\n")
print("\n".join(md[:40]))
