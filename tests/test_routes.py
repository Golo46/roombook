"""API-Routen gegen einen nachgebildeten Datendienst (Reengineering B-010, #49), KI-unterstützt: Claude.

Prüft je Route: richtige Operation mit richtigen Nutzdaten, Statuscode, CSV-/Datei-Antworten und Fehlerformat.
Ohne Datenbank lauffähig; die fachlichen Regeln selbst prüfen tests/db.sql und die Abnahmeprüfung (33 AK).
"""
import unittest
from types import SimpleNamespace

from fastapi.testclient import TestClient

from src.api import app
from src.gateway import GatewayError

CLAIM = "11111111-1111-4111-8111-111111111111"
RECEIPT = "22222222-2222-4222-8222-222222222222"
ACCOUNT = "7a581ed1-703f-49fd-bded-6ad92e9e2d68"
CLAIM_JSON = {
    "id": CLAIM, "employee_id": ACCOUNT, "employee_name": "Test", "destination": "Rom",
    "start_at": "2026-03-16T07:00:00Z", "end_at": "2026-03-16T11:00:00Z", "status": "draft", "cost_center": "TEST",
    "purpose": "Test", "overnight": False,
    "meals": {}, "receipts": [], "allowances": [], "history": [], "revision": 0,
}
ACCOUNT_JSON = {"id": ACCOUNT, "email": "a@example.test", "name": "A", "personnel_no": "1", "role": "admin",
                "cost_center": "TEST", "manager_id": None, "executive": True, "active": True}
ANSWERS = {
    ("claims", "list"): [], ("claims", "detail"): CLAIM_JSON, ("claims", "create"): CLAIM_JSON,
    ("claims", "edit"): CLAIM_JSON, ("claims", "transition"): CLAIM_JSON, ("claims", "delete_receipt"): CLAIM_JSON,
    ("claims", "download"): {"object_path": "p/1", "filename": "beleg ä.pdf", "media_type": "application/pdf"},
    ("admin", "centers"): [{"code": "TEST", "name": "Test", "active": True}], ("admin", "accounts"): [],
    ("admin", "delete_account"): None, ("admin", "rates"): [], ("admin", "retention"): {"retention_years": 8},
    ("reports", "overview"): [{"cost_center": "=TEST", "category": "allowance", "total_cents": 1234}],
    ("reports", "exports"): [], ("reports", "create_export"): {"id": CLAIM},
    ("reports", "download_export"): [{"personnel_no": "+1", "cost_center": "TEST", "total_cents": 100,
                                      "vat_0_cents": 0, "vat_7_cents": 7, "vat_19_cents": 19}],
    ("reports", "privacy"): {"account": {"name": "A"}},
    ("identity", "current"): ACCOUNT_JSON, ("identity", "change_password"): ACCOUNT_JSON, ("identity", "logout"): None,
}


class FakeService:
    def __init__(self):
        self.settings = SimpleNamespace(origin="http://testserver", secure_cookie=False)
        self.calls = []

    async def rpc(self, area, operation, token, **payload):
        self.calls.append((area, operation, payload))
        if (area, operation) == ("claims", "detail") and payload["id"] == RECEIPT:
            raise GatewayError(404, "Die Abrechnung wurde nicht gefunden.")
        return ANSWERS[(area, operation)]

    async def download(self, path):
        return b"%PDF-1.4\n%%EOF"


def client(service):
    async def configured(scope, receive, send):
        scope["ef_gateway"] = service
        await app(scope, receive, send)
    return TestClient(configured, headers={"Origin": "http://testserver"}, cookies={"expenseflow_session": "s" * 43})


class ClaimRoutesTest(unittest.TestCase):
    def setUp(self):
        self.service = FakeService()
        self.client = client(self.service)

    def last(self):
        return self.service.calls[-1]

    def test_claim_routes_call_one_operation_each(self):
        trip = {"start_at": "2026-03-16T08:00:00+01:00", "end_at": "2026-03-16T12:00:00+01:00",
                "destination": "Rom", "purpose": "Kundentermin", "cost_center": "TEST"}
        self.assertEqual(self.client.get("/api/claims?inbox=true&status=submitted").status_code, 200)
        self.assertEqual(self.last()[1:], ("list", {"inbox": True, "limit": 25, "offset": 0, "search": "",
                                                    "status_filter": "submitted", "since": None, "until": None}))
        self.assertEqual(self.client.post("/api/claims", json=trip).status_code, 201)
        self.assertEqual(self.last()[2]["start_at"], "2026-03-16T07:00:00+00:00")
        self.assertEqual(self.client.get("/api/claims/" + CLAIM).json()["destination"], "Rom")
        self.assertEqual(self.client.put(f"/api/claims/{CLAIM}?revision=4", json=trip).status_code, 200)
        self.assertEqual((self.last()[1], self.last()[2]["revision"]), ("edit", 4))
        self.client.post(f"/api/claims/{CLAIM}/transitions", json={"status": "rejected", "reason": " fehlt "})
        self.assertEqual(self.last()[2], {"id": CLAIM, "revision": None, "status": "rejected", "reason": "fehlt"})
        self.client.delete(f"/api/claims/{CLAIM}/receipts/{RECEIPT}?revision=2")
        self.assertEqual(self.last()[1:], ("delete_receipt", {"id": CLAIM, "receipt_id": RECEIPT, "revision": 2}))

    def test_not_found_keeps_the_error_format(self):
        response = self.client.get("/api/claims/" + RECEIPT)
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"detail": "Die Abrechnung wurde nicht gefunden."})

    def test_receipt_file_is_an_attachment(self):
        response = self.client.get(f"/api/claims/{CLAIM}/receipts/{RECEIPT}/file")
        self.assertEqual(response.headers["content-type"], "application/pdf")
        self.assertIn("filename*=UTF-8''beleg%20%C3%A4.pdf", response.headers["content-disposition"])

    def test_missing_session_is_rejected_before_any_call(self):
        anonymous = TestClient(app, headers={"Origin": "http://testserver"})
        self.assertEqual(anonymous.get("/api/claims").status_code, 401)


class AdminAndReportRoutesTest(unittest.TestCase):
    def setUp(self):
        self.service = FakeService()
        self.client = client(self.service)

    def test_admin_routes(self):
        self.assertEqual(self.client.get("/api/cost-centers").json()[0]["code"], "TEST")
        self.assertEqual(self.client.get("/api/accounts").json(), [])
        self.assertEqual(self.client.delete("/api/accounts/" + ACCOUNT).status_code, 200)
        self.assertEqual(self.client.get("/api/allowance-rates").json(), [])
        self.assertEqual(self.client.get("/api/retention").json(), {"retention_years": 8})
        self.assertEqual(self.client.put("/api/retention", json={"years": 10}).status_code, 200)
        self.assertEqual(self.service.calls[-1], ("admin", "retention", {"years": 10}))
        mismatch = self.client.put("/api/cost-centers/OTHER", json={"code": "TEST", "name": "x"})
        self.assertEqual(mismatch.status_code, 422)

    def test_cost_report_and_csv_export_neutralise_formulas(self):
        period = "/api/reports/costs?since=2026-01-01&until=2026-12-31"
        self.assertEqual(self.client.get(period).json()[0]["total_cents"], 1234)
        csv = self.client.get(period + "&export=true")
        self.assertEqual(csv.headers["content-type"].split(";")[0], "text/csv")
        self.assertIn("'=TEST", csv.content.decode("utf-8-sig"))
        self.assertIn("Verpflegungspauschalen", csv.content.decode("utf-8-sig"))

    def test_finance_export_and_privacy_download(self):
        self.assertEqual(self.client.get("/api/reports/exports").json(), [])
        self.assertEqual(self.client.post("/api/reports/exports", json={"id": CLAIM}).status_code, 201)
        finance = self.client.get(f"/api/reports/exports/{CLAIM}/file").content.decode("utf-8-sig")
        self.assertIn("'+1", finance)
        self.assertIn("0,19", finance)
        privacy = self.client.get("/api/privacy")
        self.assertIn("expenseflow-meine-daten.json", privacy.headers["content-disposition"])
        self.assertEqual(privacy.json(), {"account": {"name": "A"}})

    def test_session_routes(self):
        self.assertEqual(self.client.get("/api/session").json()["id"], ACCOUNT)
        changed = self.client.put("/api/session/password", json={"current_password": "x", "password": "y" * 12})
        self.assertEqual(changed.status_code, 200)
        self.assertEqual(self.client.delete("/api/session").status_code, 204)
        self.assertEqual(self.service.calls[-1][:2], ("identity", "logout"))
        self.assertEqual(self.client.get("/api/health").json(), {"status": "ok"})


if __name__ == "__main__":
    unittest.main()
