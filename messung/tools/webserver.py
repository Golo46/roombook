#!/usr/bin/env python3
"""Lokaler Webserver für die Messung: bildet die Auslieferung der Produktivumgebung (Cloudflare Worker) nach.

- /api und /api/* werden an die API (Uvicorn) weitergereicht (wie `run_worker_first` in wrangler.jsonc)
- alle anderen Pfade: statische Dateien aus dist/, sonst index.html (Single-Page-Application)
- Sicherheitsheader für statische Dateien aus dist/_headers (Cloudflare-Format), wie in Produktion

Warum nicht `vite preview`: Vite lehnt fremde Host-Namen ab (Schutz vor DNS-Rebinding). Lasttest und ZAP
laufen in Docker und rufen über host.docker.internal auf -> jede Anfrage wäre 403 gewesen. Eine Änderung an
der Vite-Konfiguration der App wäre ein Eingriff in die Baseline, deshalb dieser neutrale Server im Messaufbau.
Er wird für Vorher und Nachher identisch verwendet; sein Zeitanteil ist in beiden Messungen gleich.

Aufruf: webserver.py <dist-ordner> <api-url> <port>
"""
import fnmatch
import http.client
import mimetypes
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

DIST, API, PORT = os.path.abspath(sys.argv[1]), urlsplit(sys.argv[2]), int(sys.argv[3])
HOP = {"connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailers",
       "transfer-encoding", "upgrade", "host", "content-length"}


def read_headers_file():
    rules, current = [], None
    path = os.path.join(DIST, "_headers")
    if not os.path.exists(path):
        return rules
    for line in open(path, encoding="utf-8"):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if not line[0].isspace():
            current = (line.strip(), [])
            rules.append(current)
        elif current and ":" in line:
            k, v = line.strip().split(":", 1)
            current[1].append((k.strip(), v.strip()))
    return rules


RULES = read_headers_file()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    # neutraler Server-Header ohne Versionsnummer, damit ZAP keine Warnung über den Messaufbau selbst meldet
    server_version = "messung"
    sys_version = ""

    def log_message(self, *args):
        pass

    def _proxy(self):
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None
        headers = {k: v for k, v in self.headers.items() if k.lower() not in HOP}
        conn = http.client.HTTPConnection(API.hostname, API.port, timeout=30)
        try:
            conn.request(self.command, self.path, body=body, headers=headers)
            r = conn.getresponse()
            data = r.read()
        except OSError:
            self.send_error(502)
            return
        finally:
            conn.close()
        self.send_response(r.status, r.reason)
        for k, v in r.getheaders():
            if k.lower() not in HOP:
                self.send_header(k, v)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _static(self):
        path = urlsplit(self.path).path
        file = os.path.normpath(os.path.join(DIST, path.lstrip("/")))
        if not file.startswith(DIST) or not os.path.isfile(file) or os.path.basename(file) == "_headers":
            file = os.path.join(DIST, "index.html")
        data = open(file, "rb").read()
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(file)[0] or "application/octet-stream")
        for pattern, hs in RULES:
            if fnmatch.fnmatch(path, pattern):
                for k, v in hs:
                    self.send_header(k, v)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def _route(self):
        p = urlsplit(self.path).path
        if p == "/api" or p.startswith("/api/"):
            self._proxy()
        elif self.command in ("GET", "HEAD"):
            self._static()
        else:
            self.send_error(405)

    do_GET = do_HEAD = do_POST = do_PUT = do_DELETE = do_PATCH = do_OPTIONS = _route


ThreadingHTTPServer.daemon_threads = True
print(f"Webserver: dist={DIST} api={sys.argv[2]} port={PORT}, {len(RULES)} Header-Regel(n)", flush=True)
ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
