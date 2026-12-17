// Typisierte Funktion je API-Endpunkt (Reengineering B-003 #42 / B-002 #41, KI-unterstützt: Claude).
// Gegenstück zum Repository im Backend: Komponenten rufen z. B. claimsApi.transition(claim, …) statt
// api('/claims/' + id + '/transitions?revision=…', 'POST', …). Pfade, Methoden und Nutzdaten sind unverändert;
// tests/frontend.test.mjs prüft sie gegen die bisherigen Aufrufe.
import {
  api, claimMutation, type Account, type AdminAccount, type Center, type Claim, type CostTotal, type FinanceBatch, type Rate,
  type Status, type Summary,
} from './api.ts';

// Datentypen der Antworten gehören zum typisierten Client und werden hier mit angeboten.
export type { Account, AdminAccount, Center, Claim, CostTotal, FinanceBatch, Rate, Summary } from './api.ts';

type Fields = Record<string, unknown>;
const claimPath = (claim: Claim, rest = '') => claimMutation('/claims/' + claim.id + rest, claim.revision);

export const sessionApi = {
  current: () => api<Account>('/session'),
  login: (email: unknown, password: unknown) => api<Account>('/session', 'POST', { email, password }),
  logout: () => api<void>('/session', 'DELETE'),
  changePassword: (password: unknown, currentPassword: unknown) =>
    api<Account>('/session/password', 'PUT', { password, current_password: currentPassword }),
};

export const claimsApi = {
  list: (query: URLSearchParams) => api<Summary[]>('/claims?' + query),
  get: (id: string) => api<Claim>('/claims/' + id),
  create: (trip: Fields) => api<Claim>('/claims', 'POST', trip),
  update: (claim: Claim, trip: Fields) => api<Claim>(claimPath(claim), 'PUT', trip),
  transition: (claim: Claim, change: { status: Status; reason?: string }) =>
    api<Claim>(claimPath(claim, '/transitions'), 'POST', change),
  saveReceipt: (claim: Claim, receiptId: string | undefined, transfer: FormData) =>
    api<Claim>(claimPath(claim, '/receipts' + (receiptId ? '/' + receiptId : '')), receiptId ? 'PUT' : 'POST', transfer),
  deleteReceipt: (claim: Claim, receiptId: string) => api<Claim>(claimPath(claim, '/receipts/' + receiptId), 'DELETE'),
};

export const adminApi = {
  centers: () => api<Center[]>('/cost-centers'),
  saveCenter: (isNew: boolean, code: string, center: Fields) =>
    api(isNew ? '/cost-centers' : '/cost-centers/' + encodeURIComponent(code), isNew ? 'POST' : 'PUT', center),
  accounts: () => api<AdminAccount[]>('/accounts'),
  saveAccount: (accountId: string | undefined, account: Fields) =>
    api<AdminAccount>(accountId ? '/accounts/' + accountId : '/accounts', accountId ? 'PUT' : 'POST', account),
  deleteAccount: (accountId: string) => api('/accounts/' + accountId, 'DELETE'),
  retention: () => api<{ retention_years: number | null }>('/retention'),
  saveRetention: (years: number) => api<{ retention_years: number }>('/retention', 'PUT', { years }),
  rates: () => api<Rate[]>('/allowance-rates'),
  saveRate: (rate: { valid_from: string; partial_cents: number; full_cents: number }) =>
    api<Rate[]>('/allowance-rates/' + rate.valid_from, 'PUT', rate),
};

export const reportsApi = {
  costs: (query: string) => api<CostTotal[]>('/reports/costs?' + query),
  exports: () => api<FinanceBatch[]>('/reports/exports'),
  createExport: (id: string) => api('/reports/exports', 'POST', { id }),
};
