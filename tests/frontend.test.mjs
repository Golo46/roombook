import assert from 'node:assert/strict';
import test from 'node:test';
import { berlinIso, cents, timeInput } from '../frontend/api.ts';

test('Eurobeträge bleiben auch an Rundungsgrenzen centgenau', () => {
  assert.equal(cents('0,01'), 1);
  assert.equal(cents('12.35'), 1235);
  assert.throws(() => cents('0.123'));
});

test('Berlin-Zeiten zeigen über Sommer- und Winterzeit die korrekte Uhrzeit', () => {
  assert.equal(timeInput('2026-11-30T13:00Z'), '2026-11-30T14:00');
  assert.equal(berlinIso('2026-06-01T14:00'), '2026-06-01T14:00:00+02:00');
  assert.equal(berlinIso('2026-11-30T14:00'), '2026-11-30T14:00:00+01:00');
  assert.throws(() => berlinIso('2026-03-29T02:30'));
});
