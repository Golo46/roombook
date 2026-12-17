#!/usr/bin/env python3
"""Vorher-Nachher-Tabelle der 11 Maße + Zusatzkennzahlen für den Abschlussbericht (Phase 3), KI-unterstützt: Claude.

Aufruf: messung/tools/abschluss.py <vorher-ordner> <nachher-ordner> [<nachher-ordner> ...]
Mehrere Nachher-Läufe (E-015): Median, dahinter Spannweite [min–max], sobald die Läufe abweichen.
"""
import json
import os
import statistics
import sys

ACTIONS = ["auswertung", "eigene", "eigene_entwuerfe", "einreichen", "freigeben", "genehmigen", "postfach_bh",
           "postfach_vg"]

MEASURES = [  # (Merkmal, Maß, Funktion über kennzahlen.json, Ziel, Format)
    ("Funktionale Eignung", "FCp-1-G Vollständigkeit (AK)", lambda k: k["iso_fcp_1_g_x"], "≥ 0,95", "{:.3f}"),
    ("Funktionale Eignung", "FCr-1-G Korrektheit", lambda k: k["iso_fcr_1_g_x"], "1,0", "{:.3f}"),
    ("Sicherheit", "SCo-1-G Zugriffskontrolle", lambda k: k["iso_sco_1_g_x"], "1,0", "{:.3f}"),
    ("Sicherheit", "SAu-1-G Authentifizierung", lambda k: k["iso_sau_1_g_x"], "1,0", "{:.3f}"),
    ("Sicherheit", "SAc-1-G Nachvollziehbarkeit", lambda k: k["iso_sac_1_g_x"], "1,0", "{:.3f}"),
    ("Wartbarkeit", "MMo-1-G Kopplung", lambda k: k["kopplung_mmo1_x"], "≥ 0,9", "{:.3f}"),
    ("Wartbarkeit", "MMo-2-S Komplexität (CCN ≤ 10)", lambda k: k["komplexitaet_gesamt_anteil_ok_pct"] / 100,
     "≥ 0,95, keine > 20", "{:.3f}"),
    ("Wartbarkeit", "MRe-2-S Codierregeln", lambda k: k["regeln_module_ohne_verstoss_pct"] / 100, "≥ 0,9", "{:.3f}"),
    ("Leistungseffizienz", "PTb-1 mittlere Antwortzeit (ms, max. über Vorgänge)",
     lambda k: max(k[f"nfa04_{a}_mittel_ms"] for a in ACTIONS), "< 500", "{:.1f}"),
    ("Leistungseffizienz", "PTb-2 Anteil < 1 s (%)", lambda k: k["nfa04_unter_limit_gesamt_pct"], "100", "{:.1f}"),
    ("Leistungseffizienz", "PTb-5 Durchsatz (Anfragen/s)", lambda k: k["nfa04_durchsatz_req_s"], "dokumentieren", "{:.1f}"),
]

EXTRA = [
    ("SQL-Funktionen CCN ≤ 10 (%)", "komplexitaet_sql_anteil_ok_pct"), ("SQL CCN max", "komplexitaet_sql_ccn_max"),
    ("Python-Funktionen CCN ≤ 10 (%)", "komplexitaet_python_anteil_ok_pct"),
    ("Python CCN max", "komplexitaet_python_ccn_max"),
    ("TypeScript-Funktionen CCN ≤ 10 (%)", "komplexitaet_typescript_anteil_ok_pct"),
    ("TypeScript CCN max", "komplexitaet_typescript_ccn_max"), ("Module", "kopplung_module"),
    ("Ruff-Verstöße", "regeln_python_verstoesse"), ("ESLint-Verstöße", "regeln_typescript_verstoesse"),
    ("Duplikate (%)", "duplikate_anteil_pct"), ("Codezeilen gesamt", "groesse_loc"),
    ("Python-Tests", "tests_python_anzahl"), ("Frontend-Tests", "tests_frontend_anzahl"),
    ("Python-Abdeckung Zeilen (%)", "abdeckung_python_zeilen_pct"),
    ("Python-Abdeckung Zweige (%)", "abdeckung_python_zweige_pct"),
    ("Frontend-Abdeckung Zeilen (%)", "abdeckung_frontend_zeilen_pct"),
    ("Lasttest Fehlerquote (%)", "nfa04_fehlerquote_pct"), ("Lasttest max. Antwortzeit (ms)", None),
    ("Abhängigkeiten mit Schwachstelle (OSV)", "abh_mit_schwachstellen"), ("Bandit hoch/mittel", None),
    ("ZAP hoch / mittel / niedrig", None),
]


def load(folder):
    with open(os.path.join(folder, "kennzahlen.json"), encoding="utf-8") as file:
        return json.load(file)


def extra_value(k, label, key):
    if key:
        return k.get(key)
    if label.startswith("Lasttest max"):
        return max(k[f"nfa04_{a}_max_ms"] for a in ACTIONS)
    if label.startswith("Bandit"):
        return f"{k['bandit_high']}/{k['bandit_medium']}"
    return f"{k['zap_warnungen_hoch']} / {k['zap_warnungen_mittel']} / {k['zap_warnungen_niedrig']}"


def summary(values, fmt="{}"):
    if not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in values):
        return " · ".join(dict.fromkeys(str(v) for v in values))
    middle = statistics.median(values)
    text = fmt.format(middle) if fmt != "{}" else f"{middle:g}"
    if min(values) != max(values):
        low, high = (fmt.format(v) if fmt != "{}" else f"{v:g}" for v in (min(values), max(values)))
        text += f" [{low}–{high}]"
    return text


def german(text):
    return text.replace(".", ",") if any(c.isdigit() for c in text) else text


def main():
    before, after = load(sys.argv[1]), [load(folder) for folder in sys.argv[2:]]
    names = ", ".join(os.path.basename(folder.rstrip("/")) for folder in sys.argv[2:])
    print(f"Vorher: `{os.path.basename(sys.argv[1].rstrip('/'))}` · Nachher: `{names}`"
          + (" (Median [Spannweite])" if len(after) > 1 else "") + "\n")
    print("| Merkmal | Maß | Ziel | vorher | nachher |\n|---|---|---|---|---|")
    for feature, measure, value, target, fmt in MEASURES:
        print(f"| {feature} | {measure} | {target} | {german(fmt.format(value(before)))} | "
              f"{german(summary([value(k) for k in after], fmt))} |")
    print("\n| Zusatzkennzahl | vorher | nachher |\n|---|---|---|")
    for label, key in EXTRA:
        print(f"| {label} | {german(summary([extra_value(before, label, key)]))} | "
              f"{german(summary([extra_value(k, label, key) for k in after]))} |")


if __name__ == "__main__":
    main()
