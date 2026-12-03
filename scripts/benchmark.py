"""Measure overview and workflow latency on the isolated benchmark fixture."""

import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from http.cookiejar import CookieJar
from statistics import mean, median, quantiles
from time import perf_counter
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPCookieProcessor, Request, build_opener

BENCH_PASSWORD = "Local synthetic benchmark 2026"


def session(base, email):
    client = build_opener(HTTPCookieProcessor(CookieJar()))

    def call(path, method="GET", data=None):
        body = json.dumps(data).encode() if data is not None else None
        request = Request(
            f"{base}/api{path}", body, method=method,
            headers={"Content-Type": "application/json", "Origin": base},
        )
        start = perf_counter()
        with client.open(request, timeout=10) as response:
            data = json.load(response)
        return data, (perf_counter() - start) * 1000

    call("/session", "POST", {"email": email, "password": BENCH_PASSWORD})
    return call


def check_parallel_change(base):
    employee = session(base, "bench-299@example.test")
    other_session = session(base, "bench-299@example.test")
    day = date.today() - timedelta(days=2)
    trip = {
        "start_at": f"{day}T01:00:00+00:00", "end_at": f"{day}T02:00:00+00:00",
        "destination": "Paralleler Arbeitsablauf", "purpose": "Synthetische Bearbeitung",
        "cost_center": "TEST", "overnight": False, "meals": {},
    }
    claim, _ = employee("/claims", "POST", trip)
    path = f"/claims/{claim['id']}"
    revision = f"?revision={claim['revision']}"

    def request_status(client, target, method, data):
        try:
            client(target, method, data)
            return 200
        except HTTPError as error:
            if error.code == 409:
                error.close()
                return 409
            raise

    with ThreadPoolExecutor(max_workers=2) as pool:
        edit = pool.submit(request_status, employee, path + revision, "PUT",
                           trip | {"purpose": "Änderung aus der zweiten Ansicht"})
        submit = pool.submit(request_status, other_session, path + "/transitions" + revision, "POST",
                             {"status": "submitted"})
        edit_status, submit_status = edit.result(), submit.result()

    saved, _ = employee(path)
    if sorted((edit_status, submit_status)) != [200, 409] or saved["revision"] != claim["revision"] + 1:
        raise SystemExit("Das parallele Bearbeiten und Einreichen ergab keinen konsistenten Stand.")
    if edit_status == 200 and saved["purpose"] != "Änderung aus der zweiten Ansicht":
        raise SystemExit("Die erfolgreiche Änderung fehlt in der gespeicherten Abrechnung.")
    if submit_status == 200 and (saved["status"] != "submitted" or saved["purpose"] != trip["purpose"]):
        raise SystemExit("Die Einreichung hat nicht den erwarteten Abrechnungsstand.")
    print("Parallele Bearbeitung und Einreichung: ein Erfolg und ein konsistenter Versionskonflikt")


def measure_submission_transitions(base, manager, accounting, samples):
    results = {"Einreichungen": [], "Zurückweisungen Vorgesetzte": [],
               "Erneute Einreichungen": [], "Zurückweisungen Buchhaltung": []}
    for number in range(3, 3 + samples):
        employee = session(base, f"bench-{number}@example.test")
        drafts, _ = employee("/claims?status=draft&limit=1")
        if not drafts:
            raise SystemExit("Keine synthetische Abrechnung für die Einreichungsmessung verfügbar.")
        detail, _ = employee(f"/claims/{drafts[0]['id']}")
        path = f"/claims/{detail['id']}/transitions"
        for label, client, status, extra in (
            ("Einreichungen", employee, "submitted", {}),
            ("Zurückweisungen Vorgesetzte", manager, "rejected", {"reason": "Synthetische Messung"}),
            ("Erneute Einreichungen", employee, "submitted", {}),
        ):
            detail, elapsed = client(f"{path}?revision={detail['revision']}", "POST", {"status": status, **extra})
            if detail["status"] != status:
                raise SystemExit(f"Statusprüfung fehlgeschlagen: {label}.")
            results[label].append(elapsed)
        approved, _ = manager(f"{path}?revision={detail['revision']}", "POST", {"status": "approved"})
        rejected, elapsed = accounting(f"{path}?revision={approved['revision']}", "POST", {
            "status": "rejected", "reason": "Synthetische Buchhaltungsprüfung",
        })
        if rejected["status"] != "rejected":
            raise SystemExit("Die Zurückweisung durch die Buchhaltung wurde nicht gespeichert.")
        results["Zurückweisungen Buchhaltung"].append(elapsed)
    return list(results.items())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://localhost:5173")
    parser.add_argument("--samples", default=30, type=int, choices=range(10, 101), metavar="10–100")
    arguments = parser.parse_args()
    base = arguments.url.rstrip("/")
    url = urlsplit(base)
    if url.scheme != "http" or url.hostname not in {"localhost", "127.0.0.1"} or url.path:
        parser.error("Der Lasttest darf nur gegen eine lokale, isolierte Testinstanz laufen.")
    manager = session(base, "bench-manager@example.test")
    accounting = session(base, "bench-accounting@example.test")
    submitted, _ = manager(f"/claims?inbox=true&limit={arguments.samples}")
    if len(submitted) < arguments.samples:
        parser.error("Zu wenige eingereichte Testabrechnungen. Die Benchmark-Testdaten neu bereitstellen.")
    today = date.today()
    report_path = f"/reports/costs?since={today - timedelta(days=90)}&until={today + timedelta(days=1)}"
    report, _ = accounting(report_path)
    if not report:
        parser.error("Der Lasttest benötigt freigegebene Testabrechnungen für die Auswertung.")
    views = [
        ("Postfach Vorgesetzte", manager, "/claims?inbox=true"),
        ("Postfach Buchhaltung", accounting, "/claims?inbox=true"),
        *((f"Eigene Abrechnungen Team {i}", session(base, f"bench-{i}@example.test"), "/claims")
          for i in range(3, 7)),
    ]

    def measure_overviews(view):
        label, client, path = view
        if client is accounting:
            paired = [(client(path)[1], client(report_path)[1]) for _ in range(arguments.samples)]
            return [(label, [pair[0] for pair in paired]),
                    ("Reisekostenauswertung", [pair[1] for pair in paired])]
        return [(label, [client(path)[1] for _ in range(arguments.samples)])]

    with ThreadPoolExecutor(max_workers=len(views)) as pool:
        results = [measurement for view in pool.map(measure_overviews, views) for measurement in view]
    approvals = []
    releases = []
    for row in submitted:
        path = f"/claims/{row['id']}/transitions"
        approved, elapsed = manager(path, "POST", {"status": "approved"})
        if approved["status"] != "approved":
            raise SystemExit("Die erwartete Genehmigung wurde nicht gespeichert.")
        approvals.append(elapsed)
        released, elapsed = accounting(path, "POST", {"status": "released"})
        if released["status"] != "released":
            raise SystemExit("Die erwartete Freigabe wurde nicht gespeichert.")
        releases.append(elapsed)
    results.extend([("Genehmigungen", approvals), ("Freigaben", releases)])
    results.extend(measure_submission_transitions(base, manager, accounting, arguments.samples))
    failed = False
    for label, samples in results:
        maximum = max(samples)
        percentiles = quantiles(samples, n=100, method="inclusive")
        print(f"{label} n={len(samples)}, Mittel={mean(samples):.0f} ms, Median={median(samples):.0f} ms, "
              f"p95={percentiles[94]:.0f} ms, p99={percentiles[98]:.0f} ms, Max={maximum:.0f} ms, Fehler=0")
        failed |= maximum >= 1000
    if failed:
        raise SystemExit("Mindestens eine gemessene Antwort erreichte die Sekundengrenze.")
    check_parallel_change(base)


if __name__ == "__main__":
    main()
