"""Verify the actual local Worker bindings against a synthetic loopback service."""

import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import httpx


WORKER = "http://localhost:8787"
RPC_SEEN = threading.Event()


class FixtureBackend(BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        if self.path == "/rest/v1/rpc/ef_retention" and b'"due"' in body:
            response = b"[]"
            RPC_SEEN.set()
        elif self.path == "/rest/v1/rpc/ef_identity" and b'"login"' in body:
            response = b'{"signed_in":false}'
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(response)))
        self.end_headers()
        self.wfile.write(response)

    def log_message(self, _format, *_args):
        pass


def main():
    with ThreadingHTTPServer(("127.0.0.1", 8090), FixtureBackend) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with httpx.Client(base_url=WORKER, headers={"Origin": WORKER}, trust_env=False, timeout=20) as client:
                cron = client.get("/cdn-cgi/local/scheduled", params={"cron": "17 2 * * *", "format": "json"})
                assert cron.is_success, f"Lokaler Cron: HTTP {cron.status_code}"
                assert RPC_SEEN.wait(10), "Der konfigurierte Cron hat den Aufbewahrungs-RPC nicht aufgerufen."
                print("Cloudflare-Worker: geplanter Trigger hat den Aufbewahrungsprozess gestartet", flush=True)
                for attempt in range(1, 51):
                    response = client.post("/api/session", headers={"CF-Connecting-IP": "127.0.0.1"},
                                           json={"email": "worker-fixture@example.test", "password": "Synthetic fixture"})
                    if response.status_code == 429:
                        assert attempt >= 41
                        break
                    assert response.status_code == 401, f"Cloudflare-Limit bei Aufruf {attempt}: HTTP {response.status_code}"
                else:
                    raise AssertionError("Das lokale Cloudflare-Limit hat nicht gegriffen.")
                assert response.headers["Retry-After"] == "60"
                print(f"Cloudflare-Worker: das lokale Limit griff bei Anfrage {attempt}", flush=True)
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()
