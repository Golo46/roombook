import unittest
from datetime import UTC, date, datetime, timedelta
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
    def test_trip_purpose_and_duration_boundaries(self):
        fixed = {**TRIP, "start_at": "2026-01-01T10:00:00+01:00", "end_at": "2026-01-31T10:00:00+01:00"}
        self.assertEqual(Trip.model_validate(fixed | {"purpose": "abc"}).purpose, "abc")
        self.assertEqual(len(Trip.model_validate(fixed | {"purpose": "a" * 200}).purpose), 200)
        for invalid in (
            {"purpose": "ab"}, {"purpose": "a" * 201},
            {"end_at": "2026-01-31T10:00:01+01:00"}, {"end_at": fixed["start_at"]},
        ):
            with self.subTest(invalid=invalid), self.assertRaises(ValidationError):
                Trip.model_validate(fixed | invalid)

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

    def test_travel_serialization_keeps_fold_and_microseconds(self):
        for start, expected in (
            ("2026-10-25T02:30:00+02:00", "2026-10-25T00:30:00+00:00"),
            ("2026-10-25T02:30:00+01:00", "2026-10-25T01:30:00+00:00"),
            ("2026-10-25T01:30:00.100001Z", "2026-10-25T01:30:00.100001+00:00"),
            ("1890-01-01T09:06:32Z", "1890-01-01T09:06:32+00:00"),
        ):
            with self.subTest(start=start):
                end = (datetime.fromisoformat(start).astimezone(UTC) + timedelta(hours=8)).isoformat()
                trip = Trip.model_validate(TRIP | {"start_at": start, "end_at": end})
                self.assertEqual(trip.model_dump(mode="json")["start_at"], expected)
                self.assertEqual(trip.model_dump(mode="json")["end_at"], end)

    def test_elapsed_limit_across_both_clock_transitions(self):
        for start, end in (
            ("2026-03-29T01:30:00+01:00", "2026-03-29T10:30:00+02:00"),
            ("2026-10-25T01:30:00+02:00", "2026-10-25T08:30:00+01:00"),
        ):
            with self.subTest(start=start):
                trip = Trip.model_validate(TRIP | {"start_at": start, "end_at": end})
                self.assertEqual(trip.end_at.astimezone(UTC) - trip.start_at.astimezone(UTC), timedelta(hours=8))

    def test_receipt_uses_cent_amounts_and_allowed_vat_rates(self):
        valid = {"receipt_date": "2026-03-29", "category": "transport", "gross_cents": 1234, "vat_rate": 19}
        self.assertEqual(Receipt.model_validate(valid).gross_cents, 1234)
        for rate in (0, 7, 19):
            self.assertEqual(Receipt.model_validate(valid | {"vat_rate": rate}).vat_rate, rate)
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

    def test_organization_passes_the_business_name_to_the_rpc(self):
        requests = []
        account_id = "7a581ed1-703f-49fd-bded-6ad92e9e2d68"

        async def rpc(area, command, _token, **payload):
            requests.append((area, command, payload["name"]))
            if command in {"create_account", "edit_account"}:
                return {**payload, "id": account_id, "executive": False}
            return None

        async def configured(scope, receive, send):
            scope["ef_gateway"] = SimpleNamespace(
                settings=SimpleNamespace(origin="http://testserver"), rpc=rpc,
            )
            await app(scope, receive, send)

        center = {"code": "TEST", "name": "Synthetische Kostenstelle"}
        account = {
            "email": "new@example.test", "name": "Synthetisches Testkonto", "personnel_no": "T100",
            "cost_center": "TEST", "role": "employee", "manager_id": account_id,
        }
        with TestClient(configured, headers={"Origin": "http://testserver"},
                        cookies={"expenseflow_session": "s" * 43}) as client:
            self.assertEqual(client.post("/api/cost-centers", json=center).status_code, 201)
            self.assertEqual(client.put("/api/cost-centers/TEST", json=center).status_code, 200)
            self.assertEqual(client.post("/api/accounts", json={**account, "password": "Synthetic test password"})
                             .status_code, 201)
            self.assertEqual(client.put("/api/accounts/" + account_id, json=account).status_code, 200)
        self.assertEqual(requests, [
            ("admin", "create_center", center["name"]), ("admin", "save_center", center["name"]),
            ("admin", "create_account", account["name"]), ("admin", "edit_account", account["name"]),
        ])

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
