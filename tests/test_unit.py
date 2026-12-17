import csv
import io
import json
import unittest
from datetime import datetime

from src.domain import berlin_local_time, make_csv, money, normalized_email, password_size, receipt_type, spreadsheet_text
from src.gateway import GatewayError, Settings, Supabase


class TestDomain(unittest.TestCase):
    def test_pdf_with_real_header_and_trailer(self):
        self.assertEqual(receipt_type(b"%PDF-1.7\nsample\n%%EOF\n", "beleg.PDF"), "application/pdf")

    def test_wrong_signature_extension_and_size_rejected(self):
        for body, name in [
            (b"hello", "beleg.pdf"),
            (b"%PDF-1.7\nsample\n%%EOF", "beleg.png"),
            (b"%PDF-1.7\n" + b"a" * 5_000_000 + b"%%EOF", "beleg.pdf"),
            (b"", "beleg.jpg"),
        ]:
            with self.subTest(name=name), self.assertRaises(ValueError):
                receipt_type(body, name)

    def test_receipt_file_types(self):
        png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDRdata\x00\x00\x00\x00IEND\xaeB\x60\x82"
        jpeg = b"\xff\xd8\xffpayload\xff\xd9"
        self.assertEqual(receipt_type(png, "image.png"), "image/png")
        self.assertEqual(receipt_type(jpeg, "image.jpeg"), "image/jpeg")

    def test_timezone_conversion(self):
        winter = berlin_local_time(datetime.fromisoformat("2026-01-10T08:00+00:00"))
        summer = berlin_local_time(datetime.fromisoformat("2026-06-10T08:00+00:00"))
        self.assertEqual((winter.hour, summer.hour), (9, 10))
        with self.assertRaises(ValueError):
            berlin_local_time(datetime(2026, 1, 1))

    def test_cent_conversion_and_csv_escaping(self):
        document = make_csv(("Personalnummer", "Betrag"), [(spreadsheet_text("=42;falsch"), money(1))])
        values = list(csv.reader(io.StringIO(document.decode("utf-8-sig")), delimiter=";"))
        self.assertEqual(values[1], ["'=42;falsch", "0,01"])
        self.assertEqual(money(-101), "-1,01")

    def test_login_inputs(self):
        self.assertEqual(normalized_email(" A@EXAMPLE.TEST "), "a@example.test")
        with self.assertRaises(ValueError):
            normalized_email("name.example.test")
        self.assertEqual(password_size("a" * 72), "a" * 72)
        with self.assertRaises(ValueError):
            password_size("ä" * 37)


def run_without_io(coroutine):
    """Drive the gateway with immediate test transports without opening sockets."""
    try:
        coroutine.send(None)
    except StopIteration as done:
        return done.value
    finally:
        coroutine.close()
    raise AssertionError("A gateway unit test unexpectedly awaited external I/O.")


class TestGateway(unittest.TestCase):
    def test_rpc_uses_postgrest_gateway_and_keeps_secret_in_header(self):
        calls = []

        async def transport(url, method, headers, payload):
            calls.append((url, method, headers, json.loads(payload)))
            return 200, b'{"status":"draft"}'

        service = Supabase(Settings("https://example.test", "sb_secret_fixture"), transport)
        result = run_without_io(service.rpc("claims", "create", "session", purpose="Test"))
        self.assertEqual(result, {"status": "draft"})
        # B-001 (#40): eine SQL-Funktion je Operation statt Dispatcher mit p_action
        self.assertEqual(calls[0][0], "https://example.test/rest/v1/rpc/ef_claim_create")
        self.assertEqual(calls[0][2]["apikey"], "sb_secret_fixture")
        self.assertEqual(calls[0][3], {"p_token": "session", "p_data": {"purpose": "Test"}})

    def test_unsplit_areas_still_use_their_dispatcher(self):
        calls = []

        async def transport(url, method, headers, payload):
            calls.append((url, json.loads(payload)))
            return 200, b"[]"

        service = Supabase(Settings("https://example.test", "sb_secret_fixture"), transport)
        run_without_io(service.rpc("reports", "exports", "session"))
        run_without_io(service.rpc("retention", "due"))
        self.assertEqual(calls[0], ("https://example.test/rest/v1/rpc/ef_reports",
                                    {"p_action": "exports", "p_token": "session", "p_data": {}}))
        self.assertEqual(calls[1], ("https://example.test/rest/v1/rpc/ef_retention",
                                    {"p_action": "due", "p_data": {}}))

    def test_constraint_error_translation(self):
        async def transport(*_):
            return 400, b'{"code":"P0001","message":"409|Konflikt."}'

        service = Supabase(Settings("https://example.test", "sb_secret_fixture"), transport)
        with self.assertRaises(GatewayError) as failure:
            run_without_io(service.rpc("claims", "transition"))
        self.assertEqual((failure.exception.status, failure.exception.message), (409, "Konflikt."))

    def test_cleanup_acknowledges_only_after_storage_success(self):
        requests = []

        async def transport(url, method, headers, payload):
            requests.append(method + " " + url)
            if method == "DELETE":
                self.assertEqual(json.loads(payload), {"prefixes": ["claim/path"]})
                return 503, b"{}"
            return 200, b'["claim/path"]'

        service = Supabase(Settings("https://example.test", "sb_secret_fixture"), transport)
        with self.assertRaises(GatewayError):
            run_without_io(service.purge())
        self.assertEqual(len(requests), 2)

    def test_cleanup_only_acknowledges_an_explicitly_missing_object(self):
        for storage_status, problem, expected_count in (
            (400, {"statusCode": "404", "error": "not_found", "message": "Object not found"}, 1),
            (404, {"code": "NoSuchKey", "message": "Object not found"}, 1),
            (404, {"code": "NoSuchBucket", "message": "Bucket not found"}, 0),
            (400, {"message": "Invalid request"}, 0),
            (200, {"name": "file"}, 0),
        ):
            acknowledged = []

            async def transport(url, method, _headers, payload):
                if method == "DELETE":
                    return 200, b"[]"
                if method == "GET":
                    self.assertIn("/object/info/authenticated/", url)
                    return storage_status, json.dumps(problem).encode()
                if json.loads(payload)["p_action"] == "due":
                    return 200, b'["claim/file"]'
                acknowledged.extend(json.loads(payload)["p_data"]["paths"])
                return 200, b"null"

            service = Supabase(Settings("https://example.test", "sb_secret_fixture"), transport)
            with self.subTest(problem=problem):
                if expected_count:
                    self.assertEqual(run_without_io(service.purge()), expected_count)
                    self.assertEqual(acknowledged, ["claim/file"])
                else:
                    with self.assertRaises(GatewayError):
                        run_without_io(service.purge())
                    self.assertEqual(acknowledged, [])


if __name__ == "__main__":
    unittest.main()
