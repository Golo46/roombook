import unittest
from datetime import date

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
