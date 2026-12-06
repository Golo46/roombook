import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
const base = 'https://expenseflow.luz-bluemlein-24.workers.dev';
const views = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
];
for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch();
  try {
    for (const viewport of views) {
      const page = await browser.newPage({ viewport, locale: 'de-DE' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
      await page.locator('input[type=password]').waitFor();
      const email = page.locator('input[type=email]');
      const password = page.locator('input[type=password]');
      assert.equal(await page.title(), 'ExpenseFlow');
      assert.equal(await page.locator('html').getAttribute('lang'), 'de');
      await email.fill('test@');
      assert.equal(await email.evaluate(el => el.checkValidity()), false);
      await email.clear();
      assert.equal(await password.isVisible(), true);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(width <= viewport.width + 1, 'login has horizontal overflow');
      const deep = await page.goto(base + '/abrechnungen/neu', { waitUntil: 'domcontentloaded' });
      assert.equal(deep?.status(), 200);
      await password.waitFor();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await password.waitFor();
      await page.goBack({ waitUntil: 'domcontentloaded' });
      await password.waitFor();
      await page.goForward({ waitUntil: 'domcontentloaded' });
      await password.waitFor();
      assert.deepEqual(errors, []);
      console.log(engine.name(), viewport.width, viewport.height, 'German login, invalid form field, direct link, reload, history and viewport OK');
      await page.close();
    }
  } finally { await browser.close(); }
}
const liveHealth = await fetch(base + '/api/health');
assert.equal(liveHealth.status, 200);
assert.equal((await liveHealth.json()).status, 'ok');
const schema = await (await fetch(base + '/api/openapi.json')).json();
assert.ok(schema.paths['/api/cost-centers'].post);
assert.ok(schema.paths['/api/claims/{claim_id}/transitions'].post.parameters.some(x => x.name === 'revision'));
console.log('Public health and release-specific OpenAPI operations OK');
