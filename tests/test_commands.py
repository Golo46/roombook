"""Commands und Repositories (Reengineering B-008, #47) ohne Datenbank, mit Fake-Gateway. KI-unterstützt: Claude."""
import asyncio
import json
import unittest
from datetime import date
from uuid import UUID

from fastapi import HTTPException

from src.commands import ListClaims, SaveCenter, SaveRate, SaveReceipt
from src.models import Center, Rate, Transition
from src.repositories import AdminRepository, ClaimRepository

CLAIM = UUID("11111111-1111-4111-8111-111111111111")
RECEIPT = UUID("22222222-2222-4222-8222-222222222222")
PDF = b"%PDF-1.4\n%%EOF"
METADATA = json.dumps({"receipt_date": "2026-12-01", "category": "transport", "gross_cents": 1190, "vat_rate": 19})


class FakeGateway:
    """Zeichnet die RPC-Aufrufe und Uploads in Aufrufreihenfolge auf."""

    def __init__(self):
        self.calls = []

    async def rpc(self, area, operation, token, **payload):
        self.calls.append(("rpc", area, operation, token, payload))
        return {"ok": operation}

    async def upload(self, path, body, media_type):
        self.calls.append(("upload", path, len(body), media_type))


class FakeUpload:
    def __init__(self, filename, body):
        self.filename, self.body, self.closed = filename, body, False

    async def read(self, _size):
        return self.body

    async def close(self):
        self.closed = True


def run(command):
    return asyncio.run(command.execute())


class RepositoryContractTest(unittest.TestCase):
    """Die Repositories senden dieselben Nutzdaten wie die Routen vor dem Reengineering."""

    def test_transition_payload(self):
        gateway = FakeGateway()
        asyncio.run(ClaimRepository(gateway, "s").transition(CLAIM, 3, Transition(status="rejected", reason="x")))
        self.assertEqual(gateway.calls, [("rpc", "claims", "transition", "s",
                                          {"id": str(CLAIM), "revision": 3, "status": "rejected", "reason": "x"})])

    def test_list_payload(self):
        gateway = FakeGateway()
        asyncio.run(ClaimRepository(gateway, "s").list(inbox=True, limit=5, offset=0, search="", status=None,
                                                       since=date(2026, 1, 1), until=None))
        self.assertEqual(gateway.calls[0][4], {"inbox": True, "limit": 5, "offset": 0, "search": "",
                                               "status_filter": None, "since": "2026-01-01", "until": None})

    def test_token_is_read_lazily(self):
        gateway, reads = FakeGateway(), []
        repository = AdminRepository(gateway, lambda: reads.append(1) or "lazy")
        self.assertEqual(reads, [])
        asyncio.run(repository.retention())
        self.assertEqual((reads, gateway.calls[0][3], gateway.calls[0][4]), ([1], "lazy", {}))


class ListClaimsTest(unittest.TestCase):
    def test_rejects_reversed_period_before_any_call(self):
        gateway = FakeGateway()
        with self.assertRaises(HTTPException) as caught:
            run(ListClaims(ClaimRepository(gateway, "s"), False, 25, 0, "", None, date(2026, 2, 1), date(2026, 1, 1)))
        self.assertEqual(caught.exception.status_code, 422)
        self.assertEqual(gateway.calls, [])


class SaveReceiptTest(unittest.TestCase):
    def test_new_receipt_reserves_uploads_then_saves(self):
        gateway, upload = FakeGateway(), FakeUpload("C:\\Belege\\fahrt.pdf", PDF)
        run(SaveReceipt(ClaimRepository(gateway, "s"), gateway, CLAIM, METADATA, upload, revision=2))
        reserve, stored, saved = gateway.calls
        self.assertEqual(reserve[2], "reserve_file")
        path = reserve[4]["object_path"]
        self.assertTrue(path.startswith(f"{CLAIM}/"))
        self.assertEqual(stored, ("upload", path, len(PDF), "application/pdf"))
        self.assertEqual(saved[2], "add_receipt")
        self.assertEqual(saved[4]["filename"], "fahrt.pdf")
        self.assertEqual((saved[4]["object_path"], saved[4]["revision"], saved[4]["gross_cents"]), (path, 2, 1190))
        self.assertTrue(upload.closed)

    def test_edit_without_file_only_saves(self):
        gateway = FakeGateway()
        run(SaveReceipt(ClaimRepository(gateway, "s"), gateway, CLAIM, METADATA, None, RECEIPT, 4))
        self.assertEqual([call[2] for call in gateway.calls], ["edit_receipt"])
        self.assertEqual(gateway.calls[0][4]["receipt_id"], str(RECEIPT))
        self.assertNotIn("object_path", gateway.calls[0][4])

    def test_invalid_metadata_and_files_are_rejected_without_calls(self):
        cases = [
            ('{"category":"food"}', FakeUpload("a.pdf", PDF)),
            (METADATA, FakeUpload("x" * 161 + ".pdf", PDF)),
            (METADATA, FakeUpload("beleg.pdf", b"kein pdf")),
        ]
        for metadata, upload in cases:
            gateway = FakeGateway()
            with self.assertRaises(HTTPException) as caught:
                run(SaveReceipt(ClaimRepository(gateway, "s"), gateway, CLAIM, metadata, upload))
            self.assertEqual(caught.exception.status_code, 422)
            self.assertEqual(gateway.calls, [])


class PathConsistencyTest(unittest.TestCase):
    def test_center_and_rate_must_match_the_path(self):
        gateway = FakeGateway()
        admin = AdminRepository(gateway, "s")
        rate = Rate(valid_from=date(2026, 1, 1), partial_cents=1400, full_cents=2800)
        for command in (SaveCenter(admin, "A1", Center(code="B2", name="B")),
                        SaveRate(admin, date(2026, 2, 1), rate)):
            with self.assertRaises(HTTPException) as caught:
                run(command)
            self.assertEqual(caught.exception.status_code, 422)
        self.assertEqual(gateway.calls, [])
        run(SaveRate(admin, date(2026, 1, 1), rate))
        self.assertEqual(gateway.calls[0][2], "add_rate")


if __name__ == "__main__":
    unittest.main()
