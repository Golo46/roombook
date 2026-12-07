"""Verify the full lockout duration against the disposable localhost CI stack."""

import json
import subprocess
from datetime import datetime
from http.cookiejar import CookieJar
from time import monotonic, sleep
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener

from scripts.benchmark import BENCH_PASSWORD

BASE = "http://127.0.0.1:8000"
POSTGRES = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
TEST_ACCOUNT = "bench-299@example.test"


def api():
    client = build_opener(HTTPCookieProcessor(CookieJar()))

    def call(path, *, method="GET", body=None, expected=200):
        request = Request(BASE + "/api" + path, json.dumps(body).encode() if body is not None else None,
                          method=method, headers={"Content-Type": "application/json", "Origin": BASE})
        try:
            response = client.open(request, timeout=15)
        except HTTPError as error:
            response = error
        with response:
            assert response.code == expected, f"{method} {path}: expected {expected}, received {response.code}"
            return json.load(response)

    return call


def state():
    query = """
        select json_build_object(
            'count', p.failed_attempts, 'until', p.locked_until,
            'remaining', extract(epoch from (p.locked_until - clock_timestamp()))
        )
        from expenseflow.passwords p join expenseflow.accounts a on a.id = p.account_id
        where a.email = 'bench-299@example.test';
    """
    result = subprocess.run(["psql", POSTGRES, "-XAt", "-v", "ON_ERROR_STOP=1", "-c", query],
                            capture_output=True, text=True, check=True)
    return json.loads(result.stdout)


def login(client, email=TEST_ACCOUNT, password=BENCH_PASSWORD, expected=200):
    return client("/session", method="POST", body={"email": email, "password": password}, expected=expected)


def main():
    browser = api()
    admin = api()
    login(admin, "bench-admin@example.test")
    generic = login(browser, "not-registered@example.test", "Synthetische Falscheingabe", 401)
    assert state() == {"count": 0, "until": None, "remaining": None}
    account = next(entry for entry in admin("/accounts") if entry["email"] == TEST_ACCOUNT)
    fields = ("email", "name", "personnel_no", "cost_center", "manager_id", "role")

    def change_activation(active):
        updated = admin("/accounts/" + account["id"], method="PUT",
                        body={key: account[key] for key in fields} | {"active": active})
        assert updated["active"] is active
        status = next(entry for entry in admin("/accounts") if entry["id"] == account["id"])
        assert status["active"] is active
        return status["locked_until"]

    assert change_activation(False) is None
    for _ in range(6):
        assert login(browser, password="Synthetische Falscheingabe", expected=401) == generic
    assert login(browser, expected=401) == generic
    assert state() == {"count": 0, "until": None, "remaining": None}
    assert change_activation(True) is None
    assert login(browser)["email"] == TEST_ACCOUNT
    for attempt in range(1, 6):
        assert login(browser, password="Synthetische Falscheingabe", expected=401) == generic
        current = state()
        assert current["count"] == attempt
        assert (current["until"] is None) == (attempt < 5)
    assert 895 < float(current["remaining"]) <= 900
    lock_end = current["until"]
    started = monotonic()
    account = next(entry for entry in admin("/accounts") if entry["email"] == TEST_ACCOUNT)
    assert datetime.fromisoformat(account["locked_until"]) == datetime.fromisoformat(lock_end)
    assert login(browser, expected=401) == generic
    assert login(browser, password="Synthetische Falscheingabe", expected=401) == generic
    assert state()["until"] == lock_end and state()["count"] == 5
    assert datetime.fromisoformat(change_activation(False)) == datetime.fromisoformat(lock_end)
    browser("/session", expected=401)
    for _ in range(6):
        assert login(browser, password="Synthetische Falscheingabe", expected=401) == generic
    assert datetime.fromisoformat(change_activation(True)) == datetime.fromisoformat(lock_end)
    assert login(browser, expected=401) == generic
    assert state()["until"] == lock_end and state()["count"] == 5
    print("Deaktivierung ohne neue Sperre; Reaktivierung mit und ohne bestehende Sperre geprüft", flush=True)
    print("Sperre nach genau fünf Fehlversuchen; Administration und unveränderte Frist geprüft", flush=True)

    remaining = float(state()["remaining"])
    while remaining > 12:
        sleep(min(60, remaining - 12))
        remaining = float(state()["remaining"])
    assert 0 < remaining <= 12, f"Vorablaufprüfung hat die Frist verpasst: {remaining}"
    assert login(browser, expected=401) == generic
    after_denial = state()
    assert after_denial["until"] == lock_end
    print(f"Korrektes Passwort {float(after_denial['remaining']):.1f} Sekunden vor Ablauf abgewiesen", flush=True)
    sleep(max(0, float(after_denial["remaining"])) + 0.6)
    assert login(browser)["email"] == TEST_ACCOUNT
    assert state() == {"count": 0, "until": None, "remaining": None}
    assert next(entry for entry in admin("/accounts") if entry["id"] == account["id"])["locked_until"] is None
    print(f"Anmeldung nach realem Zeitablauf erfolgreich ({monotonic() - started:.1f} s seit Sperrprüfung)", flush=True)

    assert change_activation(False) is None
    browser("/session", expected=401)
    assert login(browser, expected=401) == generic
    print("Administrative Deaktivierung und Sitzungswiderruf unabhängig von der temporären Sperre geprüft")


if __name__ == "__main__":
    main()
