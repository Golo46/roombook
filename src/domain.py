"""Rules at the API boundary which do not require database access."""

import csv
import io
import re
from datetime import datetime
from zoneinfo import ZoneInfo

from .rules import PASSWORD_MAX_BYTES

MAX_RECEIPT_BYTES = 5_000_000
BERLIN = ZoneInfo("Europe/Berlin")
EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
FILE_TYPES = {
    "application/pdf": {".pdf"},
    "image/jpeg": {".jpg", ".jpeg"},
    "image/png": {".png"},
}
STATUS_LABELS = {
    "transport": "Fahrtkosten",
    "lodging": "Übernachtung",
    "other": "Sonstiges",
    "allowance": "Verpflegungspauschalen",
}


def password_size(password: str, minimum: int = 1) -> str:
    if len(password) < minimum or len(password.encode("utf-8")) > PASSWORD_MAX_BYTES or "\x00" in password:
        raise ValueError(f"Das Passwort braucht mindestens {minimum} Zeichen und maximal 72 UTF-8-Bytes.")
    return password


def normalized_email(value: str) -> str:
    email = value.strip().lower()
    if len(email) > 254 or not EMAIL.fullmatch(email):
        raise ValueError("Gib eine gültige E-Mail-Adresse an.")
    return email


def berlin_local_time(value: datetime) -> datetime:
    if value.utcoffset() is None:
        raise ValueError("Datum und Uhrzeit benötigen einen Zeitzonenoffset.")
    return value.astimezone(BERLIN)


def receipt_type(body: bytes, filename: str) -> str:
    if not 0 < len(body) <= MAX_RECEIPT_BYTES:
        raise ValueError("Belegdateien dürfen höchstens 5 MB groß sein und nicht leer sein.")
    extension = "." + filename.rsplit(".", 1)[-1].lower()
    candidates = {
        "application/pdf": body.startswith(b"%PDF-") and body[-1024:].rstrip().endswith(b"%%EOF"),
        "image/jpeg": body.startswith(b"\xff\xd8\xff") and body.endswith(b"\xff\xd9"),
        "image/png": body.startswith(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR")
        and body.endswith(b"\x00\x00\x00\x00IEND\xaeB\x60\x82"),
    }
    for media_type, signature_matches in candidates.items():
        if signature_matches and extension in FILE_TYPES[media_type]:
            return media_type
    raise ValueError("Der Dateiinhalt und die Dateiendung müssen zu PDF, JPG oder PNG passen.")


def money(cents: int) -> str:
    sign = "-" if cents < 0 else ""
    euro, rest = divmod(abs(cents), 100)
    return f"{sign}{euro},{rest:02d}"


def spreadsheet_text(value: str) -> str:
    if value.lstrip().startswith(("=", "+", "-", "@")) or value.startswith(("\r", "\n", "\t")):
        return "'" + value
    return value


def make_csv(headers: tuple[str, ...], rows) -> bytes:
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer, delimiter=";", lineterminator="\r\n")
    writer.writerow(headers)
    writer.writerows(rows)
    return buffer.getvalue().encode("utf-8-sig")
