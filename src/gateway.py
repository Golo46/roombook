"""Small Supabase Data API and Storage client with an injectable HTTP transport."""

import asyncio
import json
import os
from dataclasses import dataclass
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class GatewayError(Exception):
    def __init__(self, status: int, message: str, *, field: str | None = None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.fields = [{"field": field, "message": message}] if field else []


class MissingStorageObject(GatewayError):
    def __init__(self):
        super().__init__(404, "Die Belegdatei wurde nicht gefunden.")


@dataclass(frozen=True)
class Settings:
    url: str
    secret: str
    origin: str | None = None
    secure_cookie: bool = True

    @classmethod
    def local(cls):
        return cls(
            os.environ.get("SUPABASE_URL", ""),
            os.environ.get("SUPABASE_SECRET_KEY", ""),
            os.environ.get("APP_ORIGIN"),
            os.environ.get("COOKIE_SECURE", "true").lower() != "false",
        )


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


async def local_http(url, method, headers, body):
    def send():
        request = Request(url, data=body, headers=headers, method=method)
        try:
            with build_opener(NoRedirects()).open(request, timeout=15) as response:
                return response.status, response.read()
        except HTTPError as error:
            return error.code, error.read()
        except (URLError, TimeoutError) as error:
            raise GatewayError(503, "Der Datendienst ist vorübergehend nicht erreichbar.") from error

    return await asyncio.to_thread(send)


class Supabase:
    bucket = "expenseflow-receipts"
    # Keep the scheduled invocation below the Workers Free external request limit.
    purge_batch_size = 40

    def __init__(self, settings: Settings, transport=local_http):
        self.settings = settings
        self.transport = transport

    async def request(self, path, method, body=None, content_type=None, allowed=()):
        headers = self._headers(content_type)
        status, data = await self.transport(self.settings.url.rstrip("/") + path, method, headers, body)
        if 200 <= status < 300 or status in allowed:
            return data
        raise self._error(path, status, data)

    def _headers(self, content_type):
        """Prüft die Verbindungskonfiguration und baut die Kopfzeilen für den Datendienst."""
        if not self.settings.secret or not _valid_service_url(self.settings.url):
            raise GatewayError(503, "Der Datendienst ist noch nicht konfiguriert.")
        headers = {"apikey": self.settings.secret}
        if self.settings.secret.startswith("eyJ"):
            headers["Authorization"] = f"Bearer {self.settings.secret}"
        if content_type:
            headers["Content-Type"] = content_type
        return headers

    def _error(self, path, status, data) -> Exception:
        """Übersetzt eine Fehlerantwort des Datendienstes in eine fachliche Ausnahme."""
        problem = _problem(data)
        code = problem.get("code")
        message = str(problem.get("message", ""))
        return (_business_error(code, message) or _constraint_error(code, message, path)
                or _storage_error(path, status, code, message, problem)
                or GatewayError(502, "Der Datendienst konnte die Anfrage nicht verarbeiten."))

    async def rpc(self, area: str, action: str, token: str | None = None, **payload):
        function, arguments = _rpc_call(area, action, token, payload)
        data = await self.request(
            f"/rest/v1/rpc/{function}", "POST", json.dumps(arguments).encode(), "application/json"
        )
        try:
            return json.loads(data) if data else None
        except ValueError as error:
            raise GatewayError(502, "Der Datendienst lieferte eine ungültige Antwort.") from error

    async def upload(self, path: str, body: bytes, media_type: str):
        await self.request(f"/storage/v1/object/{self.bucket}/{quote(path)}", "POST", body, media_type)

    async def download(self, path: str) -> bytes:
        return await self.request(f"/storage/v1/object/authenticated/{self.bucket}/{quote(path)}", "GET")

    async def purge(self):
        paths = (await self.rpc("retention", "due"))[: self.purge_batch_size]
        if not paths:
            return 0
        await self.request(
            f"/storage/v1/object/{self.bucket}",
            "DELETE",
            json.dumps({"prefixes": paths}).encode(),
            "application/json",
        )
        removed = []
        for path in paths:
            try:
                await self.request(f"/storage/v1/object/info/authenticated/{self.bucket}/{quote(path)}", "GET")
            except MissingStorageObject:
                removed.append(path)
        if removed:
            await self.rpc("retention", "ack_files", paths=removed)
        if len(removed) != len(paths):
            raise GatewayError(502, "Die Löschung wurde für einige Belegdateien noch nicht bestätigt.")
        return len(removed)


FIELD_BY_MESSAGE = {
    "Diese Kostenstellennummer ist bereits vergeben.": "code",
    "Wähle eine aktive Kostenstelle.": "cost_center",
    "Ordne eine aktive vorgesetzte Person zu.": "manager_id",
    "Die Zuordnung der vorgesetzten Personen bildet einen Kreis.": "manager_id",
}
UNIQUE_FIELDS = {
    "accounts_email_key": ("Diese E-Mail-Adresse ist bereits vergeben.", "email"),
    "accounts_personnel_no_key": ("Diese Personalnummer ist bereits vergeben.", "personnel_no"),
}


# B-001 (#40): Bereiche, deren SQL-Dispatcher in eine Funktion je Operation zerlegt wurde.
OPERATION_PREFIX = {"claims": "ef_claim_", "admin": "ef_admin_"}


def _rpc_call(area, action, token, payload):
    """Name der SQL-Funktion und Argumente: zerlegte Bereiche ohne p_action, übrige über den Dispatcher."""
    if area in OPERATION_PREFIX:
        return OPERATION_PREFIX[area] + action, {"p_token": token, "p_data": payload}
    arguments = {"p_action": action, "p_data": payload}
    if area != "retention":
        arguments["p_token"] = token
    return f"ef_{area}", arguments


def _valid_service_url(url) -> bool:
    """HTTPS-Basis-URL ohne Zugangsdaten, Pfad, Query oder Fragment; HTTP nur für lokale Entwicklung."""
    parsed = urlsplit(url)
    if not parsed.hostname or parsed.username is not None or parsed.password is not None:
        return False
    if parsed.query or parsed.fragment or parsed.path not in ("", "/"):
        return False
    local = parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1"}
    return parsed.scheme == "https" or local


def _problem(data) -> dict:
    try:
        problem = json.loads(data)
    except (ValueError, TypeError):
        return {}
    return problem if isinstance(problem, dict) else {}


def _business_error(code, message):
    """Fachliche Fehler aus den SQL-Funktionen: 'Status|Meldung' mit SQLSTATE P0001."""
    prefix, _, explanation = message.partition("|")
    if code == "P0001" and prefix in {"401", "403", "404", "409", "422"}:
        return GatewayError(int(prefix), explanation, field=FIELD_BY_MESSAGE.get(explanation))
    return None


def _constraint_error(code, message, path):
    """Verletzte Datenbankregeln (Ausschluss, Eindeutigkeit, Prüfbedingungen)."""
    if code == "23P01":
        return GatewayError(409, "Der Zeitraum überschneidet sich mit einer vorhandenen Dienstreise.")
    if code == "23505":
        constraint = message.partition('"')[2].partition('"')[0]
        if path.startswith("/rest/v1/rpc/ef_admin") and constraint in UNIQUE_FIELDS:
            text, field = UNIQUE_FIELDS[constraint]
            return GatewayError(409, text, field=field)
        return GatewayError(409, "Dieser Eintrag ist bereits vorhanden. Prüfe auch Personalnummer und E-Mail-Adresse.")
    if code in {"23502", "23503", "23514", "22P02", "22008"}:
        return GatewayError(422, "Die Angaben verletzen eine Datenregel. Prüfe die Eingaben.")
    return None


def _storage_error(path, status, code, message, problem):
    if not path.startswith("/storage/"):
        return None
    legacy_not_found = (str(problem.get("statusCode")) == "404"
                        and "object" in message.lower() and "not found" in message.lower())
    if code == "NoSuchKey" or legacy_not_found:
        return MissingStorageObject()
    if status == 404:
        return GatewayError(404, "Die Belegdatei wurde nicht gefunden.")
    return None
