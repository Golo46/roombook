import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = 'http://localhost:5173';
const ttl = 30 * 60_000;
const account = { id: '970dfdc4-f31d-4c1b-b76d-6d3bc1255f6e', name: 'Synthetische Abnahmeperson', email: 'idle@example.test',
  role: 'employee', active: true, must_change: false, executive: false, manager_id: null, personnel_no: 'QA-IDLE', cost_center: 'QA' };
const destination = 'Synthetische Reise im offenen Tab';
const row = { id: '11c25435-fece-4401-b729-54dbf0baa065', employee_id: account.id, employee_name: account.name,
  destination, start_at: '2026-03-16T08:00:00+01:00', end_at: '2026-03-16T12:00:00+01:00', cost_center: 'QA', status: 'draft' };

for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext();
    const counts = { session: 0 };
    let allowed = true;
    await context.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      const method = route.request().method();
      if (path === '/api/session' && method === 'POST') { allowed = true; return route.fulfill({ json: account }); }
      if (path === '/api/session' && method === 'GET') counts.session++;
      if (!allowed) return route.fulfill({ status: 401, json: { detail: 'Die Sitzung ist abgelaufen.' } });
      const json = { '/api/session': account, '/api/cost-centers': [], '/api/claims': [row] }[path] ?? [];
      return route.fulfill({ json });
    });
    const first = await context.newPage();
    const second = await context.newPage();
    const start = new Date();
    await first.clock.install({ time: start });
    // Playwright shares the installed clock across both pages in this context.
    const sensitive = page => page.getByText(destination, { exact: true });
    const login = page => page.getByRole('heading', { name: 'Anmelden', exact: true });
    await first.bringToFront();
    await first.goto(base);
    await sensitive(first).waitFor();
    await second.bringToFront();
    await second.goto(base);
    await sensitive(second).waitFor();
    const before = counts.session;

    await first.clock.fastForward(ttl - 2 * 60_000);
    assert.ok(await sensitive(first).isVisible());
    assert.equal(counts.session, before);
    const renewal = second.waitForResponse(r => new URL(r.url()).pathname === '/api/session' && r.status() === 200);
    await second.bringToFront();
    await second.keyboard.press('Shift');
    await renewal;
    await second.waitForFunction(deadline => {
      return JSON.parse(localStorage.getItem('expenseflow-session-deadline')).expiresAt > deadline;
    }, start.getTime() + ttl);
    // The first page is inactive, but the verified activity in the second page is shared.
    await first.clock.fastForward(2 * 60_000 + 5_000);
    assert.ok(await sensitive(first).isVisible());
    assert.equal(counts.session, before + 1);

    // Advance the clock without delivering timer callbacks, like a waking browser.
    const expiry = start.getTime() + 2 * ttl + 10_000;
    await first.clock.setSystemTime(expiry);
    await first.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await login(first).waitFor();
    await second.clock.fastForward(ttl + 10_000);
    await login(second).waitFor();
    assert.equal(await sensitive(first).count(), 0);
    assert.equal(await sensitive(second).count(), 0);
    assert.equal(counts.session, before + 1);
    await first.bringToFront();
    await first.reload();
    await login(first).waitFor();
    assert.equal(counts.session, before + 1, 'Reload after idle does not renew');

    await first.getByLabel('E-Mail-Adresse').fill(account.email);
    await first.getByLabel('Passwort', { exact: true }).fill('Synthetisches Testpasswort');
    await first.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await sensitive(first).waitFor();
    const nav = first.getByRole('link', { name: 'Mein Konto', exact: true });
    await nav.click();
    await first.getByRole('heading', { name: 'Mein Konto', exact: true }).waitFor();
    allowed = false;
    await first.goBack({ waitUntil: 'domcontentloaded' });
    await login(first).waitFor();
    assert.equal(await sensitive(first).count(), 0, 'A server-side 401 clears the workspace');
    await first.goForward({ waitUntil: 'domcontentloaded' });
    await login(first).waitFor();
    const hidden = await context.newPage();
    await hidden.addInitScript(() => {
      let visibility = 'hidden';
      Object.defineProperty(document, 'visibilityState', { get: () => visibility });
      window.addEventListener('qa:show', () => {
        visibility = 'visible';
        document.dispatchEvent(new Event('visibilitychange'));
      });
    });
    const beforeHidden = counts.session;
    await hidden.goto(base);
    await hidden.getByText('ExpenseFlow wird geladen …', { exact: true }).waitFor();
    assert.equal(counts.session, beforeHidden, 'Hidden initial navigation does not contact the session endpoint');
    await hidden.evaluate(() => window.dispatchEvent(new Event('qa:show')));
    await login(hidden).waitFor();
    console.log(engine.name(), 'automatic expiration, no background renewal, secondary-tab input, wake, reload, history, 401 and re-login passed');
  } finally { await browser.close(); }
}
