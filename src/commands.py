"""Anwendungsfälle als Commands (Reengineering B-008, #47), KI-unterstützt: Claude.

Ein Command bündelt für genau einen Anwendungsfall die Prüfungen an der API-Grenze und die Aufrufe der
Repositories. Die Routen in `api.py` lesen nur noch die Anfrage, bauen das Command und führen es aus.
Commands hängen nur von Repository-Schnittstellen ab und sind deshalb ohne Datenbank testbar
(`tests/test_commands.py` mit Fake-Repositories).
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import date
from typing import Any
from uuid import UUID, uuid4

from fastapi import HTTPException, UploadFile
from pydantic import ValidationError

from .domain import MAX_RECEIPT_BYTES, receipt_type
from .models import Center, Rate, Receipt, human_validation
from .repositories import AdminRepository, ClaimRepository
from .rules import FILENAME_MAX


class Command(ABC):
    @abstractmethod
    async def execute(self) -> Any:
        """Führt den Anwendungsfall aus und liefert die Antwortdaten."""


@dataclass
class ListClaims(Command):
    claims: ClaimRepository
    inbox: bool
    limit: int
    offset: int
    search: str
    status: str | None
    since: date | None
    until: date | None

    async def execute(self):
        if self.since is not None and self.until is not None and self.since > self.until:
            raise HTTPException(422, "Das Enddatum muss am oder nach dem Startdatum liegen.")
        return await self.claims.list(inbox=self.inbox, limit=self.limit, offset=self.offset, search=self.search,
                                      status=self.status, since=self.since, until=self.until)


@dataclass
class SaveReceipt(Command):
    """Beleg anlegen oder ändern; bei einer Datei: prüfen, Ablage reservieren, hochladen, dann speichern."""

    claims: ClaimRepository
    storage: Any  # Objekt mit async upload(path, body, media_type), in Produktion das Gateway
    claim_id: UUID
    metadata: str
    upload: UploadFile | None
    receipt_id: UUID | None = None
    revision: int | None = None

    async def execute(self):
        receipt = self._read_metadata()
        if self.upload is not None:
            receipt.update(await self._store_file())
        if self.receipt_id:
            return await self.claims.edit_receipt(self.claim_id, self.receipt_id, self.revision, receipt)
        return await self.claims.add_receipt(self.claim_id, self.revision, receipt)

    def _read_metadata(self) -> dict:
        try:
            return Receipt.model_validate_json(self.metadata).model_dump(mode="json")
        except ValidationError as error:
            details = human_validation(error.errors())
            raise HTTPException(422, {"detail": "Die Belegangaben sind ungültig.", "fields": details}) from error

    async def _store_file(self) -> dict:
        filename = _safe_filename(self.upload.filename)
        try:
            body = await self.upload.read(MAX_RECEIPT_BYTES + 1)
            media_type = receipt_type(body, filename)
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        finally:
            await self.upload.close()
        object_path = f"{self.claim_id}/{uuid4()}"
        await self.claims.reserve_file(self.claim_id, self.revision, object_path)
        await self.storage.upload(object_path, body, media_type)
        return {"object_path": object_path, "filename": filename, "media_type": media_type}


def _safe_filename(name: str | None) -> str:
    basename = (name or "").replace("\\", "/").rsplit("/", 1)[-1]
    filename = "".join(char for char in basename if char.isprintable())
    if not filename or len(filename) > FILENAME_MAX:
        raise HTTPException(422, f"Der Dateiname muss zwischen 1 und {FILENAME_MAX} Zeichen lang sein.")
    return filename


@dataclass
class SaveCenter(Command):
    admin: AdminRepository
    code: str
    center: Center

    async def execute(self):
        if self.code != self.center.code:
            raise HTTPException(422, "Die Kostenstellennummer passt nicht zur Anfrage.")
        return await self.admin.save_center(self.center)


@dataclass
class SaveRate(Command):
    admin: AdminRepository
    valid_from: date
    rate: Rate

    async def execute(self):
        if self.valid_from != self.rate.valid_from:
            raise HTTPException(422, "Das Gültigkeitsdatum passt nicht zur Anfrage.")
        return await self.admin.save_rate(self.rate)
