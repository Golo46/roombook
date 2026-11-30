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

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const multipart = data instanceof FormData;
  const options: RequestInit = { method, credentials: 'same-origin' };
  if (data !== undefined) {
    options.body = multipart ? data : JSON.stringify(data);
    if (!multipart) options.headers = { 'Content-Type': 'application/json' };
  }
  const response = await fetch(root + path, options);
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const detail = error?.detail;
    const fields: { field: string; message: string }[] = error?.fields ?? detail?.fields ?? [];
    const message = fields.length ? fields.map((field) => field.message).join(' ')
      : (typeof detail === 'string' ? detail : detail?.message) ?? 'Die Anfrage konnte nicht verarbeitet werden.';
    throw new ApiError(response.status, message);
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
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export const money = (cents: number) => moneyFormat.format(cents / 100);
export const dateLabel = (value: string) => dateFormat.format(new Date(value));
export const timeLabel = (value: string) => dateTimeFormat.format(new Date(value));

export function timeInput(value: string | Date) {
  const parts = Object.fromEntries(inputFormat.formatToParts(typeof value === 'string' ? new Date(value) : value)
    .map(({ type, value }) => [type, value]));
  return parts.year + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute;
}

export function berlinIso(localValue: string) {
  for (const offset of ['+02:00', '+01:00']) {
    const input = localValue + ':00' + offset;
    const parsed = new Date(input);
    if (Number.isFinite(parsed.valueOf()) && timeInput(parsed) === localValue) return input;
  }
  throw new Error('Die Uhrzeit existiert in der Zeitzone Europe/Berlin nicht. Prüfe die Zeitumstellung.');
}

export function cents(value: FormDataEntryValue | null) {
  const input = String(value ?? '').trim().replace(',', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(input)) {
    throw new Error('Gib einen Eurobetrag mit maximal zwei Nachkommastellen ein.');
  }
  const [euro, decimal = ''] = input.split('.');
  return Number(euro) * 100 + Number(decimal.padEnd(2, '0'));
}
