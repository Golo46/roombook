"""Fehlerübersetzung des Gateways (Reengineering B-003, #42): Verhalten muss vor und nach der Zerlegung gleich sein."""
import asyncio
import json
import unittest

from src.gateway import GatewayError, MissingStorageObject, Settings, Supabase


def call(path, status, body, url="http://127.0.0.1:54321", secret="key"):
    async def transport(_url, _method, _headers, _body):
        return status, body

    return asyncio.run(Supabase(Settings(url, secret), transport=transport).request(path, "POST"))


def problem(code, message="", **extra):
    return json.dumps({"code": code, "message": message, **extra}).encode()


class GatewayErrorTest(unittest.TestCase):
    def assert_error(self, status, path, http_status, body, field=None):
        with self.assertRaises(GatewayError) as caught:
            call(path, http_status, body)
        self.assertEqual(caught.exception.status, status)
        self.assertEqual([f["field"] for f in caught.exception.fields], [field] if field else [])

    def test_success_and_allowed_status(self):
        self.assertEqual(call("/rest/v1/rpc/ef_claims", 200, b"{}"), b"{}")

    def test_business_error_with_field(self):
        self.assert_error(422, "/rest/v1/rpc/ef_admin", 400, problem("P0001", "422|Wähle eine aktive Kostenstelle."),
                          field="cost_center")
        self.assert_error(404, "/rest/v1/rpc/ef_claims", 400, problem("P0001", "404|Nicht gefunden."))

    def test_unknown_business_status_is_bad_gateway(self):
        self.assert_error(502, "/rest/v1/rpc/ef_claims", 400, problem("P0001", "500|x"))

    def test_constraints(self):
        self.assert_error(409, "/rest/v1/rpc/ef_claims", 409, problem("23P01"))
        self.assert_error(409, "/rest/v1/rpc/ef_admin", 409, problem("23505", 'dup "accounts_email_key"'), field="email")
        # B-001 (#40): Kontenoperationen heißen jetzt ef_admin_<aktion>
        self.assert_error(409, "/rest/v1/rpc/ef_admin_create_account", 409,
                          problem("23505", 'dup "accounts_personnel_no_key"'), field="personnel_no")
        self.assert_error(409, "/rest/v1/rpc/ef_claims", 409, problem("23505", 'dup "accounts_email_key"'))
        self.assert_error(422, "/rest/v1/rpc/ef_claims", 400, problem("23514"))

    def test_storage(self):
        with self.assertRaises(MissingStorageObject):
            call("/storage/v1/object/b/x", 400, problem("NoSuchKey"))
        self.assert_error(404, "/storage/v1/object/b/x", 404, b"kaputt")
        self.assert_error(502, "/rest/v1/rpc/ef_claims", 404, b"[1]")

    def test_configuration(self):
        for url in ("http://evil.example", "https://u:p@x.example", "https://x.example/pfad", "https://x.example/?a=1", ""):
            with self.assertRaises(GatewayError) as caught:
                call("/x", 200, b"{}", url=url)
            self.assertEqual(caught.exception.status, 503)
        with self.assertRaises(GatewayError):
            call("/x", 200, b"{}", secret="")
        self.assertEqual(call("/x", 200, b"{}", url="https://x.example/"), b"{}")


if __name__ == "__main__":
    unittest.main()
