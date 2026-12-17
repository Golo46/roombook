"""Repositories für den Datendienst (Reengineering B-008, #47), KI-unterstützt: Claude.

Jede Methode entspricht genau einer SQL-Operation (`ef_claim_<aktion>`, `ef_admin_<aktion>`, siehe B-001 #40).
Eingaben sind typisiert (Pydantic-Modelle, UUID, int); damit fallen Vertragsfehler beim Test auf und nicht erst
zur Laufzeit in der Datenbank. Die Repositories kennen weder HTTP noch FastAPI und lassen sich in Tests durch
eine Fake-Implementierung mit denselben Methoden ersetzen.
"""

from collections.abc import Callable
from datetime import date
from typing import Any
from uuid import UUID

from .models import Account, Center, NewAccount, Rate, Retention, Transition, Trip

Json = Any


def _dump(model) -> dict:
    return model.model_dump(mode="json")


class Repository:
    """Gemeinsamer Zugriff: Bereich, Sitzung und Gateway (Transport + Fehlerübersetzung).

    Die Sitzung wird erst beim ersten Aufruf gelesen, damit Eingabeprüfungen eines Commands wie bisher vor der
    Anmeldeprüfung greifen.
    """

    area = ""

    def __init__(self, gateway, token: str | Callable[[], str]):
        self._gateway = gateway
        self._token = token

    async def _call(self, operation: str, **payload) -> Json:
        session = self._token() if callable(self._token) else self._token
        return await self._gateway.rpc(self.area, operation, session, **payload)


class ClaimRepository(Repository):
    area = "claims"

    async def list(self, *, inbox: bool, limit: int, offset: int, search: str, status: str | None,
                   since: date | None, until: date | None) -> Json:
        return await self._call("list", inbox=inbox, limit=limit, offset=offset, search=search,
                                status_filter=status, since=since.isoformat() if since else None,
                                until=until.isoformat() if until else None)

    async def create(self, trip: Trip) -> Json:
        return await self._call("create", **_dump(trip))

    async def detail(self, claim_id: UUID) -> Json:
        return await self._call("detail", id=str(claim_id))

    async def edit(self, claim_id: UUID, revision: int | None, trip: Trip) -> Json:
        return await self._call("edit", id=str(claim_id), revision=revision, **_dump(trip))

    async def transition(self, claim_id: UUID, revision: int | None, transition: Transition) -> Json:
        return await self._call("transition", id=str(claim_id), revision=revision, **_dump(transition))

    async def reserve_file(self, claim_id: UUID, revision: int | None, object_path: str) -> None:
        await self._call("reserve_file", id=str(claim_id), object_path=object_path, revision=revision)

    async def add_receipt(self, claim_id: UUID, revision: int | None, receipt: dict) -> Json:
        return await self._call("add_receipt", id=str(claim_id), revision=revision, **receipt)

    async def edit_receipt(self, claim_id: UUID, receipt_id: UUID, revision: int | None, receipt: dict) -> Json:
        return await self._call("edit_receipt", id=str(claim_id), receipt_id=str(receipt_id), revision=revision,
                                **receipt)

    async def delete_receipt(self, claim_id: UUID, receipt_id: UUID, revision: int | None) -> Json:
        return await self._call("delete_receipt", id=str(claim_id), receipt_id=str(receipt_id), revision=revision)

    async def receipt_metadata(self, claim_id: UUID, receipt_id: UUID) -> Json:
        return await self._call("download", id=str(claim_id), receipt_id=str(receipt_id))


class AdminRepository(Repository):
    area = "admin"

    async def centers(self) -> Json:
        return await self._call("centers")

    async def create_center(self, center: Center) -> None:
        await self._call("create_center", **_dump(center))

    async def save_center(self, center: Center) -> Json:
        return await self._call("save_center", **_dump(center))

    async def accounts(self) -> Json:
        return await self._call("accounts")

    async def create_account(self, account: NewAccount) -> Json:
        return await self._call("create_account", **_dump(account))

    async def edit_account(self, account_id: UUID, account: Account) -> Json:
        return await self._call("edit_account", id=str(account_id), **_dump(account))

    async def delete_account(self, account_id: UUID) -> Json:
        return await self._call("delete_account", id=str(account_id))

    async def rates(self) -> Json:
        return await self._call("rates")

    async def save_rate(self, rate: Rate) -> Json:
        return await self._call("add_rate", **_dump(rate))

    async def retention(self, change: Retention | None = None) -> Json:
        return await self._call("retention", **(_dump(change) if change else {}))
