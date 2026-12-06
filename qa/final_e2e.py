"""Independent acceptance scenario for an isolated ExpenseFlow stack."""
import csv
import io
import json
from contextlib import ExitStack
from datetime import datetime, timedelta
from uuid import uuid4
from zoneinfo import ZoneInfo

import httpx

from scripts.acceptance_checks import API, JPEG, PDF, PNG
from scripts.benchmark import BENCH_PASSWORD

BERLIN = ZoneInfo("Europe/Berlin")
EMPLOYEE = "final-acceptance@example.test"
INITIAL = "Lokal erzeugtes Initialpasswort 82"
NEW = "Lokal erzeugtes Folgepasswort 73"

def call(client, method, path, status=200, **kwargs):
    response = client.request(method, path, **kwargs)
    assert response.status_code == status, (method, path, status, response.status_code, response.text[:180])
    return response

def sign_in(stack, email, password=BENCH_PASSWORD):
    client = stack.enter_context(httpx.Client(base_url=API, headers={"Origin": API}, trust_env=False))
    account = call(client, "POST", "/api/session", json={"email": email, "password": password}).json()
    return client, account

def change(client, claim, status, reason=None, expected=200):
    data = {"status": status}
    if reason:
        data["reason"] = reason
    return call(client, "POST", f"/api/claims/{claim['id']}/transitions", expected,
                params={"revision": claim["revision"]}, json=data).json()

def csv_rows(response):
    return list(csv.DictReader(io.StringIO(response.content.decode("utf-8-sig")), delimiter=";"))

with ExitStack() as stack:
    admin, _ = sign_in(stack, "bench-admin@example.test")
    manager, supervisor = sign_in(stack, "bench-manager@example.test")
    ledger, _ = sign_in(stack, "bench-accounting@example.test")
    call(admin, "POST", "/api/cost-centers", 201, json={"code": "FINQA", "name": "Finale Abnahme", "active": True})
    profile = {"email": EMPLOYEE, "name": "Synthetische Abnahmeperson", "personnel_no": "FINQA-01",
               "cost_center": "FINQA", "role": "employee", "manager_id": supervisor["id"], "password": INITIAL}
    call(admin, "POST", "/api/accounts", 201, json=profile)
    employee, initial = sign_in(stack, EMPLOYEE, INITIAL)
    assert initial["must_change"]
    call(employee, "GET", "/api/claims", 401)
    call(employee, "PUT", "/api/session/password", json={"current_password": INITIAL, "password": NEW})
    sample_day = datetime.now(BERLIN).date() - timedelta(days=2)
    today = datetime.now(BERLIN).date()
    call(ledger, "PUT", f"/api/allowance-rates/{sample_day}",
         json={"valid_from": str(sample_day), "partial_cents": 1800, "full_cents": 3600})
    payload = {"start_at": f"{sample_day}T08:00:00",
               "end_at": f"{sample_day}T18:00:00",
               "destination": "Finale synthetische Abnahmereise", "purpose": "Prüfung der Reisekosten",
               "cost_center": "FINQA", "overnight": False,
               "meals": {str(sample_day): {"breakfast": True, "lunch": False, "dinner": False}}}
    for key in ("start_at", "end_at"):
        payload[key] = datetime.fromisoformat(payload[key]).replace(tzinfo=BERLIN).isoformat()
    claim = call(employee, "POST", "/api/claims", 201, json=payload).json()
    assert claim["status"] == "draft"
    assert sum(day["cents"] for day in claim["allowances"]) == 1080
    path = "/api/claims/" + claim["id"]
    for filename, mime, content, category, gross, rate, net, tax in (
        ("fahrt.jpg", "image/jpeg", JPEG, "transport", 500, 0, 500, 0),
        ("hotel.png", "image/png", PNG, "lodging", 1070, 7, 1000, 70),
        ("sonstiges.pdf", "application/pdf", PDF, "other", 1190, 19, 1000, 190),
    ):
        metadata = {"receipt_date": str(sample_day), "category": category, "gross_cents": gross, "vat_rate": rate}
        claim = call(employee, "POST", path + "/receipts", 201, params={"revision": claim["revision"]},
                     files={"file": (filename, content, mime)}, data={"metadata": json.dumps(metadata)}).json()
        row = next(item for item in claim["receipts"] if item["filename"] == filename)
        assert (row["gross_cents"], row["net_cents"], row["vat_cents"]) == (gross, net, tax)
    claim = call(employee, "PUT", path, params={"revision": claim["revision"]},
                 json=payload | {"purpose": "Reiseanlass vor Einreichung bearbeitet"}).json()
    assert claim["purpose"] == "Reiseanlass vor Einreichung bearbeitet"
    claim = change(employee, claim, "submitted")
    change(manager, claim, "rejected", expected=422)
    claim = change(manager, claim, "rejected", "Bitte Reiseanlass präzisieren.")
    claim = call(employee, "PUT", path, params={"revision": claim["revision"]},
                 json=payload | {"purpose": "Anlass nach Rückfrage ergänzt und geprüft"}).json()
    claim = change(employee, claim, "submitted")
    claim = change(manager, claim, "approved")
    for row in claim["receipts"]:
        content = {"fahrt.jpg": JPEG, "hotel.png": PNG, "sonstiges.pdf": PDF}[row["filename"]]
        assert call(ledger, "GET", path + "/receipts/" + row["id"] + "/file").content == content
    claim = change(ledger, claim, "released")
    assert [row["to_status"] for row in claim["history"]] == ["draft", "submitted", "rejected", "submitted", "approved", "released"]
    assert all(row["actor_name"] and row["changed_at"] for row in claim["history"])
    assert "präzisieren" in claim["history"][2]["reason"]
    print("E2E: Administration, Initialpasswort, 3 Belege, Pauschale, Korrektur und Statusfolge geprüft", flush=True)
    tag = str(uuid4())
    call(ledger, "POST", "/api/reports/exports", 201, json={"id": tag})
    download = call(ledger, "GET", "/api/reports/exports/" + tag + "/file")
    row = next(line for line in csv_rows(download) if line["Personalnummer"] == "FINQA-01")
    assert row == {"Personalnummer": "FINQA-01", "Kostenstelle": "FINQA", "Gesamtbetrag": "38,40",
                   "MwSt 0 %": "0,00", "MwSt 7 %": "0,70", "MwSt 19 %": "1,90"}, row
    query = {"since": str(today), "until": str(today)}
    totals = call(ledger, "GET", "/api/reports/costs", params=query).json()
    assert {row["category"]: row["total_cents"] for row in totals if row["cost_center"] == "FINQA"} == {
        "allowance": 1080, "lodging": 1070, "other": 1190, "transport": 500}
    report = csv_rows(call(ledger, "GET", "/api/reports/costs", params=query | {"export": True}))
    assert sum(int(row["Gesamtbetrag"].replace(",", "")) for row in report if row["Kostenstelle"] == "FINQA") == 3840
    bad_range = call(ledger, "GET", "/api/reports/costs",
                     params={"since": str(sample_day), "until": str(sample_day)}).json()
    assert all(row["cost_center"] != "FINQA" for row in bad_range)
    assert call(employee, "GET", "/api/privacy").json()["account"]["id"] == initial["id"]
    print("E2E: Finanz-CSV 38,40 EUR, MwSt 0,00 / 0,70 / 1,90 EUR, Auswertungs-CSV und Freigabedatum stimmen", flush=True)

    # Separate boundary case with a current synthetic travel date so the submission deadline is repeatable.
    boundary_day = sample_day - timedelta(days=1)
    call(ledger, "PUT", f"/api/allowance-rates/{boundary_day}",
         json={"valid_from": str(boundary_day), "partial_cents": 1800, "full_cents": 3600})
    boundary_payload = payload | {
        "start_at": datetime.combine(boundary_day, datetime.min.time(), BERLIN).replace(hour=8).isoformat(),
        "end_at": datetime.combine(boundary_day, datetime.min.time(), BERLIN).replace(hour=16).isoformat(),
        "destination": "Finaler Abnahmefall acht Stunden", "meals": {},
    }
    boundary = call(employee, "POST", "/api/claims", 201, json=boundary_payload).json()
    boundary_path = f"/api/claims/{boundary['id']}"
    meta = {"receipt_date": str(boundary_day), "category": "other", "gross_cents": 1190, "vat_rate": 19}
    boundary = call(employee, "POST", boundary_path + "/receipts", 201, params={"revision": boundary["revision"]},
                    files={"file": ("acht-stunden.pdf", PDF, "application/pdf")},
                    data={"metadata": json.dumps(meta)}).json()
    times = (boundary["start_at"], boundary["end_at"])
    changed = call(employee, "PUT", boundary_path, params={"revision": boundary["revision"]},
                   json=boundary_payload | {"start_at": times[0], "end_at": times[1],
                                            "purpose": "Nur Anlass am Acht-Stunden-Fall geändert"}).json()
    assert (changed["start_at"], changed["end_at"]) == times
    assert (datetime.fromisoformat(times[1]) - datetime.fromisoformat(times[0])) == timedelta(hours=8)
    assert changed["allowances"] == []
    boundary = change(ledger, change(manager, change(employee, changed, "submitted"), "approved"), "released")
    assert boundary["allowances"] == []
    second_batch = str(uuid4())
    call(ledger, "POST", "/api/reports/exports", 201, json={"id": second_batch})
    second_csv = csv_rows(call(ledger, "GET", "/api/reports/exports/" + second_batch + "/file"))
    assert [row for row in second_csv if row["Personalnummer"] == "FINQA-01"] == [
        {"Personalnummer": "FINQA-01", "Kostenstelle": "FINQA", "Gesamtbetrag": "11,90",
         "MwSt 0 %": "0,00", "MwSt 7 %": "0,00", "MwSt 19 %": "1,90"}
    ]
    print("E2E Acht-Stunden-Grenze: gespeicherte Zeitpunkte, 0,00 EUR Pauschale und 11,90 EUR Finanz-CSV bestätigt", flush=True)
