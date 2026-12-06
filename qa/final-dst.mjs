import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = 'http://localhost:5173';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE' });
try {
  const page = await context.newPage();
  await page.goto(base);
  await page.getByLabel('E-Mail-Adresse').fill('bench-299@example.test');
  await page.getByLabel('Passwort', { exact: true }).fill(process.env.EXPENSEFLOW_E2E_PASSWORD);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await page.getByRole('heading', { name: 'Meine Abrechnungen' }).waitFor();
  const api = context.request;

  const day = '2026-10-25';
  const response = await api.post(base + '/api/claims', {
    headers: { Origin: base },
    data: { start_at: day + 'T02:30:00+01:00', end_at: day + 'T10:30:00+01:00', destination: 'Zeitwechsel Abnahme',
      purpose: 'Reiseanlass vor Bearbeitung', cost_center: 'TEST', overnight: false, meals: {} }
  });
  assert.equal(response.status(), 201, await response.text());
  const before = await response.json();
  await page.goto(base + '/abrechnungen/' + before.id);
  await page.getByRole('button', { name: 'Reisedaten bearbeiten' }).click();
  assert.equal(await page.getByLabel('Beginn (deutsche Zeit)').inputValue(), '2026-10-25T02:30');
  await page.getByLabel('Anlass').fill('Nur der Reiseanlass wurde korrigiert');
  const confirm = page.waitForEvent('dialog').then(dialog => dialog.dismiss());
  await page.getByRole('link', { name: 'Mein Konto', exact: true }).click();
  await confirm;
  assert.equal(await page.getByLabel('Anlass').inputValue(), 'Nur der Reiseanlass wurde korrigiert');
  console.log('Unsaved-form navigation cancelled and input preserved');
  await page.screenshot({ path: process.env.RUNNER_TEMP + '/expenseflow-dst-before.png', fullPage: true });
  const put = page.waitForResponse(item => item.request().method() === 'PUT' && new URL(item.url()).pathname === '/api/claims/' + before.id);
  await page.getByRole('button', { name: 'Änderungen speichern' }).click();
  const edited = await put;
  assert.equal(edited.status(), 200, await edited.text());
  const after = await edited.json();
  await page.getByRole('button', { name: 'Reisedaten bearbeiten' }).waitFor();
  await page.screenshot({ path: process.env.RUNNER_TEMP + '/expenseflow-dst-after.png', fullPage: true });
  const minutes = value => (Date.parse(value.end_at) - Date.parse(value.start_at)) / 60000;
  const cents = value => value.allowances.reduce((x, y) => x + y.cents, 0);
  console.log('DST:', JSON.stringify({ startBefore: before.start_at, startAfter: after.start_at,
    minutesBefore: minutes(before), minutesAfter: minutes(after),
    centsBefore: cents(before), centsAfter: cents(after), purposeUpdated: after.purpose !== before.purpose }));
  assert.equal(minutes(before), 480);
  assert.equal(cents(before), 0);
  assert.equal(after.start_at, before.start_at, 'EF-REG-01: preserve stored start');
  assert.equal(after.end_at, before.end_at, 'EF-REG-01: preserve stored end');
  assert.equal(minutes(after), 480);
  assert.equal(cents(after), 0);
} finally { await browser.close(); }
