"""Measure overview and workflow latency on the isolated benchmark fixture."""

import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from http.cookiejar import CookieJar
from statistics import median, quantiles
from time import perf_counter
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
        ("Postfach Buchhaltung und Reisekostenauswertung", accounting, "/claims?inbox=true"),
        *((f"Eigene Abrechnungen Team {i}", session(base, f"bench-{i}@example.test"), "/claims")
          for i in range(3, 7)),
    ]

    def measure_overviews(view):
        label, client, path = view
        if client is accounting:
            return label, [client(endpoint)[1] for _ in range(arguments.samples)
                           for endpoint in (path, report_path)]
        return label, [client(path)[1] for _ in range(arguments.samples)]

    with ThreadPoolExecutor(max_workers=len(views)) as pool:
        results = list(pool.map(measure_overviews, views))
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
    failed = False
    for label, samples in results:
        maximum = max(samples)
        print(f"{label} n={len(samples)}, Median={median(samples):.0f} ms, "
              f"p95={quantiles(samples, n=100, method='inclusive')[94]:.0f} ms, Max={maximum:.0f} ms")
        failed |= maximum >= 1000
    if failed:
        raise SystemExit("Mindestens eine gemessene Antwort erreichte die Sekundengrenze.")


if __name__ == "__main__":
    main()
