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
