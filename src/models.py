from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel, ConfigDict, Field, StrictBool, StringConstraints, field_serializer, field_validator, model_validator,
)

from .domain import berlin_local_time, normalized_email, password_size
from .rules import (
    ACCOUNT_NAME_MAX, CENTER_CODE_PATTERN, CENTER_NAME_MAX, DESTINATION_LENGTH, GROSS_CENTS_MAX, PASSWORD_MIN_NEW,
    PERSONNEL_NO_MAX, PURPOSE_LENGTH, RATE_CENTS_MAX, RETENTION_YEARS, TRIP_MAX_DURATION,
)

CenterCode = Annotated[str, StringConstraints(pattern=CENTER_CODE_PATTERN)]
Role = Literal["employee", "supervisor", "accounting", "admin"]
ClaimStatus = Literal["draft", "submitted", "approved", "released", "rejected"]
Password = Annotated[str, StringConstraints(min_length=1, max_length=72)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)


class Login(Input):
    email: str
    password: Password

    @field_validator("email")
    @classmethod
    def check_email(cls, value):
        return normalized_email(value)

    @field_validator("password")
    @classmethod
    def check_password(cls, value):
        return password_size(value)


class PasswordChange(Input):
    current_password: Password
    password: Password

    @field_validator("current_password", "password")
    @classmethod
    def check_password(cls, value, info):
        return password_size(value, PASSWORD_MIN_NEW if info.field_name == "password" else 1)


class Account(Input):
    email: str
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=ACCOUNT_NAME_MAX)]
    personnel_no: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=PERSONNEL_NO_MAX)]
    cost_center: CenterCode
    role: Role
    manager_id: UUID | None
    active: StrictBool = True

    @field_validator("email")
    @classmethod
    def check_email(cls, value):
        return normalized_email(value)


class NewAccount(Account):
    password: Password

    @field_validator("password")
    @classmethod
    def check_password(cls, value):
        return password_size(value, PASSWORD_MIN_NEW)


class Center(Input):
    code: CenterCode
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=CENTER_NAME_MAX)]
    active: StrictBool = True


class Meal(Input):
    breakfast: StrictBool = False
    lunch: StrictBool = False
    dinner: StrictBool = False


class Trip(Input):
    start_at: datetime
    end_at: datetime
    destination: Annotated[str, StringConstraints(strip_whitespace=True, min_length=DESTINATION_LENGTH[0],
                                                  max_length=DESTINATION_LENGTH[1])]
    purpose: Annotated[str, StringConstraints(strip_whitespace=True, min_length=PURPOSE_LENGTH[0],
                                              max_length=PURPOSE_LENGTH[1])]
    cost_center: CenterCode
    overnight: StrictBool = False
    meals: dict[date, Meal] = Field(default_factory=dict, max_length=31)

    @field_validator("start_at", "end_at", mode="before")
    @classmethod
    def check_datetime_format(cls, value):
        if not isinstance(value, (str, datetime)):
            raise ValueError("Gib Datum und Uhrzeit mit Zeitzonenoffset an.")
        return value

    @field_validator("start_at", "end_at")
    @classmethod
    def localize(cls, value):
        return berlin_local_time(value)

    @field_serializer("start_at", "end_at", when_used="json")
    def serialize_instant(self, value: datetime) -> str:
        return value.astimezone(UTC).isoformat()

    @model_validator(mode="after")
    def check_dates(self):
        duration = self.end_at.astimezone(UTC) - self.start_at.astimezone(UTC)
        if not timedelta(0) < duration <= TRIP_MAX_DURATION:
            raise ValueError("Das Reiseende muss nach dem Beginn liegen. Maximaldauer sind 30 Tage.")
        last_day = self.end_at.date() - timedelta(days=self.end_at.time() == time.min)
        if any(not self.start_at.date() <= day <= last_day for day in self.meals):
            raise ValueError("Gestellte Mahlzeiten müssen innerhalb der Reise liegen.")
        if self.overnight and self.start_at.date() == self.end_at.date():
            raise ValueError("Eine Reise mit Übernachtung muss mindestens zwei Kalendertage berühren.")
        return self


class Receipt(Input):
    receipt_date: date
    category: Literal["transport", "lodging", "other"]
    gross_cents: int = Field(gt=0, le=GROSS_CENTS_MAX, strict=True)
    vat_rate: Literal[0, 7, 19]  # = rules.VAT_RATES (Literal braucht feste Werte, Gleichlauf siehe test_rule_sync)
    is_ticket: StrictBool = False

    @field_validator("vat_rate", mode="before")
    @classmethod
    def check_vat_type(cls, value):
        if type(value) is not int:
            raise ValueError("Wähle 0, 7 oder 19 Prozent Mehrwertsteuer.")
        return value

    @model_validator(mode="after")
    def check_ticket(self):
        if self.is_ticket and self.category != "transport":
            raise ValueError("Eine Fahrkarte muss als Fahrtkosten erfasst werden.")
        return self


class Transition(Input):
    status: Literal["submitted", "approved", "released", "rejected"]
    reason: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] = ""


class Rate(Input):
    valid_from: date
    partial_cents: int = Field(ge=0, le=RATE_CENTS_MAX, strict=True)
    full_cents: int = Field(ge=0, le=RATE_CENTS_MAX, strict=True)

    @model_validator(mode="after")
    def check_rates(self):
        if self.partial_cents > self.full_cents:
            raise ValueError("Der Teilsatz darf den vollen Satz nicht überschreiten.")
        return self


class Retention(Input):
    years: int = Field(ge=RETENTION_YEARS[0], le=RETENTION_YEARS[1], strict=True)


class ExportRequest(Input):
    id: UUID


class ErrorResponse(BaseModel):
    detail: str


class InvalidField(BaseModel):
    field: str
    message: str


class ValidationResponse(ErrorResponse):
    fields: list[InvalidField]


class AccountResponse(BaseModel):
    id: UUID
    name: str
    email: str
    personnel_no: str
    cost_center: CenterCode
    role: Role
    manager_id: UUID | None
    executive: bool
    active: bool
    must_change: bool | None = None


class AdminAccountResponse(AccountResponse):
    locked_until: datetime | None = None


class ClaimSummary(BaseModel):
    id: UUID
    employee_id: UUID
    employee_name: str
    destination: str
    start_at: datetime
    end_at: datetime
    cost_center: CenterCode
    status: ClaimStatus


class ReceiptResponse(Receipt):
    id: UUID
    claim_id: UUID
    net_cents: int
    vat_cents: int
    filename: str
    media_type: str


class AllowanceDay(BaseModel):
    day: date
    tier: Literal["partial", "full"]
    rate_from: date | None
    missing_rate: bool
    cents: int | None


class HistoryEntry(BaseModel):
    id: int
    changed_at: datetime
    actor_name: str | None
    to_status: Literal["draft", "submitted", "approved", "released", "rejected"]
    reason: str | None


class ClaimResponse(ClaimSummary):
    revision: int | None = None
    submission_deadline_local: str | None = None
    purpose: str
    overnight: bool
    meals: dict[date, Meal]
    receipts: list[ReceiptResponse]
    allowances: list[AllowanceDay]
    history: list[HistoryEntry]


class RetentionResponse(BaseModel):
    retention_years: int | None


class CostTotal(BaseModel):
    cost_center: str
    category: Literal["transport", "lodging", "other", "allowance"]
    total_cents: int


class FinanceBatch(BaseModel):
    id: UUID
    created_at: datetime
    entry_count: int


# Aus api.py hierher verschoben (B-008, #47), damit Commands sie ohne Zyklus nutzen können.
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
