import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = 'http://localhost:5173';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, locale: 'de-DE' });
  await page.clock.install();
  const id = '11c25435-fece-4401-b729-54dbf0baa065';
  const user = { id, email: 'synthetic-idle@example.test', name: 'Synthetische Abnahmeperson',
    role: 'employee', active: true, must_change: false, executive: false, manager_id: null,
    personnel_no: 'QA-IDLE', cost_center: 'QA' };
  const draft = { id, employee_id: id, employee_name: user.name, destination: 'Synthetische Reise im offenen Tab',
    start_at: '2026-03-16T08:00:00+01:00', end_at: '2026-03-16T12:00:00+01:00',
    cost_center: 'QA', status: 'draft' };
  let idleDeadlineReached = false;
  let requestsAfterDeadline = 0;
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (idleDeadlineReached) {
      requestsAfterDeadline += 1;
      return route.fulfill({ status: 401, json: { detail: 'Die Sitzung ist abgelaufen.' } });
    }
    const responses = { '/api/session': user, '/api/cost-centers': [], '/api/claims': [draft] };
    return route.fulfill({ json: responses[path] ?? [] });
  });
  await page.goto(base);
  const title = page.getByText(draft.destination, { exact: true });
  await title.waitFor();
  idleDeadlineReached = true;
  await page.clock.fastForward(30 * 60 * 1000 + 1000);
  await title.waitFor({ state: 'hidden', timeout: 1000 }).catch(() => undefined);
  const remainsVisible = await title.isVisible();
  const automaticChecks = requestsAfterDeadline;
  // No data leaves this browser context: it fulfils every API request with synthetic data.
  if (remainsVisible) {
    await page.getByRole('link', { name: 'Mein Konto', exact: true }).click();
    await page.getByRole('heading', { name: 'Anmelden', exact: true }).waitFor();
  }
  console.log('IDLE UI:', JSON.stringify({ minutesSimulated: 30, remainsVisible, automaticChecks,
    recoveredOnActivity: remainsVisible && requestsAfterDeadline > automaticChecks }));
  assert.ok(!remainsVisible, 'The rendered account data must clear when the idle timeout is reached');
} finally { await browser.close(); }
