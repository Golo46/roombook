import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = 'http://localhost:5173';
const minutes = claim => (Date.parse(claim.end_at) - Date.parse(claim.start_at)) / 60_000;
const allowance = claim => claim.allowances.reduce((sum, day) => sum + (day.cents ?? 0), 0);
const samples = [[chromium, 'UTC', 280], [firefox, 'Europe/Berlin', 281], [webkit, 'America/New_York', 282]];

for (const [engine, timezoneId, user] of samples) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({ timezoneId });
    const page = await context.newPage();
    await page.goto(base);
    await page.getByLabel('E-Mail-Adresse').fill('bench-' + user + '@example.test');
    await page.getByLabel('Passwort', { exact: true }).fill(process.env.EXPENSEFLOW_E2E_PASSWORD);
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await page.getByRole('heading', { name: 'Meine Abrechnungen' }).waitFor();

    const start = () => page.getByLabel('Beginn (deutsche Zeit)');
    const end = () => page.getByLabel('Ende (deutsche Zeit)');
    const startOffset = () => page.getByLabel('Zeitumstellung beim Beginn');
    const endOffset = () => page.getByLabel('Zeitumstellung beim Ende');
    const edit = () => page.getByRole('button', { name: 'Reisedaten bearbeiten' }).click();
    async function save(method, label) {
      const completed = page.waitForResponse(item => item.request().method() === method &&
        new URL(item.url()).pathname.startsWith('/api/claims'));
      await page.getByRole('button', { name: label, exact: true }).click();
      const response = await completed;
      assert.equal(response.status(), method === 'POST' ? 201 : 200, await response.text());
      const claim = await response.json();
      await page.getByRole('heading', { name: claim.destination, exact: true }).waitFor();
      return claim;
    }
    const saveEdit = () => save('PUT', 'Änderungen speichern');
    async function enter(title, beginning, finish) {
      await page.goto(base + '/abrechnungen/neu');
      await page.getByLabel('Reiseziel').fill(title);
      await page.getByLabel('Anlass').fill('Synthetische Zeitprüfung');
      await start().fill(beginning);
      await end().fill(finish);
    }
    const create = () => save('POST', 'Reise anlegen');
    async function read(id) {
      const res = await context.request.get(base + '/api/claims/' + id);
      assert.equal(res.status(), 200);
      return res.json();
    }

    await enter('Doppelte Stunde', '2026-10-25T02:30', '2026-10-25T10:30');
    await startOffset().waitFor();
    assert.equal(await endOffset().count(), 0);
    assert.equal(await startOffset().evaluate(field => field.checkValidity()), false);
    await startOffset().selectOption('2026-10-25T02:30:00+02:00');
    const early = await create();
    assert.equal(early.start_at, '2026-10-25T00:30:00Z');
    assert.equal(minutes(early), 540);
    assert.equal(allowance(early), 2500);

    await edit();
    await page.getByLabel('Reiseziel').fill('Nur Reiseziel geändert');
    const renamed = await saveEdit();
    assert.deepEqual([renamed.start_at, renamed.end_at, allowance(renamed)], [early.start_at, early.end_at, 2500]);
    await edit();
    await page.getByLabel('Anlass').fill('Nur Reiseanlass geändert');
    const changed = await saveEdit();
    assert.deepEqual([changed.start_at, changed.end_at], [early.start_at, early.end_at]);
    await edit();
    await page.getByLabel('Anlass').fill('Nicht speichern');
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
    await page.reload();
    await page.getByRole('heading', { name: renamed.destination, exact: true }).waitFor();
    assert.equal((await read(early.id)).purpose, 'Nur Reiseanlass geändert');

    await edit();
    await startOffset().selectOption('2026-10-25T02:30:00+01:00');
    const late = await saveEdit();
    assert.deepEqual([late.start_at, late.end_at, minutes(late), allowance(late)],
      ['2026-10-25T01:30:00Z', early.end_at, 480, 0]);
    await edit();
    await end().fill('2026-10-25T10:29');
    const short = await saveEdit();
    assert.deepEqual([short.start_at, short.end_at, minutes(short), allowance(short)],
      [late.start_at, '2026-10-25T09:29:00Z', 479, 0]);

    await enter('Doppeltes Ende', '2027-10-31T00:30', '2027-10-31T02:30');
    assert.equal(await startOffset().count(), 0);
    await endOffset().selectOption('2027-10-31T02:30:00+01:00');
    const doubledEnd = await create();
    assert.equal(doubledEnd.end_at, '2027-10-31T01:30:00Z');
    assert.equal(minutes(doubledEnd), 180);

    await enter('Frühjahrssprung', '2027-03-28T02:30', '2027-03-28T10:00');
    await page.getByText('Diese Uhrzeit existiert in Europe/Berlin nicht.', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Reise anlegen', exact: true }).click();
    await start().waitFor();
    assert.equal(await start().getAttribute('aria-invalid'), 'true');
    await start().fill('2027-03-28T01:00');
    const spring = await create();
    assert.equal(minutes(spring), 480);
    assert.equal(allowance(spring), 0);

    await enter('Sommer', '2027-06-07T08:00', '2027-06-07T10:00');
    const summer = await create();
    assert.equal(summer.start_at, '2027-06-07T06:00:00Z');
    await enter('Winter über Mitternacht', '2026-10-28T19:00', '2026-10-29T04:30');
    const midnight = await create();
    assert.equal(midnight.start_at, '2026-10-28T18:00:00Z');
    assert.equal(minutes(midnight), 570);
    assert.equal(midnight.allowances[0].day, '2026-10-28');
    assert.equal(allowance(midnight), 2500);
    console.log(engine.name(), timezoneId, 'Berlin instants, both folds, spring gap, editing, reload, cancellation and allowance boundaries passed');
  } finally { await browser.close(); }
}
