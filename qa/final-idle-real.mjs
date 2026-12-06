import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://localhost:5173';
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const calls = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) calls.push(request.url());
  });
  await page.goto(base);
  await page.getByLabel('E-Mail-Adresse').fill('bench-299@example.test');
  await page.getByLabel('Passwort', { exact: true }).fill(process.env.EXPENSEFLOW_E2E_PASSWORD);
  const claimsLoaded = page.waitForResponse(response => new URL(response.url()).pathname === '/api/claims'
    && response.status() === 200);
  const started = Date.now();
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await claimsLoaded;
  const heading = page.getByRole('heading', { name: 'Meine Abrechnungen' });
  await heading.waitFor();
  await page.locator('.table-wrap tbody a').first().waitFor();
  const baseline = calls.length;
  console.log('Real-time idle started; no browser input follows for 30 minutes.');
  const login = page.getByRole('heading', { name: 'Anmelden', exact: true });
  await login.waitFor({ timeout: 31 * 60_000 });
  await page.getByText('Du wurdest nach 30 Minuten Inaktivität automatisch abgemeldet.', { exact: false }).waitFor();
  const elapsed = Math.round((Date.now() - started) / 1000);
  assert.ok(elapsed >= 1795 && elapsed <= 1860, String(elapsed));
  assert.equal(await heading.count(), 0);
  assert.equal(await page.locator('.table-wrap tbody a').count(), 0);
  assert.equal(calls.length, baseline, 'No background requests while idle');
  await new Promise(resolve => setTimeout(resolve, 1500));
  const end = (await page.request.get(base + '/api/session')).status();
  assert.equal(end, 401, 'Server rejects the idle cookie as well');
  await page.reload();
  await login.waitFor();
  assert.equal(await heading.count(), 0);
  console.log('Real-time browser/server idle passed after', elapsed, 'seconds, no background API traffic.');
} finally { await browser.close(); }
