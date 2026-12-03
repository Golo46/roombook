import unittest
from datetime import date
from types import SimpleNamespace

from fastapi.testclient import TestClient
from pydantic import ValidationError

from src.api import app
from src.models import Receipt, Trip


TRIP = {
    "start_at": "2026-03-29T01:00:00+01:00",
    "end_at": "2026-03-29T09:00:00+02:00",
    "destination": "Testziel",
    "purpose": "Synthetischer Reiseanlass",
    "cost_center": "100",
}


class TestInputValidation(unittest.TestCase):
    def test_valid_travel_uses_calendar_dates_for_meals(self):
        trip = Trip.model_validate(TRIP | {"meals": {"2026-03-29": {"breakfast": True}}})
        self.assertTrue(trip.meals[date(2026, 3, 29)].breakfast)
        self.assertEqual(trip.model_dump(mode="json")["meals"]["2026-03-29"]["lunch"], False)

    def test_unordered_dates_and_meals_outside_trip_are_rejected(self):
        for extra in [
            {"end_at": "2026-03-28T11:00:00+01:00"},
            {"end_at": "2026-05-28T11:00:00+02:00"},
            {"meals": {"2026-03-30": {"lunch": True}}},
            {"end_at": "2026-03-30T00:00:00+02:00", "meals": {"2026-03-30": {"lunch": True}}},
            {"start_at": 1774742400},
            {"overnight": "true"},
        ]:
            with self.subTest(extra=extra), self.assertRaises(ValidationError):
                Trip.model_validate(TRIP | extra)

    def test_receipt_uses_cent_amounts_and_allowed_vat_rates(self):
        valid = {"receipt_date": "2026-03-29", "category": "transport", "gross_cents": 1234, "vat_rate": 19}
        self.assertEqual(Receipt.model_validate(valid).gross_cents, 1234)
        for extra in [
            {"vat_rate": 12}, {"vat_rate": False}, {"gross_cents": 0}, {"gross_cents": "1200"},
            {"gross_cents": 1200.0}, {"category": "other", "is_ticket": True},
        ]:
            with self.subTest(extra=extra), self.assertRaises(ValidationError):
                Receipt.model_validate(valid | extra)


class TestValidationContract(unittest.TestCase):
    def test_api_validation_matches_the_documented_response(self):
        with TestClient(app) as client:
            response = client.post("/api/session", json={"email": "ungültig", "password": "Test"},
                                   headers={"Origin": "http://testserver"})
            self.assertEqual(response.status_code, 422)
            self.assertEqual(response.json()["fields"][0], {
                "field": "email", "message": "Gib eine gültige E-Mail-Adresse an.",
            })
            specification = client.get("/api/openapi.json").json()
            responses = specification["paths"]["/api/session"]["post"]["responses"]
            schema = responses["422"]["content"]["application/json"]["schema"]
            self.assertEqual(schema["$ref"], "#/components/schemas/ValidationResponse")
            self.assertIn("401", responses)
            self.assertIn("429", responses)
            self.assertIn("409", specification["paths"]["/api/claims"]["post"]["responses"])
            self.assertIn("403", specification["paths"]["/api/claims/{claim_id}/transitions"]["post"]["responses"])

    def test_domain_validation_error_has_the_same_shape(self):
        response = TestClient(app).get("/api/claims?since=2026-12-03&until=2026-12-02")
        self.assertEqual(response.status_code, 422)
        self.assertEqual(set(response.json()), {"detail", "fields"})

    def test_api_blocks_foreign_origin_and_prevents_caching_the_error(self):
        response = TestClient(app).post("/api/session", json={"email": "user@example.test", "password": "Test"},
                                       headers={"Origin": "https://example.test"})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_public_login_messages_and_rate_limit(self):
        async def authenticate(*_args, **_kwargs):
            return {"signed_in": False}

        calls = 0

        async def allow_login():
            nonlocal calls
            calls += 1
            return calls <= 2

        async def configured(scope, receive, send):
            scope["ef_gateway"] = SimpleNamespace(
                settings=SimpleNamespace(origin="http://testserver"), rpc=authenticate,
            )
            scope["ef_login_rate_limit"] = allow_login
            await app(scope, receive, send)

        with TestClient(configured) as client:
            responses = [client.post("/api/session", json={"email": name, "password": "Test"},
                                     headers={"Origin": "http://testserver"})
                         for name in ("known@example.test", "unknown@example.test", "third@example.test")]
        first, second, limited = responses
        self.assertEqual((first.status_code, second.status_code, limited.status_code), (401, 401, 429))
        self.assertEqual(first.json(), second.json())
        self.assertIn("15 Minuten", first.json()["detail"])
        self.assertEqual(limited.headers["Retry-After"], "60")
