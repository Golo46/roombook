// Fachliche Regeln der Abrechnungsansicht ohne React (B-002 #41, B-010 #49): reine Funktionen,
// damit sie mit node:test geprüft werden können (tests/frontend.test.mjs). Verbindlich prüft weiterhin die Datenbank.
import { berlinWallTime, timeLabel, type Account, type Claim } from './api.ts';

export const pageSize = 25;
export const emptyFilters = { search: '', status: '', since: '', until: '' };
export type Filters = typeof emptyFilters;

/** Kalendertage einer Reise (höchstens 31), Ende um Mitternacht zählt nicht als eigener Tag. */
export function datesBetween(start: string, end: string) {
  if (!start || !end) return [];
  const current = new Date(start.slice(0, 10) + 'T00:00:00Z');
  const last = new Date(end.slice(0, 10) + 'T00:00:00Z');
  if (/^00:00(?::00(?:\.0+)?)?$/.test(end.slice(11))) last.setUTCDate(last.getUTCDate() - 1);
  const days: string[] = [];
  while (current <= last && days.length < 31) {
    days.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return days;
}

/** Was die angemeldete Person mit dieser Abrechnung tun darf. */
export function claimRights(claim: Claim, user: Account) {
  const own = claim.employee_id === user.id;
  return {
    editable: own && (claim.status === 'draft' || claim.status === 'rejected'),
    approving: !own && claim.status === 'submitted',
    releasing: !own && claim.status === 'approved' && user.role === 'accounting',
  };
}

/** Gründe, warum gerade nicht eingereicht werden kann (leer = Einreichen möglich). */
export function submissionBlockers(claim: Claim, editorOpen: boolean, now: Date): string[] {
  const missingRate = claim.allowances.some((day) => day.missing_rate);
  return [
    editorOpen && 'Speichere oder verwirf zuerst die geöffnete Bearbeitung.',
    Date.parse(claim.end_at) > now.valueOf() && ('Einreichung möglich ab ' + timeLabel(claim.end_at) + ' Uhr.'),
    claim.submission_deadline_local && berlinWallTime(now) > claim.submission_deadline_local &&
      'Die Einreichungsfrist für diese Reise ist bereits abgelaufen.',
    missingRate && 'Für den Reisezeitraum fehlt ein gültiger Pauschalensatz. Bitte wende dich an die Buchhaltung.',
  ].filter((reason): reason is string => Boolean(reason));
}
