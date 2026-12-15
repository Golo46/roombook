import logging
from datetime import date
from secrets import token_urlsafe
from typing import Annotated
from urllib.parse import quote
from uuid import UUID, uuid4

from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse, Response
from pydantic import ValidationError
from starlette.datastructures import Headers
from starlette.exceptions import HTTPException as StarletteHTTPException

from .domain import MAX_RECEIPT_BYTES, STATUS_LABELS, make_csv, money, receipt_type, spreadsheet_text
from .gateway import GatewayError, Settings, Supabase
from .models import (
    Account, AccountResponse, AdminAccountResponse, Center, ClaimResponse, ClaimStatus, ClaimSummary, CostTotal,
    ErrorResponse, ExportRequest,
    FinanceBatch, Login, NewAccount, PasswordChange, Rate, Receipt, Retention, RetentionResponse, Transition,
    Trip, ValidationResponse,
)

app = FastAPI(
    title="ExpenseFlow REST-API",
    description="Dienstreiseabrechnung. Geschützte Endpunkte benötigen die Sitzung aus POST /api/session.",
    version="0.1.0",
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
    responses={
        400: {"model": ErrorResponse, "description": "Ungültiges Anfrageformat"},
        401: {"model": ErrorResponse, "description": "Anmeldung erforderlich oder fehlgeschlagen"},
        403: {"model": ErrorResponse, "description": "Fehlende Berechtigung oder unzulässiger Origin"},
        404: {"model": ErrorResponse, "description": "Eintrag nicht gefunden"},
        409: {"model": ErrorResponse, "description": "Konflikt mit dem aktuellen Datenstand"},
        413: {"model": ErrorResponse, "description": "Anfrage zu groß"},
        422: {"model": ValidationResponse, "description": "Ungültige Eingaben"},
        502: {"model": ErrorResponse, "description": "Fehler im Datendienst"},
        503: {"model": ErrorResponse, "description": "Datendienst vorübergehend nicht verfügbar"},
    },
)
COOKIE = "expenseflow_session"
MUTATIONS = {"POST", "PUT", "PATCH", "DELETE"}
MAX_MULTIPART_BYTES = MAX_RECEIPT_BYTES + 24_576
Revision = Annotated[int | None, Query(ge=0, le=9_007_199_254_740_991)]
API_HEADERS = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
}


class RequestSizeLimit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in MUTATIONS:
            await self.app(scope, receive, send)
            return
        headers = Headers(scope=scope)
        multipart = headers.get("content-type", "").lower().startswith("multipart/form-data")
        limit = MAX_MULTIPART_BYTES if multipart else 65_536
        length = headers.get("content-length")
        detail = "Die Anfrage ist zu groß."
        invalid = length is not None and (len(length) > 10 or not length.isascii() or not length.isdecimal())
        if length is not None and (invalid or int(length) > limit):
            await JSONResponse({"detail": detail}, 413, headers=API_HEADERS)(scope, receive, send)
            return
        received = 0

        async def bounded_receive():
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    raise HTTPException(413, detail)
            return message

        await self.app(scope, bounded_receive, send)


def gateway(request: Request) -> Supabase:
    return request.scope.get("ef_gateway") or Supabase(Settings.local())


def token(request: Request) -> str:
    session = request.cookies.get(COOKIE, "")
    if not 40 <= len(session) <= 100:
        raise HTTPException(401, "Bitte melde dich an.")
    return session


async def action(request, area, rpc_action, /, **payload):
    return await gateway(request).rpc(area, rpc_action, token(request), **payload)


def json_data(model):
    return model.model_dump(mode="json")


def human_validation(errors):
    messages = {
        "missing": "Pflichtangabe fehlt.",
        "extra_forbidden": "Dieses Feld ist nicht vorgesehen.",
        "string_too_short": "Die Eingabe ist zu kurz.",
        "string_too_long": "Die Eingabe ist zu lang.",
        "literal_error": "Wähle einen der angebotenen Werte.",
        "string_pattern_mismatch": "Die Eingabe hat ein ungültiges Format.",
        "json_invalid": "Die Anfrage enthält ungültige JSON-Daten.",
        "bool_type": "Wähle Ja oder Nein.",
        "int_type": "Gib eine ganze Zahl ein.",
        "date_from_datetime_parsing": "Gib ein gültiges Datum ein.",
        "datetime_from_date_parsing": "Gib ein gültiges Datum mit Uhrzeit ein.",
        "uuid_parsing": "Die Kennung ist ungültig.",
    }
    return [
        {
            "field": ".".join(str(segment) for segment in error["loc"] if segment not in {"body", "query", "path"}),
            "message": (str(error.get("ctx", {}).get("error")) if error["type"] == "value_error"
                        else messages.get(error["type"], "Die Eingabe hat einen ungültigen Wert.")),
        }
        for error in errors
    ]


@app.exception_handler(RequestValidationError)
async def validate_request(_request, error):
    return JSONResponse({"detail": "Bitte prüfe deine Eingaben.", "fields": human_validation(error.errors())}, 422)


@app.exception_handler(GatewayError)
async def handle_gateway(_request, error):
    content = {"detail": error.message}
    if error.fields or error.status == 422:
        content["fields"] = error.fields
    return JSONResponse(content, error.status)


@app.exception_handler(StarletteHTTPException)
async def handle_http(_request, error):
    standard_details = {
        "There was an error parsing the body": "Das Format der Anfrage ist ungültig.",
        "Not Found": "Dieser Endpunkt wurde nicht gefunden.",
        "Method Not Allowed": "Diese Anfragemethode ist hier nicht zulässig.",
    }
    detail = error.detail
    if isinstance(detail, dict):
        return JSONResponse(detail, error.status_code, headers=error.headers)
    if error.status_code == 400:
        detail = "Das Format der Anfrage ist ungültig."
    content = {"detail": standard_details.get(detail, detail)}
    if error.status_code == 422:
        content["fields"] = []
    return JSONResponse(content, error.status_code, headers=error.headers)


@app.middleware("http")
async def protect_request(request: Request, call_next):
    if request.method in MUTATIONS:
        origin = request.headers.get("origin")
        expected = gateway(request).settings.origin or f"{request.url.scheme}://{request.url.netloc}"
        if origin != expected.rstrip("/"):
            return JSONResponse({"detail": "Die Anfrage stammt von einer fremden Website."}, 403, headers=API_HEADERS)
    result = await call_next(request)
    result.headers.update(API_HEADERS)
    return result


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/session", response_model=AccountResponse, responses={
    429: {"model": ErrorResponse, "description": "Zu viele Anfragen von diesem Netzwerk",
          "headers": {"Retry-After": {"schema": {"type": "integer"}}}},
})
async def login(body: Login, request: Request, response: Response):
    check_rate_limit = request.scope.get("ef_login_rate_limit")
    if check_rate_limit is not None and not await check_rate_limit():
        raise HTTPException(429, "Zu viele Anmeldeanfragen. Versuche es in einer Minute erneut.",
                            headers={"Retry-After": "60"})
    session = token_urlsafe(32)
    service = gateway(request)
    user = await service.rpc("identity", "login", session, **json_data(body))
    if not user or user.get("signed_in") is False:
        raise HTTPException(401, "Anmeldung fehlgeschlagen. Prüfe deine Zugangsdaten. "
                            "Nach fünf Fehlversuchen kann eine Sperre für 15 Minuten greifen. "
                            "Bei anhaltenden Problemen oder einer administrativen Deaktivierung "
                            "wende dich an die Administration.")
    response.set_cookie(
        COOKIE, session, httponly=True, secure=service.settings.secure_cookie, samesite="strict", path="/api"
    )
    return user


@app.get("/api/session", response_model=AccountResponse)
async def who_am_i(request: Request):
    return await action(request, "identity", "current")


@app.delete("/api/session", status_code=204)
async def logout(request: Request):
    session = request.cookies.get(COOKIE)
    response = Response(status_code=204)
    if session:
        await gateway(request).rpc("identity", "logout", session)
    response.delete_cookie(COOKIE, path="/api", samesite="strict", httponly=True,
                           secure=gateway(request).settings.secure_cookie)
    return response


@app.put("/api/session/password", response_model=AccountResponse)
async def change_password(body: PasswordChange, request: Request):
    return await action(request, "identity", "change_password", **json_data(body))


@app.get("/api/claims", response_model=list[ClaimSummary])
async def claims(request: Request, inbox: bool = False, limit: Annotated[int, Query(ge=1, le=100)] = 25,
                 offset: Annotated[int, Query(ge=0, le=1_000_000)] = 0,
                 search: Annotated[str, Query(max_length=200)] = "", status: ClaimStatus | None = None,
                 since: date | None = None, until: date | None = None):
    if since is not None and until is not None and since > until:
        raise HTTPException(422, "Das Enddatum muss am oder nach dem Startdatum liegen.")
    return await action(request, "claims", "list", inbox=inbox, limit=limit, offset=offset,
                        search=search, status_filter=status, since=since.isoformat() if since else None,
                        until=until.isoformat() if until else None)


@app.post("/api/claims", status_code=201, response_model=ClaimResponse)
async def new_claim(body: Trip, request: Request):
    return await action(request, "claims", "create", **json_data(body))


@app.get("/api/claims/{claim_id}", response_model=ClaimResponse)
async def claim_detail(claim_id: UUID, request: Request):
    return await action(request, "claims", "detail", id=str(claim_id))


@app.put("/api/claims/{claim_id}", response_model=ClaimResponse)
async def edit_claim(claim_id: UUID, body: Trip, request: Request, revision: Revision = None):
    return await action(request, "claims", "edit", id=str(claim_id), revision=revision, **json_data(body))


@app.post("/api/claims/{claim_id}/transitions", response_model=ClaimResponse)
async def transition(claim_id: UUID, body: Transition, request: Request, revision: Revision = None):
    return await action(request, "claims", "transition", id=str(claim_id), revision=revision, **json_data(body))


def read_receipt_metadata(metadata: str):
    try:
        return json_data(Receipt.model_validate_json(metadata))
    except ValidationError as error:
        details = human_validation(error.errors())
        raise HTTPException(422, {"detail": "Die Belegangaben sind ungültig.", "fields": details}) from error


async def save_receipt(claim_id, request, metadata, upload, receipt_id=None, revision=None):
    payload = read_receipt_metadata(metadata)
    payload["id"] = str(claim_id)
    payload["revision"] = revision
    if receipt_id:
        payload["receipt_id"] = str(receipt_id)
    if upload is not None:
        basename = (upload.filename or "").replace("\\", "/").rsplit("/", 1)[-1]
        filename = "".join(char for char in basename if char.isprintable())
        if not filename or len(filename) > 160:
            raise HTTPException(422, "Der Dateiname muss zwischen 1 und 160 Zeichen lang sein.")
        try:
            body = await upload.read(MAX_RECEIPT_BYTES + 1)
            media_type = receipt_type(body, filename)
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        finally:
            await upload.close()
        object_path = f"{claim_id}/{uuid4()}"
        await action(request, "claims", "reserve_file", id=str(claim_id), object_path=object_path, revision=revision)
        await gateway(request).upload(object_path, body, media_type)
        payload.update(object_path=object_path, filename=filename, media_type=media_type)
    return await action(request, "claims", "edit_receipt" if receipt_id else "add_receipt", **payload)


@app.post("/api/claims/{claim_id}/receipts", status_code=201, response_model=ClaimResponse)
async def add_receipt(claim_id: UUID, request: Request, metadata: Annotated[str, Form(max_length=4096)],
                      file: Annotated[UploadFile, File()], revision: Revision = None):
    return await save_receipt(claim_id, request, metadata, file, revision=revision)


@app.put("/api/claims/{claim_id}/receipts/{receipt_id}", response_model=ClaimResponse)
async def edit_receipt(claim_id: UUID, receipt_id: UUID, request: Request,
                       metadata: Annotated[str, Form(max_length=4096)],
                       file: Annotated[UploadFile | None, File()] = None, revision: Revision = None):
    return await save_receipt(claim_id, request, metadata, file, receipt_id, revision)


@app.delete("/api/claims/{claim_id}/receipts/{receipt_id}", response_model=ClaimResponse)
async def remove_receipt(claim_id: UUID, receipt_id: UUID, request: Request, revision: Revision = None):
    return await action(request, "claims", "delete_receipt", id=str(claim_id), receipt_id=str(receipt_id),
                        revision=revision)


def attachment(content, name, media_type):
    return Response(content, media_type=media_type, headers={
        "Content-Disposition": f"attachment; filename*=UTF-8''{quote(name, safe='')}",
    })


@app.get("/api/claims/{claim_id}/receipts/{receipt_id}/file", response_class=Response, responses={
    200: {"description": "Belegdatei", "content": {
        media_type: {"schema": {"type": "string", "format": "binary"}}
        for media_type in ("application/pdf", "image/jpeg", "image/png")
    }},
})
async def receipt_file(claim_id: UUID, receipt_id: UUID, request: Request):
    metadata = await action(request, "claims", "download", id=str(claim_id), receipt_id=str(receipt_id))
    content = await gateway(request).download(metadata["object_path"])
    return attachment(content, metadata["filename"], metadata["media_type"])


@app.get("/api/cost-centers", response_model=list[Center])
async def centers(request: Request):
    return await action(request, "admin", "centers")


@app.post("/api/cost-centers", status_code=201, response_model=Center)
async def create_center(body: Center, request: Request):
    await action(request, "admin", "create_center", **json_data(body))
    return body


@app.put("/api/cost-centers/{code}")
async def save_center(code: str, body: Center, request: Request):
    if code != body.code:
        raise HTTPException(422, "Die Kostenstellennummer passt nicht zur Anfrage.")
    return await action(request, "admin", "save_center", **json_data(body))


@app.get("/api/accounts", response_model=list[AdminAccountResponse])
async def accounts(request: Request):
    return await action(request, "admin", "accounts")


@app.post("/api/accounts", status_code=201, response_model=AccountResponse)
async def create_account(body: NewAccount, request: Request):
    return await action(request, "admin", "create_account", **json_data(body))


@app.put("/api/accounts/{account_id}", response_model=AccountResponse)
async def edit_account(account_id: UUID, body: Account, request: Request):
    return await action(request, "admin", "edit_account", id=str(account_id), **json_data(body))


@app.delete("/api/accounts/{account_id}")
async def delete_account(account_id: UUID, request: Request):
    return await action(request, "admin", "delete_account", id=str(account_id))


@app.get("/api/allowance-rates", response_model=list[Rate])
async def rates(request: Request):
    return await action(request, "admin", "rates")


@app.put("/api/allowance-rates/{valid_from}", response_model=list[Rate])
async def save_rate(valid_from: date, body: Rate, request: Request):
    if valid_from != body.valid_from:
        raise HTTPException(422, "Das Gültigkeitsdatum passt nicht zur Anfrage.")
    return await action(request, "admin", "add_rate", **json_data(body))


@app.get("/api/retention", response_model=RetentionResponse)
async def retention(request: Request):
    return await action(request, "admin", "retention")


@app.put("/api/retention", response_model=RetentionResponse)
async def update_retention(body: Retention, request: Request):
    return await action(request, "admin", "retention", **json_data(body))


@app.get("/api/reports/costs", response_model=list[CostTotal], responses={200: {"content": {"text/csv": {}}}})
async def cost_report(request: Request, since: date, until: date, export: bool = False):
    rows = await action(request, "reports", "overview", since=since.isoformat(), until=until.isoformat())
    if not export:
        return rows
    csv = make_csv(("Kostenstelle", "Kategorie", "Gesamtbetrag"), (
        (spreadsheet_text(row["cost_center"]), STATUS_LABELS[row["category"]], money(row["total_cents"]))
        for row in rows
    ))
    return attachment(csv, "reisekosten.csv", "text/csv")


@app.get("/api/reports/exports", response_model=list[FinanceBatch])
async def finance_exports(request: Request):
    return await action(request, "reports", "exports")


@app.post("/api/reports/exports", status_code=201, response_model=ExportRequest)
async def create_finance_export(body: ExportRequest, request: Request):
    return await action(request, "reports", "create_export", id=str(body.id))


@app.get("/api/reports/exports/{export_id}/file", response_class=Response,
         responses={200: {"content": {"text/csv": {}}}})
async def finance_csv(export_id: UUID, request: Request):
    rows = await action(request, "reports", "download_export", id=str(export_id))
    csv = make_csv(("Personalnummer", "Kostenstelle", "Gesamtbetrag", "MwSt 0 %", "MwSt 7 %", "MwSt 19 %"), (
        (spreadsheet_text(row["personnel_no"]), spreadsheet_text(row["cost_center"]), money(row["total_cents"]),
         money(row["vat_0_cents"]), money(row["vat_7_cents"]), money(row["vat_19_cents"]))
        for row in rows
    ))
    return attachment(csv, f"finanzbuchhaltung-{export_id}.csv", "text/csv")


@app.get("/api/privacy", response_class=Response, responses={
    200: {"description": "JSON-Datei mit Kontodaten, Abrechnungen und Workflow-Aktivitäten",
          "content": {"application/json": {"schema": {"type": "object"}}}},
})
async def privacy(request: Request):
    data = await action(request, "reports", "privacy")
    return attachment(JSONResponse(data).body, "expenseflow-meine-daten.json", "application/json")


async def scheduled_cleanup(service: Supabase):
    count = await service.purge()
    logging.getLogger("expenseflow").info("Aufbewahrungslauf abgeschlossen; Dateipfade bearbeitet: %s", count)


def expenseflow_openapi():
    if app.openapi_schema is None:
        schema = get_openapi(title=app.title, version=app.version, description=app.description, routes=app.routes)
        schema.setdefault("components", {}).setdefault("securitySchemes", {})["ExpenseFlowSession"] = {
            "type": "apiKey", "in": "cookie", "name": COOKIE,
        }
        schema["security"] = [{"ExpenseFlowSession": []}]
        schema["paths"]["/api/health"]["get"]["security"] = []
        schema["paths"]["/api/session"]["post"]["security"] = []
        app.openapi_schema = schema
    return app.openapi_schema


app.openapi = expenseflow_openapi
app.add_middleware(RequestSizeLimit)
