import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const base = 'http://localhost:5173';

async function withinViewport(locator) {
  await locator.waitFor();
  assert.ok(await locator.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.top < window.innerHeight && bounds.bottom > 0;
  }), 'Fehlermeldung im sichtbaren Bereich');
}

try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 820, height: 1180 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    await page.goto(base + '/organisation');
    await page.getByLabel('E-Mail-Adresse').fill('bench-admin@example.test');
    await page.getByLabel('Passwort', { exact: true }).fill(process.env.EXPENSEFLOW_E2E_PASSWORD);
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();

    await page.getByRole('button', { name: 'Konto anlegen' }).click();
    const account = page.locator('#admin-account-form');
    await account.locator('[name=name]').fill('Synthetische Validierungsprobe');
    await account.locator('[name=email]').fill('bench-299@example.test');
    await account.locator('[name=personnel_no]').fill('FINAL-QA');
    await account.locator('[name=cost_center]').selectOption('TEST');
    await account.locator('[name=manager_id]').selectOption({ label: 'Testvorgesetzte Person' });
    await account.locator('[name=password]').fill(process.env.EXPENSEFLOW_E2E_PASSWORD);
    await account.getByRole('button', { name: 'Konto speichern' }).click();
    await withinViewport(account.locator('#admin-account-form-email-error'));
    assert.equal(await account.locator('[name=email]').getAttribute('aria-invalid'), 'true');
    await account.locator('[name=email]').fill('unbenutzt@example.test');
    assert.equal(await account.locator('#admin-account-form-email-error').count(), 0);
    page.once('dialog', dialog => dialog.accept());
    await account.getByRole('button', { name: 'Abbrechen' }).click();

    await page.getByRole('button', { name: 'Kostenstelle anlegen' }).click();
    const center = page.locator('#admin-center-form');
    await center.locator('[name=code]').fill('TEST');
    await center.locator('[name=name]').fill('Synthetische Validierungsprobe');
    await center.getByRole('button', { name: 'Kostenstelle speichern' }).click();
    await withinViewport(center.locator('#admin-center-form-code-error'));

    const retention = page.locator('#admin-retention-form');
    await page.route('**/api/retention', async route => {
      if (route.request().method() !== 'PUT') return route.continue();
      await route.fulfill({ status: 503, json: { detail: 'Datendienst vorübergehend nicht verfügbar.' } });
    });
    await retention.locator('[name=years]').fill('2');
    await retention.getByRole('button', { name: /speichern/i }).click();
    await withinViewport(retention.getByRole('alert').filter({ hasText: 'vorübergehend nicht verfügbar' }));
    console.log(`Organisationsfehler im sichtbaren Bereich bei ${viewport.width} × ${viewport.height}`);
    await page.close();
  }
} finally {
  await browser.close();
}
