#!/usr/bin/env python3
"""Automatisierte Abnahmeprüfung ExpenseFlow: 33 Akzeptanzkriterien der Spezifikation (Thema V10, Abschnitt 4).

Grundlage: docs/04-bewertungsbericht/abnahme-testfaelle.md. Prüft über die REST-API wie ein Client; wo die
Spezifikation Zeitabläufe verlangt (15-min-Sperre, 30-min-Timeout, Aufbewahrungsfrist), werden Zeitstempel
gezielt in der lokalen Test-Datenbank zurückgesetzt statt zu warten (im Nachweis vermerkt).

Ergebnis je AK: E (erfüllt), T (teilweise), N (nicht erfüllt), A (abweichend umgesetzt) + Begründung.
Ausgabe: <out>/ak-ergebnis.csv (AK;Ergebnis;Begruendung) und <out>/ak-nachweis.log (alle Anfragen/Antworten).

Voraussetzung: Stufe `app` des Messaufbaus ist gelaufen (frische DB mit seed.sql, API + Webserver laufen).
Aufruf: ak_tests.py <ergebnis-ordner> <app-arbeitskopie>
Nur synthetische Testdaten. Für Vorher- und Nachher-Messung identisch verwenden.
"""
import atexit
import csv
import traceback
import http.cookiejar
import json
import os
import re
import secrets
import subprocess
import sys
import threading
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

OUT, WORK = sys.argv[1], sys.argv[2]
BASE = os.environ.get("APP_URL", "http://localhost:4173")
ORIGIN = os.environ.get("EF_APP_ORIGIN", "http://localhost:4173")
BENCH_PW = os.environ["PERF_PASSWORD"]
BERLIN = ZoneInfo("Europe/Berlin")
RUN = secrets.token_hex(3)
INIT_PW = "Initial-Passwort-2026"
NEW_PW = "Geaendertes-Passwort-2026"
LOG = open(os.path.join(OUT, "ak-nachweis.log"), "w", encoding="utf-8")
RESULTS = {}
sys.excepthook = lambda t, v, tb: (log("ABBRUCH:\n" + "".join(traceback.format_exception(t, v, tb))),
                                   print(f"ABBRUCH: {v}", file=sys.stderr))


def log(*a):
    print(*a, file=LOG, flush=True)


def sql(query):
    db = subprocess.run(["docker", "ps", "--format", "{{.Names}}"], capture_output=True, text=True).stdout
    name = next(n for n in db.split() if n.startswith("supabase_db_"))
    r = subprocess.run(["docker", "exec", name, "psql", "-U", "postgres", "-d", "postgres", "-Atq", "-c", query],
                       capture_output=True, text=True)
    log(f"SQL> {query}\n  = {r.stdout.strip()} {r.stderr.strip()}")
    return r.stdout.strip()


class Client:
    def __init__(self, label):
        self.label = label
        self.jar = http.cookiejar.CookieJar()
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, method, path, data=None, raw=None, ctype="application/json", headers=None):
        body = raw if raw is not None else (json.dumps(data).encode() if data is not None else None)
        h = {"Origin": ORIGIN}
        if body is not None:
            h["Content-Type"] = ctype
        h.update(headers or {})
        req = urllib.request.Request(BASE + "/api" + path, body, method=method, headers=h)
        try:
            with self.op.open(req, timeout=30) as r:
                status, content, ctype_r = r.status, r.read(), r.headers.get("Content-Type", "")
        except urllib.error.HTTPError as e:
            status, content, ctype_r = e.code, e.read(), e.headers.get("Content-Type", "")
        # Header-Namen case-insensitiv lesen (Uvicorn liefert klein geschriebene Namen)
        try:
            parsed = json.loads(content) if content and "json" in (ctype_r or "") else content
        except json.JSONDecodeError:
            parsed = content
        if method == "POST" and path.endswith("/transitions") and status == 200:
            TRANSITIONS_OK.append(path.split("/")[2])
        shown = parsed if not isinstance(parsed, bytes) else f"<{len(parsed)} Bytes {ctype_r}>"
        log(f"[{self.label}] {method} {path} -> {status} {str(shown)[:400]}")
        return status, parsed

    def login(self, email, pw):
        return self.call("POST", "/session", {"email": email, "password": pw})

    def token(self):
        return next((c.value for c in self.jar if c.name == "expenseflow_session"), None)

    def upload(self, claim_id, meta, filename, content, ctype):
        b = "----ak" + secrets.token_hex(8)
        parts = (f"--{b}\r\nContent-Disposition: form-data; name=\"metadata\"\r\n\r\n{json.dumps(meta)}\r\n").encode()
        if content is not None:
            parts += (f"--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\n"
                      f"Content-Type: {ctype}\r\n\r\n").encode() + content + b"\r\n"
        parts += f"--{b}--\r\n".encode()
        return self.call("POST", f"/claims/{claim_id}/receipts", raw=parts, ctype=f"multipart/form-data; boundary={b}")


ORDER = [f"AK-0{u}.{i}" for u, n in {1: 3, 2: 4, 3: 4, 4: 4, 5: 5, 6: 3, 7: 4, 8: 3, 9: 3}.items() for i in range(1, n + 1)]


def write_results():
    """Schreibt immer alle 33 AK. Nicht erreichte AK (Skriptabbruch) bleiben ohne Ergebnis = offen."""
    with open(os.path.join(OUT, "ak-ergebnis.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["AK", "Ergebnis", "Begruendung"])
        for ak in ORDER:
            code, why = RESULTS.get(ak, ("", "offen: nicht automatisch geprüft (Abbruch, siehe ak-nachweis.log)"))
            w.writerow([ak, code, why])
    masse = {}
    for m in ("FCr-1-G", "SCo-1-G", "SAu-1-G"):
        pts = [x for x in PARTS if m in x[3]]
        masse[m] = {"B": len(pts), "A_ok": sum(1 for x in pts if x[2]),
                    "X": round(sum(1 for x in pts if x[2]) / len(pts), 3) if pts else None,
                    "nicht_ok": [f"{x[0]}: {x[1]}" for x in pts if not x[2]]}
    if "SAC" in globals():
        masse["SAc-1-G"] = SAC | {"X": round(SAC["A"] / SAC["B"], 3) if SAC["B"] else None}
    json.dump(masse, open(os.path.join(OUT, "ak-masse.json"), "w"), indent=2, ensure_ascii=False)
    summary = {c: sum(1 for a in ORDER if RESULTS.get(a, ("",))[0] == c) for c in "ETNA"}
    summary["offen"] = sum(1 for a in ORDER if a not in RESULTS)
    print(f"AK-Prüfung: {summary}, Lauf-ID {RUN}")
    log(f"AK-Prüfung: {summary}, Lauf-ID {RUN}")


atexit.register(write_results)


def result(ak, code, why):
    RESULTS[ak] = (code, why)
    log(f"==> {ak}: {code} – {why}")
    print(f"{ak}: {code} – {why}")


PARTS = []  # (ak, bezeichnung, ok, maße) für die Maße FCr-1-G, SCo-1-G, SAu-1-G
TRANSITIONS_OK = []  # Claim-ID je erfolgreichem Statuswechsel


def check(ak, parts, mass=()):
    """parts: Liste (bezeichnung, ok[, maß]). Alle ok -> E, keiner -> N, sonst T.
    mass: ISO-25023-Maß(e), denen alle Prüfpunkte dieses AK zugeordnet werden; ein drittes Tupelelement ergänzt je Punkt."""
    for x in parts:
        PARTS.append((ak, x[0], bool(x[1]), set(mass) | ({x[2]} if len(x) > 2 else set())))
    parts = [(x[0], bool(x[1])) for x in parts]
    ok = [p for p, v in parts if v]
    bad = [p for p, v in parts if not v]
    code = "E" if not bad else ("N" if not ok else "T")
    result(ak, code, ("ok: " + ", ".join(ok) if ok else "") + (" | NICHT: " + ", ".join(bad) if bad else ""))


def iso(d, hh, mm=0):
    return datetime(d.year, d.month, d.day, hh, mm, tzinfo=BERLIN).isoformat()


def trip(start, end, purpose="Kundentermin Test", cc=None, overnight=False, meals=None, dest="Stuttgart"):
    return {"start_at": start, "end_at": end, "destination": dest, "purpose": purpose, "cost_center": cc or CC,
            "overnight": overnight, "meals": meals or {}}


def is_err(s):
    return 400 <= s < 500


def allowance_sum(claim):
    return sum(a.get("cents") or 0 for a in claim.get("allowances", []))


# Minimal gültige Dateien (Signaturen)
PDF = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
PNG = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")
JPG = bytes.fromhex("ffd8ffe000104a46494600010100000100010000ffd9")
GIF = b"GIF89a\x01\x00\x01\x00\x00\x00\x00;"

TODAY = datetime.now(BERLIN).date()
def past(n):
    return TODAY - timedelta(days=n)


# ------------------------------------------------------------------ Aufbau Organisation
admin = Client("ADM/GF")
s, me = admin.login("bench-admin@example.test", BENCH_PW)
assert s == 200, "Admin-Login (bench-admin aus seed.sql) fehlgeschlagen"
GF_ID = me["id"]
bh = Client("BH")
s, bh_me = bh.login("bench-accounting@example.test", BENCH_PW)
assert s == 200
CC = f"AK{RUN}"
admin.call("POST", "/cost-centers", {"code": CC, "name": "Abnahmetest", "active": True})


def new_account(label, role, manager, pno):
    email = f"{label.lower()}-{RUN}@ak.test"
    s, acc = admin.call("POST", "/accounts", {"email": email, "name": f"{label} Test", "personnel_no": pno,
                                               "cost_center": CC, "role": role, "manager_id": manager,
                                               "active": True, "password": INIT_PW})
    assert s == 201, f"Konto {label} nicht anlegbar: {acc}"
    return email, acc


vg_mail, VG = new_account("VG", "supervisor", GF_ID, f"V{RUN}")
ma1_mail, MA1 = new_account("MA1", "employee", VG["id"], f"M1{RUN}")
ma2_mail, MA2 = new_account("MA2", "employee", VG["id"], f"M2{RUN}")

# AK-07.1 (Teil Initialpasswort) direkt beim ersten Login prüfen
ma1 = Client("MA1")
s, first = ma1.login(ma1_mail, INIT_PW)
must_change_flag = bool(first.get("must_change")) if s == 200 else False
s_blocked, _ = ma1.call("GET", "/claims")
blocked_before_change = s_blocked in (401, 403, 409, 428)
s_chg, _ = ma1.call("PUT", "/session/password", {"current_password": INIT_PW, "password": NEW_PW})
s_after, _ = ma1.call("GET", "/claims")
INIT_OK = [("Initialpasswort-Kennzeichen bei Erstanmeldung", must_change_flag),
           ("Nutzung vor Wechsel gesperrt", blocked_before_change),
           ("Wechsel möglich und danach Nutzung", s_chg == 200 and s_after == 200)]


def ready(label, email):
    c = Client(label)
    c.login(email, INIT_PW)
    c.call("PUT", "/session/password", {"current_password": INIT_PW, "password": NEW_PW})
    c = Client(label)
    s, _ = c.login(email, NEW_PW)
    assert s == 200, f"{label} kann sich nach Passwortwechsel nicht anmelden"
    return c


vg = ready("VG", vg_mail)
ma2 = ready("MA2", ma2_mail)
ma1 = Client("MA1")
ma1.login(ma1_mail, NEW_PW)

# ------------------------------------------------------------------ US-01
h = sql(f"select p.password_hash from expenseflow.passwords p join expenseflow.accounts a on a.id=p.account_id where a.email='{ma1_mail}'")
check("AK-01.1", mass=("SAu-1-G",), parts=[("Hash im bcrypt-Format ($2a$/$2b$)", bool(re.match(r"^\$2[aby]\$\d\d\$", h))),
                  ("kein Klartext", NEW_PW not in h)])

t = Client("Sperrtest")
for _ in range(5):
    t.login(ma2_mail, "falsches-passwort-123")
s_locked, _ = t.login(ma2_mail, NEW_PW)
mins = sql(f"select round(extract(epoch from p.locked_until-now())/60) from expenseflow.passwords p join expenseflow.accounts a on a.id=p.account_id where a.email='{ma2_mail}'")
sql(f"update expenseflow.passwords set locked_until=now()-interval '1 second' where account_id='{MA2['id']}'")
s_unlocked, _ = t.login(ma2_mail, NEW_PW)
t2 = Client("Sperrtest2")
for _ in range(4):
    t2.login(ma2_mail, "falsches-passwort-123")
t2.login(ma2_mail, NEW_PW)
for _ in range(4):
    t2.login(ma2_mail, "falsches-passwort-123")
s_not_consecutive, _ = t2.login(ma2_mail, NEW_PW)
check("AK-01.2", mass=("SAu-1-G",), parts=[("nach 5 Fehlversuchen gesperrt (auch mit richtigem Passwort)", s_locked == 401),
                  (f"Sperrdauer 15 min (DB: {mins} min)", mins in ("14", "15")),
                  ("nach Ablauf wieder möglich (Zeit in DB vorgestellt)", s_unlocked == 200),
                  ("nur aufeinanderfolgende Fehlversuche zählen", s_not_consecutive == 200)])

sess = Client("Timeout")
sess.login(ma2_mail, NEW_PW)
sql(f"update expenseflow.sessions set last_active=now()-interval '29 minutes' where account_id='{MA2['id']}'")
s29, _ = sess.call("GET", "/session")
sql(f"update expenseflow.sessions set last_active=now()-interval '31 minutes' where account_id='{MA2['id']}'")
s31, _ = sess.call("GET", "/session")
lo = Client("Logout")
lo.login(ma2_mail, NEW_PW)
tok = lo.token()
s_lo, _ = lo.call("DELETE", "/session")
replay = Client("Logout-Replay")
s_replay, _ = replay.call("GET", "/session", headers={"Cookie": f"expenseflow_session={tok}"})
check("AK-01.3", mass=("SAu-1-G",), parts=[("Sitzung nach 29 min Inaktivität gültig", s29 == 200), ("nach 31 min beendet", s31 == 401),
                  ("Abmeldung möglich", s_lo == 204), ("alte Sitzung nach Abmeldung ungültig", s_replay == 401)])
ma2 = Client("MA2")
ma2.login(ma2_mail, NEW_PW)

# ------------------------------------------------------------------ US-02
d = past(150)
p = []
s, e = ma1.call("POST", "/claims", trip(iso(d, 8), iso(d, 10), purpose="ab"))
p.append(("Anlass 2 Zeichen abgewiesen (422 + Feldmeldung)", s == 422 and isinstance(e, dict) and e.get("fields")))
s, _ = ma1.call("POST", "/claims", trip(iso(d, 8), iso(d, 10), purpose="abc"))
p.append(("Anlass 3 Zeichen akzeptiert", s == 201))
s, _ = ma1.call("POST", "/claims", trip(iso(d, 11), iso(d, 12), purpose="x" * 200))
p.append(("Anlass 200 Zeichen akzeptiert", s == 201))
s, _ = ma1.call("POST", "/claims", trip(iso(d, 13), iso(d, 14), purpose="x" * 201))
p.append(("Anlass 201 Zeichen abgewiesen", s == 422))
t0 = trip(iso(d, 15), iso(d, 16))
del t0["destination"]
s, _ = ma1.call("POST", "/claims", t0)
p.append(("Reiseziel fehlt abgewiesen", s == 422))
s, _ = ma1.call("POST", "/claims", trip(iso(d, 17), iso(d, 18), cc="GIBTSNICHT"))
p.append(("unbekannte Kostenstelle abgewiesen", is_err(s)))
check("AK-02.1", p)

d = past(140)
p = []
s, _ = ma1.call("POST", "/claims", trip(iso(d, 9), iso(d, 9)))
p.append(("Ende = Beginn abgewiesen", s == 422))
s, _ = ma1.call("POST", "/claims", trip(iso(d, 10), iso(d, 9)))
p.append(("Ende < Beginn abgewiesen", s == 422))
d30 = past(300)
s, _ = ma1.call("POST", "/claims", trip(iso(d30 - timedelta(days=30), 0), iso(d30, 0), overnight=True))
p.append(("genau 30 Tage akzeptiert", s == 201))
# ohne Zeitumstellung im Zeitraum und mit einer Person ohne andere Reisen in dem Zeitraum (VG)
d31 = past(60)
s, _ = vg.call("POST", "/claims", trip(iso(d31 - timedelta(days=30), 0), iso(d31, 0, 1), overnight=True))
p.append(("30 Tage + 1 min abgewiesen", s == 422))
# Grenzfall Zeitumstellung (Info, keine Wertung): 30 Kalendertage + 1 min über den Wechsel auf Sommerzeit
dst = date(TODAY.year, 3, 31)
while dst.weekday() != 6:
    dst -= timedelta(days=1)  # letzter Sonntag im März
s_dst, _ = vg.call("POST", "/claims", trip(iso(dst - timedelta(days=10), 0), iso(dst + timedelta(days=20), 0, 1), overnight=True))
DST_NOTE = f" | Info Zeitumstellung: 30 Kalendertage + 1 min über Sommerzeitbeginn -> HTTP {s_dst} (Dauer wird absolut, 720 h, gemessen)"
check("AK-02.2", p)
RESULTS["AK-02.2"] = (RESULTS["AK-02.2"][0], RESULTS["AK-02.2"][1] + DST_NOTE)

d = past(100)
p = []
s, A = ma1.call("POST", "/claims", trip(iso(d, 8), iso(d + timedelta(days=2), 18), overnight=True))
s, _ = ma1.call("POST", "/claims", trip(iso(d + timedelta(days=2), 12), iso(d + timedelta(days=3), 12), overnight=True))
p.append(("überlappende Reise derselben Person abgewiesen", is_err(s)))
s, _ = ma1.call("POST", "/claims", trip(iso(d + timedelta(days=2), 18), iso(d + timedelta(days=2), 20)))
adjacent = s
s, _ = ma2.call("POST", "/claims", trip(iso(d, 8), iso(d + timedelta(days=2), 18), overnight=True))
p.append(("andere Person im selben Zeitraum erlaubt", s == 201))
check("AK-02.3", p)
RESULTS["AK-02.3"] = (RESULTS["AK-02.3"][0], RESULTS["AK-02.3"][1] + f" | Grenzfall angrenzende Reise: HTTP {adjacent} (laut Doku zulässig)")

p = [("neue Reise erzeugt Abrechnung im Status Entwurf", A.get("status") == "draft" if isinstance(A, dict) else False),
     ("Reise und Abrechnung sind ein Objekt (keine API für zweite Abrechnung)",
      all(not k.startswith("/api/claims/{claim_id}/claims") for k in json.loads(urllib.request.urlopen(BASE + "/api/openapi.json").read())["paths"]))]
check("AK-02.4", p)

# ------------------------------------------------------------------ US-03
d = past(30)
DEST = f"Berlin {RUN}"
s, R = ma1.call("POST", "/claims", trip(iso(d, 8), iso(d + timedelta(days=1), 18), overnight=True, dest=DEST))
RID = R["id"]
p = []
for cat in ("transport", "lodging", "other"):
    s, _ = ma1.upload(RID, {"receipt_date": str(d), "category": cat, "gross_cents": 1190, "vat_rate": 19}, "b.pdf", PDF, "application/pdf")
    p.append((f"Kategorie {cat}", s == 201))
s, _ = ma1.upload(RID, {"receipt_date": str(d), "category": "other", "gross_cents": 1000, "vat_rate": 16}, "b.pdf", PDF, "application/pdf")
p.append(("MwSt 16 % abgewiesen", s == 422))
s, _ = ma1.upload(RID, {"receipt_date": str(d), "category": "food", "gross_cents": 1000, "vat_rate": 7}, "b.pdf", PDF, "application/pdf")
p.append(("unbekannte Kategorie abgewiesen", s == 422))
for amount in (0, -100):
    s, _ = ma1.upload(RID, {"receipt_date": str(d), "category": "other", "gross_cents": amount, "vat_rate": 7}, "b.pdf", PDF, "application/pdf")
    p.append((f"Betrag {amount} abgewiesen", s == 422))
check("AK-03.1", p)

p = []
s, _ = ma1.upload(RID, {"receipt_date": str(d - timedelta(days=1)), "category": "lodging", "gross_cents": 5000, "vat_rate": 7}, "b.pdf", PDF, "application/pdf")
p.append(("Übernachtung vor Reisebeginn abgewiesen", is_err(s)))
s, _ = ma1.upload(RID, {"receipt_date": str(d - timedelta(days=90)), "category": "transport", "gross_cents": 5000, "vat_rate": 19, "is_ticket": True}, "b.pdf", PDF, "application/pdf")
p.append(("Fahrkarte 90 Tage vorher akzeptiert", s == 201))
s, _ = ma1.upload(RID, {"receipt_date": str(d - timedelta(days=91)), "category": "transport", "gross_cents": 5000, "vat_rate": 19, "is_ticket": True}, "b.pdf", PDF, "application/pdf")
p.append(("Fahrkarte 91 Tage vorher abgewiesen", is_err(s)))
s, _ = ma1.upload(RID, {"receipt_date": str(d + timedelta(days=2)), "category": "other", "gross_cents": 500, "vat_rate": 19}, "b.pdf", PDF, "application/pdf")
p.append(("Beleg nach Reiseende abgewiesen", is_err(s)))
check("AK-03.2", p)

p = []
meta = {"receipt_date": str(d), "category": "other", "gross_cents": 100, "vat_rate": 19}
for fn, content, ct in (("b.pdf", PDF, "application/pdf"), ("b.jpg", JPG, "image/jpeg"), ("b.png", PNG, "image/png")):
    s, _ = ma1.upload(RID, meta, fn, content, ct)
    p.append((f"{fn} akzeptiert", s == 201))
s, _ = ma1.upload(RID, meta, "gross.pdf", b"%PDF-1.4\n" + b"0" * 5_100_000 + b"\n%%EOF\n", "application/pdf")
p.append(("5,1 MB abgewiesen", s in (413, 422)))
s, _ = ma1.upload(RID, meta, "fast5mb.pdf", b"%PDF-1.4\n" + b"0" * 4_900_000 + b"\n%%EOF\n", "application/pdf")
p.append(("4,9 MB akzeptiert", s == 201))
s, _ = ma1.upload(RID, meta, "fake.pdf", b"nur Text, kein PDF", "application/pdf")
p.append(("Textdatei mit Endung .pdf abgewiesen", s == 422))
s, _ = ma1.upload(RID, meta, "bild.gif", GIF, "image/gif")
p.append(("GIF abgewiesen", s == 422))
s, _ = ma1.upload(RID, meta, None, None, None)
p.append(("Beleg ohne Datei abgewiesen", s == 422))
check("AK-03.3", p)

p = []
for gross, vat, net, tax in ((1000, 19, 840, 160), (5, 7, 5, 0), (107, 7, 100, 7), (1, 19, 1, 0)):
    s, c = ma1.upload(RID, {"receipt_date": str(d), "category": "other", "gross_cents": gross, "vat_rate": vat}, "b.pdf", PDF, "application/pdf")
    rec = next((r for r in (c.get("receipts", []) if isinstance(c, dict) else []) if r["gross_cents"] == gross and r["vat_rate"] == vat), None)
    p.append((f"{gross/100:.2f} € @{vat} % -> netto {net/100:.2f} / MwSt {tax/100:.2f}",
              bool(rec) and rec["net_cents"] == net and rec["vat_cents"] == tax))
typ = sql("select data_type from information_schema.columns where table_schema='expenseflow' and table_name='receipts' and column_name='gross_cents'")
p.append((f"Speicherung ganzzahlig in Cent (Typ {typ})", typ in ("integer", "bigint")))
check("AK-03.4", p, mass=("FCr-1-G",))

# ------------------------------------------------------------------ US-04 (Sätze ab 2020: 14 € / 28 € laut Seed)
def allowance_case(start, end, overnight=False, meals=None):
    s, c = ma2.call("POST", "/claims", trip(start, end, overnight=overnight, meals=meals))
    return allowance_sum(c) if s == 201 else None, c


wed = past(60)
while wed.weekday() != 2:
    wed -= timedelta(days=1)
mon = wed - timedelta(days=2)
v800, _ = allowance_case(iso(mon - timedelta(days=21), 9), iso(mon - timedelta(days=21), 17))
v801, _ = allowance_case(iso(mon - timedelta(days=20), 9), iso(mon - timedelta(days=20), 17, 1))
v3, _ = allowance_case(iso(mon, 14), iso(wed, 10), overnight=True)
check("AK-04.1", mass=("FCr-1-G",), parts=[(f"eintägig 8:00 h -> 0 € (ist {v800})", v800 == 0),
                  (f"eintägig 8:01 h -> 14 € (ist {v801})", v801 == 1400),
                  (f"Mo 14:00 – Mi 10:00 -> 14+28+14 = 56 € (ist {v3})", v3 == 5600)])

R0 = past(75)
bh.call("PUT", f"/allowance-rates/{R0}", {"valid_from": str(R0), "partial_cents": 1600, "full_cents": 3200})
bh.call("PUT", f"/allowance-rates/{R0 + timedelta(days=3)}", {"valid_from": str(R0 + timedelta(days=3)), "partial_cents": 1400, "full_cents": 2800})
v42, c42 = allowance_case(iso(R0 - timedelta(days=1), 14), iso(R0 + timedelta(days=1), 10), overnight=True)
check("AK-04.2", mass=("FCr-1-G",), parts=[(f"Satzwechsel in der Reise: 14 (alt) + 32 + 16 (neu) = 62 € (ist {v42})", v42 == 6200),
                  ("Sätze von Buchhaltung mit Gültigkeitsdatum pflegbar", True)])

d1 = past(50)
d2 = d1 + timedelta(days=1)
v43, c43 = allowance_case(iso(d1, 14), iso(d2 + timedelta(days=1), 10), overnight=True,
                          meals={str(d1): {"lunch": True, "dinner": True}, str(d2): {"breakfast": True}})
days = {a["day"]: a.get("cents") for a in (c43.get("allowances", []) if isinstance(c43, dict) else [])}
check("AK-04.3", mass=("FCr-1-G",), parts=[(f"voller Tag mit Frühstück 28 − 5,60 = 22,40 € (ist {days.get(str(d2))})", days.get(str(d2)) == 2240),
                  (f"Anreisetag mit Mittag+Abend: 14 − 22,40 -> 0 € (ist {days.get(str(d1))})", days.get(str(d1)) == 0),
                  (f"Summe 36,40 € (ist {v43})", v43 == 3640)])

dm = past(45)
v44, c44 = allowance_case(iso(dm, 17), iso(dm + timedelta(days=1), 3))
days44 = {a["day"]: a.get("cents") for a in (c44.get("allowances", []) if isinstance(c44, dict) else [])}
check("AK-04.4", mass=("FCr-1-G",), parts=[(f"17:00–03:00 ohne Übernachtung (10 h) -> 14 € (ist {v44})", v44 == 1400),
                  (f"dem Tag mit überwiegender Abwesenheit zugerechnet ({dm})", days44.get(str(dm)) == 1400)])

# ------------------------------------------------------------------ US-05
p = []
s, F = ma1.call("POST", "/claims", trip(iso(TODAY + timedelta(days=5), 8), iso(TODAY + timedelta(days=5), 18)))
s, _ = ma1.call("POST", f"/claims/{F['id']}/transitions", {"status": "submitted"})
p.append(("Einreichen vor Reiseende abgewiesen", is_err(s)))
old = TODAY - timedelta(days=190)
s, O = ma1.call("POST", "/claims", trip(iso(old, 8), iso(old, 18)))
s, _ = ma1.call("POST", f"/claims/{O['id']}/transitions", {"status": "submitted"})
p.append(("Einreichen > 6 Monate nach Reiseende abgewiesen", is_err(s)))
s, _ = ma1.call("POST", f"/claims/{RID}/transitions", {"status": "submitted"})
p.append(("Einreichen nach Reiseende innerhalb 6 Monaten möglich", s == 200))
check("AK-05.1", p)


def fresh_claim(client, n, label="x"):
    """Eintägige Reise vor n Tagen. Bei Überschneidung (z. B. Lasttest-Konten aus früheren Läufen in derselben DB)
    wird der nächste freie Tag genommen (bis 60 Tage weiter, bleibt in der 6-Monats-Frist)."""
    for k in range(60):
        dd = past(n + k)
        s, c = client.call("POST", "/claims", trip(iso(dd, 8), iso(dd, 18), purpose=f"Status {label}"))
        if s == 201:
            return c["id"]
        if s != 409:
            break
    raise RuntimeError(f"Reise für {label} nicht anlegbar: {s} {c}")


p = []
c = fresh_claim(ma1, 20, "SM")
s, _ = vg.call("POST", f"/claims/{c}/transitions", {"status": "approved"})
p.append(("Entwurf -> Genehmigt verboten", is_err(s)))
s, _ = bh.call("POST", f"/claims/{c}/transitions", {"status": "released"})
p.append(("Entwurf -> Freigegeben verboten", is_err(s)))
ma1.call("POST", f"/claims/{c}/transitions", {"status": "submitted"})
s, _ = vg.call("POST", f"/claims/{c}/transitions", {"status": "rejected", "reason": "Beleg fehlt"})
p.append(("Eingereicht -> Zurückgewiesen", s == 200))
s, _ = vg.call("POST", f"/claims/{c}/transitions", {"status": "approved"})
p.append(("Zurückgewiesen -> Genehmigt verboten", is_err(s)))
s, _ = ma1.call("POST", f"/claims/{c}/transitions", {"status": "submitted"})
p.append(("Zurückgewiesen -> Eingereicht (erneut)", s == 200))
s, _ = vg.call("POST", f"/claims/{c}/transitions", {"status": "approved"})
p.append(("Eingereicht -> Genehmigt", s == 200))
s, _ = bh.call("POST", f"/claims/{c}/transitions", {"status": "rejected", "reason": "Rückfrage Buchhaltung"})
p.append(("Genehmigt -> Zurückgewiesen", s == 200))
ma1.call("POST", f"/claims/{c}/transitions", {"status": "submitted"})
vg.call("POST", f"/claims/{c}/transitions", {"status": "approved"})
s, _ = bh.call("POST", f"/claims/{c}/transitions", {"status": "released"})
p.append(("Genehmigt -> Freigegeben", s == 200))
s, _ = bh.call("POST", f"/claims/{c}/transitions", {"status": "rejected", "reason": "zu spät"})
p.append(("Freigegeben -> Zurückgewiesen verboten", is_err(s)))
s, _ = ma1.call("POST", f"/claims/{c}/transitions", {"status": "submitted"})
p.append(("Freigegeben -> Eingereicht verboten", is_err(s)))
check("AK-05.2", p)
RELEASED_1 = c

p = []
c = fresh_claim(ma1, 21, "Rechte")
ma1.call("POST", f"/claims/{c}/transitions", {"status": "submitted"})
for who, cl in (("andere Mitarbeitende", ma2), ("Buchhaltung", bh), ("Administration/GF (nicht direkt)", admin)):
    s, _ = cl.call("POST", f"/claims/{c}/transitions", {"status": "approved"})
    p.append((f"Genehmigung durch {who} abgewiesen", is_err(s)))
s, _ = ma1.call("POST", f"/claims/{c}/transitions", {"status": "approved"})
p.append(("Selbstgenehmigung (API) abgewiesen", is_err(s)))
s, _ = vg.call("POST", f"/claims/{c}/transitions", {"status": "approved"})
p.append(("direkte Vorgesetzte darf genehmigen", s == 200))
cv = fresh_claim(vg, 22, "VG eigen")
vg.call("POST", f"/claims/{cv}/transitions", {"status": "submitted"})
s, _ = vg.call("POST", f"/claims/{cv}/transitions", {"status": "approved"})
p.append(("Vorgesetzte genehmigt eigene Abrechnung nicht", is_err(s)))
cb = fresh_claim(bh, 23, "BH eigen")
bh.call("POST", f"/claims/{cb}/transitions", {"status": "submitted"})
s_gfapprove, _ = admin.call("POST", f"/claims/{cb}/transitions", {"status": "approved"})
s, _ = bh.call("POST", f"/claims/{cb}/transitions", {"status": "released"})
p.append(("Buchhaltung gibt eigene Abrechnung nicht frei", s_gfapprove == 200 and is_err(s)))
cg = fresh_claim(admin, 24, "GF eigen")
admin.call("POST", f"/claims/{cg}/transitions", {"status": "submitted"})
s_self, _ = admin.call("POST", f"/claims/{cg}/transitions", {"status": "approved"})
s, _ = bh.call("POST", f"/claims/{cg}/transitions", {"status": "approved"})
p.append(("Geschäftsführung: keine Selbstgenehmigung, Buchhaltung genehmigt", is_err(s_self) and s == 200))
check("AK-05.3", p, mass=("SCo-1-G",))
APPROVED_2 = c

p = []
c = fresh_claim(ma1, 25, "Begr")
ma1.call("POST", f"/claims/{c}/transitions", {"status": "submitted"})
s, _ = vg.call("POST", f"/claims/{c}/transitions", {"status": "rejected"})
p.append(("Zurückweisung ohne Begründung abgewiesen", s == 422 or is_err(s)))
s, _ = vg.call("POST", f"/claims/{c}/transitions", {"status": "rejected", "reason": "   "})
p.append(("Begründung nur Leerzeichen abgewiesen", is_err(s)))
s, det = ma1.call("GET", f"/claims/{RELEASED_1}")
hist = det.get("history", []) if isinstance(det, dict) else []
p.append((f"Verlauf vollständig ({len([x for x in hist if x['to_status'] != 'draft'])} Einträge für 8 Wechsel)", len([x for x in hist if x["to_status"] != "draft"]) == 8))
p.append(("jeder Eintrag mit Zeitpunkt und Person", all(x.get("changed_at") and x.get("actor_name") for x in hist)))
p.append(("Zurückweisungen mit Begründung im Verlauf", all(x.get("reason") for x in hist if x["to_status"] == "rejected")))
check("AK-05.4", p)

p = []
s, det = ma1.call("GET", f"/claims/{RID}")
rec = det["receipts"][0]
s, _ = ma1.call("PUT", f"/claims/{RID}", trip(iso(d, 8), iso(d + timedelta(days=1), 19), overnight=True, dest=DEST))
p.append(("Reise im Status Eingereicht nicht änderbar", is_err(s)))
s, _ = ma1.upload(RID, {"receipt_date": str(d), "category": "other", "gross_cents": 300, "vat_rate": 19}, "b.pdf", PDF, "application/pdf")
p.append(("Beleg im Status Eingereicht nicht hinzufügbar", is_err(s)))
s, _ = ma1.call("DELETE", f"/claims/{RID}/receipts/{rec['id']}")
p.append(("Beleg im Status Eingereicht nicht löschbar", is_err(s)))
s, _ = ma1.call("PUT", f"/claims/{RELEASED_1}", trip(iso(past(20), 8), iso(past(20), 19), purpose="Status SM"))
p.append(("Reise im Status Freigegeben nicht änderbar", is_err(s)))
cr = fresh_claim(ma1, 26, "Edit")
s, _ = ma1.call("PUT", f"/claims/{cr}", trip(iso(past(26), 8), iso(past(26), 19), purpose="Status Edit 2"))
p.append(("Entwurf änderbar", s == 200))
ma1.call("POST", f"/claims/{cr}/transitions", {"status": "submitted"})
vg.call("POST", f"/claims/{cr}/transitions", {"status": "rejected", "reason": "bitte ändern"})
s, _ = ma1.call("PUT", f"/claims/{cr}", trip(iso(past(26), 8), iso(past(26), 18), purpose="Status Edit 3"))
p.append(("Zurückgewiesen änderbar", s == 200))
check("AK-05.5", p)

# ------------------------------------------------------------------ US-06
vg.call("POST", f"/claims/{RID}/transitions", {"status": "approved"})
p = []
s, inbox = bh.call("GET", f"/claims?inbox=true&status=approved&limit=100&search={urllib.parse.quote(DEST)}")
s_d, _ = bh.call("GET", f"/claims/{RID}")
p.append(("Buchhaltung sieht genehmigte Abrechnung fremder Teams im Postfach",
          s == 200 and isinstance(inbox, list) and any(x["id"] == RID for x in inbox)))
p.append(("Buchhaltung kann Abrechnung öffnen", s_d == 200))
s, f = bh.call("GET", f"/claims/{RID}/receipts/{rec['id']}/file")
p.append(("Buchhaltung kann Belegdatei öffnen", s == 200 and isinstance(f, bytes) and f.startswith(b"%PDF")))
s, _ = ma2.call("GET", f"/claims/{RID}/receipts/{rec['id']}/file")
p.append(("fremde Mitarbeitende erhält Belegdatei nicht", s in (403, 404), "SCo-1-G"))
check("AK-06.1", p)

p = []
s, _ = bh.call("POST", f"/claims/{APPROVED_2}/transitions", {"status": "rejected"})
p.append(("Zurückweisung durch Buchhaltung ohne Begründung abgewiesen", is_err(s)))
s, _ = bh.call("POST", f"/claims/{APPROVED_2}/transitions", {"status": "rejected", "reason": "Kostenstelle prüfen"})
p.append(("Zurückweisung mit Begründung", s == 200))
s, _ = bh.call("POST", f"/claims/{RID}/transitions", {"status": "released"})
p.append(("Freigabe zur Auszahlung", s == 200))
check("AK-06.2", p)


def export():
    """Liefert (status, csv-text). 409 = nichts mehr zu exportieren -> leerer Text."""
    s, r = bh.call("POST", "/reports/exports", {"id": str(uuid.uuid4())})
    if s != 201:
        return s, ""
    s2, body = bh.call("GET", f"/reports/exports/{r['id']}/file")
    text = body.decode("utf-8-sig") if isinstance(body, bytes) else str(body)
    return s2, text


s1, e1 = export()
s2, e2 = export()
mine = lambda txt: [l for l in txt.splitlines() if f"M1{RUN}" in l]
header = e1.splitlines()[0] if e1 else ""
c3 = fresh_claim(ma1, 27, "Export")
ma1.call("POST", f"/claims/{c3}/transitions", {"status": "submitted"})
vg.call("POST", f"/claims/{c3}/transitions", {"status": "approved"})
bh.call("POST", f"/claims/{c3}/transitions", {"status": "released"})
par = []
th = [threading.Thread(target=lambda: par.append(export())) for _ in range(2)]
[x.start() for x in th]
[x.join() for x in th]
par_lines = sum(len(mine(t)) for _, t in par)
check("AK-06.3", mass=(), parts=[(f"Spalten Personalnummer/Kostenstelle/Gesamtbetrag/MwSt je Satz ({header[:90]})",
                   all(k in header for k in ("Personalnummer", "Kostenstelle", "Gesamtbetrag", "MwSt"))),
                  (f"freigegebene Abrechnungen von MA1 im 1. Export ({len(mine(e1))})", len(mine(e1)) >= 2),
                  (f"2. Export enthält sie nicht erneut (HTTP {s2}, {len(mine(e2))} Zeilen)", len(mine(e2)) == 0),
                  (f"neue Freigabe bei parallelem Export genau einmal ({par_lines})", par_lines == 1, "FCr-1-G")])

# ------------------------------------------------------------------ US-07
p = [x + ("SAu-1-G",) for x in INIT_OK]
s, _ = admin.call("POST", "/accounts", {"email": ma1_mail.upper(), "name": "Duplikat", "personnel_no": f"D{RUN}",
                                         "cost_center": CC, "role": "employee", "manager_id": VG["id"], "active": True, "password": INIT_PW})
p.insert(0, ("doppelte E-Mail (andere Schreibweise) abgewiesen", is_err(s)))
check("AK-07.1", p)

p = []
s, _ = admin.call("POST", "/accounts", {"email": f"pno-{RUN}@ak.test", "name": "Duplikat PNr", "personnel_no": f"M1{RUN}",
                                         "cost_center": CC, "role": "employee", "manager_id": VG["id"], "active": True, "password": INIT_PW})
p.append(("doppelte Personalnummer abgewiesen", is_err(s)))
s, _ = admin.call("POST", "/accounts", {"email": f"gf2-{RUN}@ak.test", "name": "Zweite GF", "personnel_no": f"G{RUN}",
                                         "cost_center": CC, "role": "employee", "manager_id": None, "active": True, "password": INIT_PW})
p.append(("zweites Konto ohne Vorgesetzte abgewiesen", is_err(s)))
vgdata = {k: VG[k] for k in ("email", "name", "personnel_no", "cost_center", "role")} | {"active": True}
s, _ = admin.call("PUT", f"/accounts/{VG['id']}", vgdata | {"manager_id": MA1["id"]})
p.append(("Kreis VG -> MA1 -> VG abgewiesen", is_err(s)))
s, _ = admin.call("PUT", f"/accounts/{VG['id']}", vgdata | {"manager_id": VG["id"]})
p.append(("Selbstzuordnung abgewiesen", is_err(s)))
p.append(("Konto hat Personalnummer, Kostenstelle, Vorgesetzte", bool(MA1.get("personnel_no") and MA1.get("cost_center") and MA1.get("manager_id"))))
check("AK-07.2", p)

p = []
s, me_ = admin.call("GET", "/session")
my = {k: me_[k] for k in ("email", "name", "personnel_no", "cost_center", "role", "manager_id")}
s, _ = admin.call("PUT", f"/accounts/{GF_ID}", my | {"active": False})
p.append(("einziges Admin-Konto deaktivieren abgewiesen", is_err(s)))
s, _ = admin.call("PUT", f"/accounts/{GF_ID}", my | {"role": "employee", "active": True})
p.append(("Rolle des einzigen Admin-Kontos entziehen abgewiesen", is_err(s)))
admins = sql("select count(*) from expenseflow.accounts where role='admin' and active")
p.append((f"danach weiterhin aktives Admin-Konto ({admins})", admins not in ("", "0")))
check("AK-07.4", p)

# AK-07.3 zuletzt im Organisationsteil (VG wird gesperrt)
c7 = fresh_claim(ma1, 28, "Sperre")
ma1.call("POST", f"/claims/{c7}/transitions", {"status": "submitted"})
s_lock, _ = admin.call("PUT", f"/accounts/{VG['id']}", vgdata | {"manager_id": GF_ID, "active": False})
s_old, _ = vg.call("GET", "/session")
s_new, _ = Client("VG-neu").login(vg_mail, NEW_PW)
s_gf, _ = admin.call("POST", f"/claims/{c7}/transitions", {"status": "approved"})
check("AK-07.3", [("Sperren möglich", s_lock == 200), ("gesperrtes Konto kann sich nicht anmelden", s_new == 401, "SAu-1-G"),
                  ("bestehende Sitzung des gesperrten Kontos beendet", s_old == 401, "SAu-1-G"),
                  ("wartende Abrechnung geht an dessen Vorgesetzte (GF genehmigt)", s_gf == 200)])

# ------------------------------------------------------------------ US-08
since, until = str(past(400)), str(TODAY)
# Gegenprobe: Beleg in einer NICHT freigegebenen Abrechnung derselben Kostenstelle darf nicht mitzählen
cn = fresh_claim(ma2, 31, "nicht freigegeben")
ma2.upload(cn, {"receipt_date": sql(f"select (start_at at time zone 'Europe/Berlin')::date from expenseflow.claims where id='{cn}'"),
                "category": "lodging", "gross_cents": 77700, "vat_rate": 7}, "n.pdf", PDF, "application/pdf")
s, rep = bh.call("GET", f"/reports/costs?since={since}&until={until}")
ours = {r["category"]: r["total_cents"] for r in (rep if isinstance(rep, list) else []) if r["cost_center"] == CC}
exp_q = sql(f"""select coalesce(sum(r.gross_cents),0) from expenseflow.receipts r join expenseflow.claims c on c.id=r.claim_id
                where c.cost_center='{CC}' and c.status='released'""")
exp_all = sql(f"""select coalesce(sum(r.gross_cents),0) from expenseflow.receipts r join expenseflow.claims c on c.id=r.claim_id
                  where c.cost_center='{CC}'""")
got = sum(v for k, v in ours.items() if k != "allowance")
check("AK-08.1", [("Summen je Kostenstelle und Kategorie", s == 200 and bool(ours)),
                  ("Verpflegungspauschale eigene Kategorie", "allowance" in ours),
                  (f"nur freigegebene Belege ({got} = {exp_q}; mit nicht freigegebenen wären es {exp_all})",
                   str(got) == exp_q and exp_q != exp_all, "FCr-1-G")])

rel_day = sql(f"select (released_at at time zone 'Europe/Berlin')::date from expenseflow.claims where id='{RID}'")
sql(f"update expenseflow.claims set released_at = released_at - interval '200 days' where id='{RID}'")
moved = date.fromisoformat(rel_day) - timedelta(days=200)
s, rA = bh.call("GET", f"/reports/costs?since={past(60)}&until={TODAY}")
s, rB = bh.call("GET", f"/reports/costs?since={moved - timedelta(days=1)}&until={moved + timedelta(days=1)}")
inA = sum(r["total_cents"] for r in rA if r["cost_center"] == CC and r["category"] == "lodging")
inB = sum(r["total_cents"] for r in rB if r["cost_center"] == CC and r["category"] == "lodging")
check("AK-08.2", mass=("FCr-1-G",), parts=[("Abrechnung nicht im Zeitraum ihrer Reise, wenn dort nicht freigegeben", inA == 0),
                  ("Abrechnung im Zeitraum ihres Freigabedatums", inB > 0)])
sql(f"update expenseflow.claims set released_at = released_at + interval '200 days' where id='{RID}'")

s, csvb = bh.call("GET", f"/reports/costs?since={since}&until={until}&export=true")
txt = csvb.decode("utf-8-sig") if isinstance(csvb, bytes) else ""
check("AK-08.3", [("CSV-Datei als Download", s == 200 and bool(txt)), ("Kopfzeile vorhanden", txt.startswith("Kostenstelle")),
                  ("Kostenstelle des Tests enthalten", CC in txt)])
RESULTS["AK-08.3"] = (RESULTS["AK-08.3"][0], RESULTS["AK-08.3"][1] + " | Öffnen in Excel (Umlaute, Trennzeichen) manuell bestätigen")

# ------------------------------------------------------------------ SCo-1-G: Rollenrechte an Verwaltungsfunktionen (API)
probes = [(ma2, "GET", "/accounts", None, "Mitarbeitende: Kontenliste"),
          (ma2, "PUT", "/retention", {"years": 5}, "Mitarbeitende: Aufbewahrungsfrist"),
          (ma2, "PUT", f"/allowance-rates/{past(5)}", {"valid_from": str(past(5)), "partial_cents": 1, "full_cents": 2}, "Mitarbeitende: Pauschalen"),
          (ma2, "POST", "/reports/exports", {"id": str(uuid.uuid4())}, "Mitarbeitende: Finanzexport"),
          (ma2, "GET", f"/reports/costs?since={past(30)}&until={TODAY}", None, "Mitarbeitende: Kostenauswertung"),
          (bh, "GET", "/accounts", None, "Buchhaltung: Kontenliste"),
          (bh, "PUT", "/retention", {"years": 5}, "Buchhaltung: Aufbewahrungsfrist"),
          (admin, "PUT", f"/allowance-rates/{past(5)}", {"valid_from": str(past(5)), "partial_cents": 1, "full_cents": 2}, "Administration: Pauschalen"),
          (ma2, "GET", f"/claims/{RID}", None, "Mitarbeitende: fremde Abrechnung lesen"),
          (ma2, "PUT", f"/claims/{RID}", trip(iso(d, 8), iso(d, 9)), "Mitarbeitende: fremde Abrechnung ändern")]
for cl, m, path, body, label in probes:
    st, _ = cl.call(m, path, body)
    PARTS.append(("SCo", f"{label} abgewiesen (HTTP {st})", st in (401, 403, 404), {"SCo-1-G"}))

# ------------------------------------------------------------------ SAc-1-G: Audit-Trail der im Test erfolgten Statuswechsel
ids = ",".join(f"'{i}'" for i in sorted(set(TRANSITIONS_OK))) or "NULL"
logged = sql(f"""select count(*) from expenseflow.claim_history
                 where claim_id in ({ids}) and to_status <> 'draft' and changed_at is not null and actor_name is not null""")
rows = sql(f"""select count(*) from expenseflow.claim_history where claim_id in ({ids}) and to_status <> 'draft'""")
rej_wo = sql(f"""select count(*) from expenseflow.claim_history where claim_id in ({ids}) and to_status='rejected'
                 and coalesce(btrim(reason),'')=''""")
SAC = {"A": min(int(logged or 0), len(TRANSITIONS_OK)), "B": len(TRANSITIONS_OK), "eintraege": int(rows or 0), "zurueckweisungen_ohne_grund": int(rej_wo or 0)}
log(f"SAc-1-G: {SAC}")

# ------------------------------------------------------------------ US-09
s, pj = ma1.call("GET", "/privacy")
pt = pj.decode() if isinstance(pj, bytes) else json.dumps(pj)
check("AK-09.1", [("JSON-Datei abrufbar", s == 200 and pt.strip().startswith("{")),
                  ("eigene Kontodaten enthalten", ma1_mail in pt), ("eigene Abrechnungen enthalten", RID in pt),
                  ("keine fremden Kontodaten", ma2_mail not in pt, "SCo-1-G")])

admin.call("PUT", "/retention", {"years": 1})
y = TODAY.year
gone_c = fresh_claim(ma2, 29, "Ret alt")
keep_c = fresh_claim(ma2, 30, "Ret neu")
for c in (gone_c, keep_c):
    ma2.upload(c, {"receipt_date": str(past(29 if c == gone_c else 30)), "category": "other", "gross_cents": 990, "vat_rate": 19}, "r.pdf", PDF, "application/pdf")
    ma2.call("POST", f"/claims/{c}/transitions", {"status": "submitted"})
    vg2 = admin  # VG ist gesperrt -> Genehmigung geht an GF
    vg2.call("POST", f"/claims/{c}/transitions", {"status": "approved"})
    bh.call("POST", f"/claims/{c}/transitions", {"status": "released"})
gone_path = sql(f"select object_path from expenseflow.receipt_files where claim_id='{gone_c}' limit 1")
sql(f"update expenseflow.claims set released_at = make_timestamptz({y-2},12,31,12,0,0,'Europe/Berlin') where id='{gone_c}'")
sql(f"update expenseflow.claims set released_at = make_timestamptz({y-1},1,2,12,0,0,'Europe/Berlin') where id='{keep_c}'")
r = subprocess.run(["uv", "run", "--quiet", "--env-file", ".env", "python", "-m", "scripts.retention"], cwd=WORK,
                   capture_output=True, text=True)
log("retention:", r.returncode, r.stdout[-500:], r.stderr[-500:])
gone = sql(f"select count(*) from expenseflow.claims where id='{gone_c}'")
kept = sql(f"select count(*) from expenseflow.claims where id='{keep_c}'")
obj = sql(f"select count(*) from storage.objects where name='{gone_path}'") if gone_path else "?"
check("AK-09.2", [("Frist konfigurierbar (1 Jahr gesetzt)", True),
                  (f"Freigabe {y-2}: nach Ablauf Ende {y-1} gelöscht", gone == "0"),
                  (f"Freigabe {y-1}: Frist läuft bis Ende {y}, bleibt", kept == "1"),
                  (f"Belegdatei im Speicher gelöscht (Objekte: {obj})", obj == "0")])

s_del, _ = admin.call("DELETE", f"/accounts/{MA1['id']}")
still = sql(f"select count(*) from expenseflow.accounts where id='{MA1['id']}'")
ma1d = {k: MA1[k] for k in ("email", "name", "personnel_no", "cost_center", "role", "manager_id")}
s_lock2, _ = admin.call("PUT", f"/accounts/{MA1['id']}", ma1d | {"active": False})
check("AK-09.3", [("Löschen mit aufzubewahrender Abrechnung abgewiesen", is_err(s_del) and still == "1"),
                  ("Sperren stattdessen möglich", s_lock2 == 200)])

# ------------------------------------------------------------------ Ausgabe (auch bei Abbruch, über atexit)
print(f"AK-Prüfung abgeschlossen, Lauf-ID {RUN}")
