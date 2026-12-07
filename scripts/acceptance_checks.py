"""Role, file and lifecycle checks for the disposable localhost CI stack."""

import asyncio
import csv
import io
import os
import subprocess
from base64 import b64decode
from datetime import date, timedelta
from uuid import UUID, uuid4

import httpx

from scripts.benchmark import BENCH_PASSWORD
from src.api import scheduled_cleanup
from src.gateway import GatewayError, Settings, Supabase, local_http

API = "http://localhost:5173"
STORAGE = "http://127.0.0.1:54321"
POSTGRES = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
PDF = b"%PDF-1.4\n% Synthetischer Beleg\n%%EOF\n"
PNG = b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAARnQU1BAACx"
    "jwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAANSURBVBhXY/j///9/AAn7A/0FQ0XKAAAAAElF"
    "TkSuQmCC"
)
JPEG = b64decode(
    "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsK"
    "CwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQU"
    "FBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAEDASIA"
    "AhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQA"
    "AAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3"
    "ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWm"
    "p6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEA"
    "AwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSEx"
    "BhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElK"
    "U1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3"
    "uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD9U6KK"
    "KAP/2Q=="
)


def sql(query, **variables):
    flags = [part for key, value in variables.items() for part in ("-v", f"{key}={value}")]
    result = subprocess.run(["psql", POSTGRES, "-XqAt", "-v", "ON_ERROR_STOP=1", *flags],
                            input=query, capture_output=True, text=True, check=True)
    return result.stdout.strip()


def checked(client, method, path, status=200, **kwargs):
    response = client.request(method, path, **kwargs)
    assert response.status_code == status, f"{method} {path}: {response.status_code}, erwartet {status}: {response.text[:220]}"
    return response


def signed_in(stack, email):
    client = stack.enter_context(httpx.Client(base_url=API, headers={"Origin": API}, trust_env=False))
    data = checked(client, "POST", "/api/session", json={"email": email, "password": BENCH_PASSWORD}).json()
    return client, data


def transition(client, trip, status, reason=None, http_status=200):
    payload = {"status": status}
    if reason is not None:
        payload["reason"] = reason
    return checked(client, "POST", f"/api/claims/{trip['id']}/transitions", http_status,
                   params={"revision": trip["revision"]}, json=payload).json()


def receipt_claim(client, start_hour, days_ago=2):
    day = date.today() - timedelta(days=days_ago)
    payload = {
        "start_at": f"{day}T{start_hour:02}:00:00+00:00",
        "end_at": f"{day}T{start_hour + 1:02}:00:00+00:00",
        "destination": "Synthetische Freigabeprüfung", "purpose": "Isolierter Prüflauf",
        "cost_center": "TEST", "overnight": False, "meals": {},
    }
    return checked(client, "POST", "/api/claims", 201, json=payload).json()


def check_public_data_permissions(object_path):
    key = os.environ["EXPENSEFLOW_TEST_PUBLIC_KEY"]
    headers = {"apikey": key}
    if key.startswith("eyJ"):
        headers["Authorization"] = "Bearer " + key
    with httpx.Client(base_url=STORAGE, headers=headers, trust_env=False) as public:
        denied = checked(public, "GET", "/rest/v1/claims", 406, headers={"Accept-Profile": "expenseflow"})
        assert denied.json()["code"] == "PGRST106"
        for area, action in {"identity": "current", "claims": "list", "admin": "centers",
                             "reports": "privacy", "retention": "due"}.items():
            response = public.post(f"/rest/v1/rpc/ef_{area}", json={"p_action": action, "p_data": {}})
            assert response.status_code in {401, 403, 404}, f"RPC-Berechtigung {area}: {response.status_code}"
            assert response.json().get("code") in {"42501", "PGRST202"}
        response = public.get(f"/storage/v1/object/authenticated/expenseflow-receipts/{object_path}")
        assert 400 <= response.status_code < 500 and response.content != PDF
    print("Data API, fünf RPCs und privater Belegzugriff mit öffentlichem Schlüssel abgewiesen", flush=True)


def download_csv(client, path):
    response = checked(client, "GET", path)
    assert response.headers["content-type"].startswith("text/csv")
    assert response.headers["content-disposition"].startswith("attachment;")
    rows = list(csv.DictReader(io.StringIO(response.content.decode("utf-8-sig")), delimiter=";"))
    assert rows
    return response.content


def check_workflow_and_roles(stack):
    employee, owner = signed_in(stack, "bench-299@example.test")
    peer, _ = signed_in(stack, "bench-298@example.test")
    manager, _ = signed_in(stack, "bench-manager@example.test")
    accounting, _ = signed_in(stack, "bench-accounting@example.test")
    admin, executive = signed_in(stack, "bench-admin@example.test")
    anonymous = stack.enter_context(httpx.Client(base_url=API, headers={"Origin": API}, trust_env=False))
    docs = checked(anonymous, "GET", "/api/docs")
    assert "Swagger UI" in docs.text
    schema = checked(anonymous, "GET", "/api/openapi.json").json()
    assert schema["components"]["securitySchemes"]["ExpenseFlowSession"]["in"] == "cookie"
    paths = schema["paths"]
    for route, media in (("/api/claims/{claim_id}/receipts/{receipt_id}/file", "application/pdf"),
                         ("/api/reports/costs", "text/csv"), ("/api/reports/exports/{export_id}/file", "text/csv"),
                         ("/api/privacy", "application/json")):
        assert media in paths[route]["get"]["responses"]["200"]["content"]
    checked(employee, "GET", "/api/claims/ungueltige-kennung", 422)
    checked(accounting, "GET", "/api/reports/costs?since=ungueltig&until=2026-12-03", 422)
    checked(admin, "PUT", "/api/retention", 422, json={"years": "2"})

    lead = checked(admin, "POST", "/api/accounts", 201, json={
        "email": "other-supervisor@example.test", "name": "Zweite synthetische Führungskraft",
        "personnel_no": "QA-FK", "cost_center": "TEST", "role": "supervisor", "manager_id": executive["id"],
        "password": BENCH_PASSWORD,
    }).json()
    other_manager, initial = signed_in(stack, lead["email"])
    assert initial["must_change"]
    checked(other_manager, "GET", "/api/claims", 401)
    checked(other_manager, "PUT", "/api/session/password", json={
        "current_password": BENCH_PASSWORD, "password": "Synthetisches Folgepasswort 7",
    })

    trip = receipt_claim(employee, 3)
    path = f"/api/claims/{trip['id']}"
    receipt_day = trip["start_at"][:10]
    metadata = f'{{"receipt_date":"{receipt_day}","category":"other","gross_cents":1299,"vat_rate":19}}'
    trip = checked(employee, "POST", path + "/receipts", 201, params={"revision": trip["revision"]},
                   data={"metadata": metadata}, files={"file": ("test.pdf", PDF, "application/pdf")}).json()
    receipt_id = trip["receipts"][0]["id"]
    assert trip["receipts"][0]["net_cents"] == 1092
    assert trip["receipts"][0]["vat_cents"] == 207
    file_path = f"{path}/receipts/{receipt_id}/file"
    storage_path = sql("select object_path from expenseflow.receipts where id = :'receipt'::uuid;",
                       receipt=str(UUID(receipt_id)))
    assert storage_path.startswith(trip["id"] + "/")
    assert checked(employee, "GET", file_path).content == PDF
    for extension, content_type, file_content, category, rate in (
        ("png", "image/png", PNG, "lodging", 7), ("jpg", "image/jpeg", JPEG, "transport", 0),
    ):
        name = f"test.{extension}"
        form = f'{{"receipt_date":"{receipt_day}","category":"{category}","gross_cents":1070,"vat_rate":{rate}}}'
        trip = checked(employee, "POST", path + "/receipts", 201, params={"revision": trip["revision"]},
                       data={"metadata": form}, files={"file": (name, file_content, content_type)}).json()
        receipt = next(row for row in trip["receipts"] if row["filename"] == name)
        assert receipt["vat_cents"] == (70 if rate == 7 else 0)
        downloaded = checked(employee, "GET", f"{path}/receipts/{receipt['id']}/file")
        assert downloaded.headers["content-type"] == content_type
        assert downloaded.content == file_content
    for viewer in (peer, manager, other_manager, accounting, admin):
        checked(viewer, "GET", path, 404)
        checked(viewer, "GET", file_path, 404)
    checked(anonymous, "GET", file_path, 401)
    transition(employee, receipt_claim(employee, 3, days_ago=-1), "submitted", http_status=422)
    transition(employee, receipt_claim(employee, 3, days_ago=200), "submitted", http_status=422)
    for viewer in (employee, peer, manager, accounting):
        checked(viewer, "GET", "/api/accounts", 403)
        checked(viewer, "GET", "/api/retention", 403)
    for viewer in (employee, peer, manager, admin):
        checked(viewer, "GET", "/api/reports/exports", 403)
    check_public_data_permissions(storage_path)

    submitted = transition(employee, trip, "submitted")
    transition(employee, submitted, "approved", http_status=403)
    transition(accounting, submitted, "approved", http_status=404)
    transition(admin, submitted, "approved", http_status=404)
    transition(other_manager, submitted, "approved", http_status=404)
    assert checked(manager, "GET", file_path).content == PDF
    checked(employee, "DELETE", f"{path}/receipts/{receipt_id}", 409)
    transition(manager, submitted, "rejected", http_status=422)
    rejected = transition(manager, submitted, "rejected", "Beleg erneut geprüft")
    editable_fields = ("start_at", "end_at", "destination", "cost_center", "overnight", "meals")
    updated = checked(employee, "PUT", path, params={"revision": rejected["revision"]},
                      json={key: rejected[key] for key in editable_fields} | {"purpose": "Nach Zurückweisung geändert"}).json()
    assert updated["purpose"] == "Nach Zurückweisung geändert"
    approved = transition(manager, transition(employee, updated, "submitted"), "approved")
    assert checked(accounting, "GET", file_path).content == PDF
    rejected_by_accounting = transition(accounting, approved, "rejected", "Buchhaltung hat Rückfrage")
    approved = transition(manager, transition(employee, rejected_by_accounting, "submitted"), "approved")
    released = transition(accounting, approved, "released")
    assert released["status"] == "released"
    assert [entry["to_status"] for entry in released["history"]] == [
        "draft", "submitted", "rejected", "submitted", "approved", "rejected", "submitted", "approved", "released",
    ]
    transition(accounting, released, "approved", http_status=409)

    own_accounting_trip = transition(accounting, receipt_claim(accounting, 5), "submitted")
    approved_accounting_trip = transition(admin, own_accounting_trip, "approved")
    transition(accounting, approved_accounting_trip, "released", http_status=403)
    executive_trip = transition(admin, receipt_claim(admin, 5), "submitted")
    assert transition(accounting, executive_trip, "approved")["status"] == "approved"

    today = date.today()
    date_filter = f"?since={today - timedelta(days=2)}&until={today + timedelta(days=1)}"
    totals = checked(accounting, "GET", "/api/reports/costs" + date_filter).json()
    assert any(line["category"] == "other" and line["total_cents"] == 1299 for line in totals)
    download_csv(accounting, "/api/reports/costs" + date_filter + "&export=true")
    boundary_contact, _ = signed_in(stack, "bench-297@example.test")
    checked(admin, "POST", "/api/cost-centers", 201, json={"code": "QA8H", "name": "Acht-Stunden-Grenze"})
    for offset, end, allowance in ((42, "16:59", 0), (43, "17:00", 0), (44, "17:01", 1400)):
        day = today - timedelta(days=offset)
        trip_limit = checked(boundary_contact, "POST", "/api/claims", 201, json={
            "start_at": f"{day}T09:00:00Z", "end_at": f"{day}T{end}:00Z",
            "destination": "Grenztest", "purpose": "Acht-Stunden-Grenze", "cost_center": "QA8H",
            "overnight": False, "meals": {},
        }).json()
        assert sum(entry["cents"] for entry in trip_limit["allowances"]) == allowance
        approved_limit = transition(manager, transition(boundary_contact, trip_limit, "submitted"), "approved")
        released_limit = transition(accounting, approved_limit, "released")
        assert sum(entry["cents"] for entry in released_limit["allowances"]) == allowance

    batch = {"id": str(uuid4())}
    checked(accounting, "POST", "/api/reports/exports", 201, json=batch)
    checked(accounting, "POST", "/api/reports/exports", 201, json=batch)
    export_path = "/api/reports/exports/" + batch["id"] + "/file"
    export = download_csv(accounting, export_path)
    assert export == download_csv(accounting, export_path)
    rows = csv.DictReader(io.StringIO(export.decode("utf-8-sig")), delimiter=";")
    boundary_totals = [row["Gesamtbetrag"] for row in rows
                       if row["Kostenstelle"] == "QA8H"]
    assert sorted(boundary_totals) == ["0,00", "0,00", "14,00"], boundary_totals
    print("Acht-Stunden-Grenze: 0,00 / 0,00 / 14,00 EUR in API und Finanzexport", flush=True)
    checked(accounting, "POST", "/api/reports/exports", 409, json={"id": str(uuid4())})
    checked(peer, "GET", export_path, 403)
    privacy = checked(employee, "GET", "/api/privacy")
    assert privacy.headers["content-disposition"].startswith("attachment;")
    assert privacy.json()["account"]["id"] == owner["id"]
    assert all(claim["employee_id"] == owner["id"] for claim in privacy.json()["claims"])
    assert {"password_hash", "token_hash", "locked_until"}.isdisjoint(privacy.json()["account"])
    checked(employee, "DELETE", "/api/session", 204)
    checked(employee, "GET", file_path, 401)
    print("Rollen, Abrechnung, Freigabe, CSV, privater Beleg und persönlicher Datenexport geprüft", flush=True)
    return accounting, admin, path, file_path, released["id"], storage_path


async def check_cleanup(accounting, admin, path, file_path, claim_id, storage_path):
    settings = Settings.local()
    assert settings.url == STORAGE
    service = Supabase(settings)
    assert await service.download(storage_path) == PDF
    assert checked(admin, "PUT", "/api/retention", json={"years": 2}).json()["retention_years"] == 2
    sql(
        "update expenseflow.claims set released_at = now() - interval '4 years' where id = :'claim'::uuid;",
        claim=str(UUID(claim_id)),
    )

    def queued():
        return sql("select exists(select from expenseflow.receipt_files where object_path = :'object');",
                   object=storage_path) == "t"

    for simulated_status in (503, 200):
        async def storage_fault(url, method, headers, body):
            if method == "DELETE" and "/storage/v1/object/" in url:
                return simulated_status, b"[]"
            return await local_http(url, method, headers, body)

        try:
            await scheduled_cleanup(Supabase(settings, storage_fault))
        except GatewayError as error:
            assert error.status == 502
        else:
            raise AssertionError("Die simulierte Storage-Störung wurde nicht erkannt.")
        assert queued()
        assert await service.download(storage_path) == PDF
    checked(accounting, "GET", path, 404)
    checked(accounting, "GET", file_path, 404)
    await scheduled_cleanup(service)
    assert not queued()
    try:
        await service.download(storage_path)
    except GatewayError as error:
        assert error.status == 404
    else:
        raise AssertionError("Der Beleg ist nach der Bereinigung weiterhin abrufbar.")
    assert await service.purge() == 0
    print("Ablauf, tatsächliche Storage-Löschung, HTTP-Fehler, falscher Erfolg und erneuter Lauf geprüft", flush=True)


def main():
    from contextlib import ExitStack

    with ExitStack() as stack:
        asyncio.run(check_cleanup(*check_workflow_and_roles(stack)))


if __name__ == "__main__":
    main()
