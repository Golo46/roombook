import { attachedSession, isCurrentSession, recordSessionActivity } from './session.ts';

export type Role = 'employee' | 'supervisor' | 'accounting' | 'admin';
export type Status = 'draft' | 'submitted' | 'approved' | 'released' | 'rejected';
export type Category = 'transport' | 'lodging' | 'other' | 'allowance';

export type Account = {
  id: string;
  email: string;
  name: string;
  personnel_no: string;
  role: Role;
  cost_center: string;
  manager_id: string | null;
  executive: boolean;
  active: boolean;
  must_change?: boolean;
};

export type Center = { code: string; name: string; active: boolean };
export type AdminAccount = Account & { locked_until?: string | null };
export type Summary = {
  id: string;
  employee_id: string;
  employee_name: string;
  destination: string;
  start_at: string;
  end_at: string;
  status: Status;
  cost_center: string;
};
export type Meal = { breakfast: boolean; lunch: boolean; dinner: boolean };
export type Receipt = {
  id: string;
  receipt_date: string;
  category: Category;
  gross_cents: number;
  net_cents: number;
  vat_cents: number;
  vat_rate: number;
  is_ticket: boolean;
  filename: string;
};
export type Claim = Summary & {
  revision?: number | null;
  submission_deadline_local?: string | null;
  purpose: string;
  overnight: boolean;
  meals: Record<string, Meal>;
  receipts: Receipt[];
  allowances: { day: string; tier: 'partial' | 'full'; cents: number | null; missing_rate: boolean }[];
  history: { id: number; to_status: Status; changed_at: string; actor_name: string | null; reason: string | null }[];
};
export type Rate = { valid_from: string; partial_cents: number; full_cents: number };
export type CostTotal = { cost_center: string; category: Category; total_cents: number };
export type FinanceBatch = { id: string; created_at: string; entry_count: number };

const root = '/api';
export const sessionExpired = 'expenseflow:session-expired';
const fieldLabels: Record<string, string> = {
  email: 'E-Mail-Adresse', password: 'Passwort', current_password: 'Bisheriges Passwort',
  start_at: 'Reisebeginn', end_at: 'Reiseende', destination: 'Reiseziel', purpose: 'Anlass',
  cost_center: 'Kostenstelle', receipt_date: 'Belegdatum', gross_cents: 'Bruttobetrag',
  vat_rate: 'Mehrwertsteuer', category: 'Kategorie', file: 'Belegdatei', reason: 'Begründung',
  personnel_no: 'Personalnummer', name: 'Name', manager_id: 'Vorgesetzte Person', role: 'Rolle',
  code: 'Kostenstellennummer', years: 'Aufbewahrungsfrist', valid_from: 'Gültig ab',
  full_cents: 'Voller Satz', partial_cents: 'Teilsatz', since: 'Auswertung von', until: 'Auswertung bis',
};

export class ApiError extends Error {
  constructor(public readonly status: number, message: string,
    public readonly fields: { field: string; message: string }[] = []) {
    super(message);
  }
}

type FieldError = { field: string; message: string };

// B-003 (#42): Der Aufruf ist in kleine Schritte zerlegt (Anfrage bauen, Fehler übersetzen, Sitzung pflegen).
// Verhalten unverändert; jeder Schritt ist einzeln lesbar und testbar.
function requestOptions(method: string, data: unknown): RequestInit {
  const options: RequestInit = { method, credentials: 'same-origin' };
  if (data === undefined) return options;
  const multipart = data instanceof FormData;
  options.body = multipart ? data : JSON.stringify(data);
  if (!multipart) options.headers = { 'Content-Type': 'application/json' };
  return options;
}

function isLogin(path: string, method: string) {
  return path === '/session' && method === 'POST';
}

function labelled({ field, message }: FieldError) {
  const label = Object.hasOwn(fieldLabels, field) ? fieldLabels[field] : undefined;
  return label ? `${label}: ${message}` : message;
}

/** Übersetzt die Fehlerantwort der API in eine verständliche Meldung (Feldfehler mit deutscher Bezeichnung). */
export function errorFromResponse(status: number, error: unknown): ApiError {
  const body = (error ?? {}) as { detail?: unknown; fields?: FieldError[] };
  const detail = body.detail as { fields?: FieldError[]; message?: string } | string | undefined;
  const fields: FieldError[] = body.fields ?? (typeof detail === 'object' ? detail?.fields : undefined) ?? [];
  if (fields.length) return new ApiError(status, fields.map(labelled).join(' '), fields);
  const text = typeof detail === 'string' ? detail : detail?.message;
  return new ApiError(status, text ?? 'Die Anfrage konnte nicht verarbeitet werden.', fields);
}

async function failure(response: Response, path: string, method: string, sessionId: string | null) {
  if (response.status === 401 && isCurrentSession(sessionId) && !isLogin(path, method)) {
    window.dispatchEvent(new Event(sessionExpired));
  }
  return errorFromResponse(response.status, await response.json().catch(() => null));
}

export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const sessionId = attachedSession();
  const startedAt = Date.now();
  const response = await fetch(root + path, requestOptions(method, data));
  if (!response.ok) throw await failure(response, path, method, sessionId);
  if (!(path === '/session' && (method === 'POST' || method === 'DELETE'))) {
    recordSessionActivity(sessionId, startedAt);
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export function showError(error: unknown) {
  return error instanceof Error ? error.message : 'Ein unerwarteter Fehler ist aufgetreten.';
}

export const statusText: Record<Status, string> = {
  draft: 'Entwurf', submitted: 'Eingereicht', approved: 'Genehmigt', released: 'Freigegeben', rejected: 'Zurückgewiesen',
};
export const categoryText: Record<Category, string> = {
  transport: 'Fahrtkosten', lodging: 'Übernachtung', other: 'Sonstiges', allowance: 'Verpflegungspauschalen',
};
export const roleText: Record<Role, string> = {
  employee: 'Mitarbeitende', supervisor: 'Vorgesetzte', accounting: 'Buchhaltung', admin: 'Administration',
};

const moneyFormat = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const dateFormat = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short' });
const inputFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3, hourCycle: 'h23',
});

export const money = (cents: number) => moneyFormat.format(cents / 100);
export const dateLabel = (value: string) => dateFormat.format(new Date(value));
export const timeLabel = (value: string) => dateTimeFormat.format(new Date(value));

export function berlinWallTime(value: string | Date) {
  const parts = Object.fromEntries(inputFormat.formatToParts(typeof value === 'string' ? new Date(value) : value)
    .map(({ type, value }) => [type, value]));
  const fractional = typeof value === 'string'
    ? /\.(\d{1,6})(?:Z|[+-]\d{2}:\d{2})$/i.exec(value)?.[1]?.padEnd(6, '0')
    : undefined;
  return parts.year + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute + ':' +
    parts.second + '.' + (fractional ?? parts.fractionalSecond + '000');
}

export function timeInput(value: string | Date) {
  return berlinWallTime(value).slice(0, 16);
}

export function claimMutation(path: string, revision: Claim['revision']) {
  return revision == null ? path : path + '?revision=' + revision;
}

const offsetLabelFormat = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', timeZoneName: 'long', year: 'numeric',
});

function offsetLabel(offset: number) {
  const seconds = Math.abs(offset) / 1000;
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  if (seconds % 60) parts.push(seconds % 60);
  return (offset < 0 ? '-' : '+') + parts.map(part => String(part).padStart(2, '0')).join(':');
}

export function berlinTimeOptions(localValue: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localValue)) return [];
  const wall = Date.parse(localValue + ':00Z');
  if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0, 16) !== localValue) return [];

  // Use Berlin's offsets on both sides of the requested wall time, then round-trip each candidate.
  // The surrounding days lie on opposite sides of a Berlin offset transition when the time is ambiguous.
  const day = 86_400_000;
  const offsets = new Set([wall - day, wall, wall + day].map(reference =>
    Date.parse(berlinWallTime(new Date(reference)).slice(0, 23) + 'Z') - reference));
  return [...offsets].map(offset => ({ offset, instant: new Date(wall - offset) }))
    .filter(({ instant }) => berlinWallTime(instant).slice(0, 19) === localValue + ':00')
    .sort((a, b) => a.instant.valueOf() - b.instant.valueOf())
    .map(({ offset, instant }) => {
      const label = offsetLabel(offset);
      const zone = offsetLabelFormat.formatToParts(instant).find(part => part.type === 'timeZoneName')?.value;
      return {
        value: label.length === 6 ? localValue + ':00' + label : instant.toISOString(),
        label: (zone ? zone + ' · ' : '') + 'UTC' + label,
      };
    });
}

export function berlinIso(localValue: string, selected = '', original?: string) {
  if (!selected && original && timeInput(original) === localValue) return original;
  const options = berlinTimeOptions(localValue);
  if (!options.length) {
    throw new Error('Diese Uhrzeit existiert in Europe/Berlin nicht. Wähle eine andere Uhrzeit.');
  }
  if (options.length === 1) return options[0].value;
  if (options.some(option => option.value === selected)) return selected;
  throw new Error('Diese Uhrzeit kommt zweimal vor. Wähle die Sommer- oder Winterzeit aus.');
}

export function cents(value: FormDataEntryValue | null) {
  const input = String(value ?? '').trim().replace(',', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(input)) {
    throw new Error('Gib einen Eurobetrag mit maximal zwei Nachkommastellen ein.');
  }
  const [euro, decimal = ''] = input.split('.');
  return Number(euro) * 100 + Number(decimal.padEnd(2, '0'));
}
