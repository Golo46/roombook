import assert from 'node:assert/strict';
import test from 'node:test';
import { berlinIso, berlinTimeOptions, berlinWallTime, cents, claimMutation, timeInput } from '../frontend/api.ts';
import { readRoute, routePath } from '../frontend/navigation.ts';

test('Eurobeträge bleiben auch an Rundungsgrenzen centgenau', () => {
  assert.equal(cents('0,01'), 1);
  assert.equal(cents('12.35'), 1235);
  assert.throws(() => cents('0.123'));
});

test('Berlin-Zeiten zeigen über Sommer- und Winterzeit die korrekte Uhrzeit', () => {
  assert.equal(timeInput('2026-11-30T13:00Z'), '2026-11-30T14:00');
  assert.equal(berlinIso('2026-06-01T14:00'), '2026-06-01T14:00:00+02:00');
  assert.equal(berlinIso('2026-11-30T14:00'), '2026-11-30T14:00:00+01:00');
  assert.equal(berlinWallTime('2026-11-30T13:00:01.123Z'), '2026-11-30T14:00:01.123000');
  assert.throws(() => berlinIso('2026-03-29T02:30'));
});

test('Direktlinks bewahren Ansicht und Abrechnungs-ID', () => {
  const id = 'a4d10cac-5b13-4cee-bd63-d8d76098d7e1';
  assert.deepEqual(readRoute(routePath({ page: 'inbox', id })), { page: 'inbox', id });
  assert.deepEqual(readRoute('/abrechnungen/neu'), { page: 'mine', creating: true });
  assert.deepEqual(readRoute('/'), { page: 'mine' });
  assert.equal(readRoute('/organisation/' + id), null);
  assert.equal(readRoute('/abrechnungen/ungueltig'), null);
});

test('Formulare senden auch die erste Abrechnungsversion', () => {
  assert.equal(claimMutation('/claims/1', 0), '/claims/1?revision=0');
  assert.equal(claimMutation('/claims/1', 12), '/claims/1?revision=12');
  assert.equal(claimMutation('/claims/1', null), '/claims/1');
});

test('Berliner Doppelstunde verlangt eine Auswahl und erhält gespeicherte Präzision', () => {
  const wall = '2026-10-25T02:30';
  const choices = berlinTimeOptions(wall);
  assert.deepEqual(choices.map(option => option.value), [
    '2026-10-25T02:30:00+02:00', '2026-10-25T02:30:00+01:00',
  ]);
  assert.throws(() => berlinIso(wall), /kommt zweimal vor/);
  assert.equal(berlinIso(wall, choices[0].value), '2026-10-25T02:30:00+02:00');
  const stored = '2026-10-25T01:30:23.123456Z';
  assert.equal(berlinIso(wall, '', stored), stored);
  assert.equal(berlinIso(wall, choices[1].value), '2026-10-25T02:30:00+01:00');
  assert.equal(berlinWallTime('2026-09-11T22:00:00.000001Z'), '2026-09-12T00:00:00.000001');
  assert.equal(berlinIso('1890-01-01T10:00'), '1890-01-01T09:06:32.000Z');
  assert.deepEqual(berlinTimeOptions('2026-03-29T02:30'), []);
  assert.deepEqual(berlinTimeOptions('2026-02-31T02:30'), []);
});

// Reengineering B-002/B-003/B-010 (#41, #42, #49), KI-unterstützt: Claude: Regeln ohne React direkt geprüft.
import { errorFromResponse } from '../frontend/api.ts';
import { claimRights, datesBetween, submissionBlockers } from '../frontend/claimRules.ts';
import { navigationFor, pageTitle, routeInfo } from '../frontend/workspaceRules.ts';

test('API-Fehler werden mit deutscher Feldbezeichnung gemeldet', () => {
  const fields = errorFromResponse(422, { detail: 'x', fields: [{ field: 'purpose', message: 'Zu kurz.' }, { field: 'x', message: 'Y.' }] });
  assert.equal(fields.message, 'Anlass: Zu kurz. Y.');
  assert.equal(fields.status, 422);
  assert.equal(errorFromResponse(409, { detail: 'Konflikt.' }).message, 'Konflikt.');
  assert.equal(errorFromResponse(422, { detail: { message: 'Ungültig.', fields: [] } }).message, 'Ungültig.');
  assert.equal(errorFromResponse(500, null).message, 'Die Anfrage konnte nicht verarbeitet werden.');
});

const user = { id: 'me', role: 'employee' };
const claim = (status, employee_id = 'me', extra = {}) => ({
  status, employee_id, end_at: '2026-01-01T12:00:00Z', allowances: [], submission_deadline_local: null, ...extra,
});

test('Rechte je Status: eigene Entwürfe bearbeiten, fremde genehmigen, Buchhaltung gibt frei', () => {
  assert.deepEqual(claimRights(claim('draft'), user), { editable: true, approving: false, releasing: false });
  assert.deepEqual(claimRights(claim('rejected'), user), { editable: true, approving: false, releasing: false });
  assert.deepEqual(claimRights(claim('submitted'), user), { editable: false, approving: false, releasing: false });
  assert.deepEqual(claimRights(claim('submitted', 'other'), user), { editable: false, approving: true, releasing: false });
  assert.equal(claimRights(claim('approved', 'other'), user).releasing, false);
  assert.equal(claimRights(claim('approved', 'other'), { id: 'me', role: 'accounting' }).releasing, true);
  assert.equal(claimRights(claim('approved'), { id: 'me', role: 'accounting' }).releasing, false);
});

test('Einreichen: Gründe für eine Sperre', () => {
  const now = new Date('2026-02-01T12:00:00Z');
  assert.deepEqual(submissionBlockers(claim('draft'), false, now), []);
  assert.equal(submissionBlockers(claim('draft'), true, now).length, 1);
  assert.match(submissionBlockers(claim('draft', 'me', { end_at: '2026-03-01T12:00:00Z' }), false, now)[0], /Einreichung möglich ab/);
  assert.match(submissionBlockers(claim('draft', 'me', { submission_deadline_local: '2026-01-31T00:00:00.000000' }), false, now)[0], /abgelaufen/);
  assert.match(submissionBlockers(claim('draft', 'me', { allowances: [{ missing_rate: true }] }), false, now)[0], /Pauschalensatz/);
});

test('Reisetage: Ende um Mitternacht zählt nicht, höchstens 31 Tage', () => {
  assert.deepEqual(datesBetween('2026-03-16T08:00', '2026-03-18T00:00'), ['2026-03-16', '2026-03-17']);
  assert.deepEqual(datesBetween('2026-03-16T08:00', '2026-03-16T12:00'), ['2026-03-16']);
  assert.equal(datesBetween('2026-01-01T08:00', '2026-03-01T08:00').length, 31);
  assert.deepEqual(datesBetween('', '2026-01-01T08:00'), []);
});

test('Navigation und Seitentitel je Rolle und Route', () => {
  assert.deepEqual(navigationFor('employee'), ['mine', 'inbox', 'profile']);
  assert.deepEqual(navigationFor('accounting'), ['mine', 'inbox', 'rates', 'reports', 'profile']);
  assert.deepEqual(navigationFor('admin'), ['mine', 'inbox', 'organization', 'profile']);
  assert.equal(pageTitle(null, true, null), 'Seite nicht gefunden');
  assert.equal(pageTitle({ page: 'organization' }, false, null), 'Kein Zugriff');
  assert.equal(pageTitle({ page: 'mine', id: 'x' }, true, { destination: 'Rom' }), 'Rom');
  assert.equal(pageTitle({ page: 'mine', id: 'x' }, true, null), 'Abrechnung');
  assert.equal(pageTitle({ page: 'mine', creating: true }, true, null), 'Dienstreise anlegen');
  assert.equal(pageTitle({ page: 'reports' }, true, null), 'Auswertung und Export');
  assert.deepEqual(routeInfo({ page: 'inbox', id: 'x' }), { page: 'inbox', claimId: 'x', creating: false, isList: true, inbox: true });
  assert.equal(routeInfo(null).isList, false);
});

// Reengineering B-003 (#42), KI-unterstützt: Claude: typisierte Endpunkte senden dieselben Anfragen wie zuvor.
import { adminApi, claimsApi, reportsApi, sessionApi } from '../frontend/endpoints.ts';

test('Typisierte Endpunkte: gleiche Pfade, Methoden und Nutzdaten wie die früheren api()-Aufrufe', async () => {
  const sent = [];
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  globalThis.window ??= { dispatchEvent: () => true };
  globalThis.fetch = async (url, init) => {
    sent.push([url, init.method, init.body instanceof FormData ? 'FormData' : init.body ?? null]);
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const claim = { id: 'c1', revision: 3 };
  await sessionApi.current();
  await sessionApi.login('a@example.test', 'geheim');
  await sessionApi.changePassword('neu', 'alt');
  await claimsApi.list(new URLSearchParams({ inbox: 'true', limit: '25', offset: '0' }));
  await claimsApi.get('c1');
  await claimsApi.create({ destination: 'Rom' });
  await claimsApi.update(claim, { destination: 'Rom' });
  await claimsApi.transition(claim, { status: 'rejected', reason: 'x' });
  await claimsApi.saveReceipt(claim, undefined, new FormData());
  await claimsApi.saveReceipt(claim, 'r1', new FormData());
  await claimsApi.deleteReceipt(claim, 'r1');
  await adminApi.saveCenter(false, 'A/1', { code: 'A/1', name: 'X', active: true });
  await adminApi.saveAccount(undefined, { name: 'N' });
  await adminApi.saveAccount('u1', { name: 'N' });
  await adminApi.saveRetention(8);
  await adminApi.saveRate({ valid_from: '2026-01-01', partial_cents: 1400, full_cents: 2800 });
  await reportsApi.costs('since=2026-01-01&until=2026-12-31');
  await reportsApi.createExport('e1');
  assert.deepEqual(sent, [
    ['/api/session', 'GET', null],
    ['/api/session', 'POST', '{"email":"a@example.test","password":"geheim"}'],
    ['/api/session/password', 'PUT', '{"password":"neu","current_password":"alt"}'],
    ['/api/claims?inbox=true&limit=25&offset=0', 'GET', null],
    ['/api/claims/c1', 'GET', null],
    ['/api/claims', 'POST', '{"destination":"Rom"}'],
    ['/api/claims/c1?revision=3', 'PUT', '{"destination":"Rom"}'],
    ['/api/claims/c1/transitions?revision=3', 'POST', '{"status":"rejected","reason":"x"}'],
    ['/api/claims/c1/receipts?revision=3', 'POST', 'FormData'],
    ['/api/claims/c1/receipts/r1?revision=3', 'PUT', 'FormData'],
    ['/api/claims/c1/receipts/r1?revision=3', 'DELETE', null],
    ['/api/cost-centers/A%2F1', 'PUT', '{"code":"A/1","name":"X","active":true}'],
    ['/api/accounts', 'POST', '{"name":"N"}'],
    ['/api/accounts/u1', 'PUT', '{"name":"N"}'],
    ['/api/retention', 'PUT', '{"years":8}'],
    ['/api/allowance-rates/2026-01-01', 'PUT', '{"valid_from":"2026-01-01","partial_cents":1400,"full_cents":2800}'],
    ['/api/reports/costs?since=2026-01-01&until=2026-12-31', 'GET', null],
    ['/api/reports/exports', 'POST', '{"id":"e1"}'],
  ]);
});
