import { expect, test, type Page } from '@playwright/test';

const employeeId = 'caccf361-751b-4e56-9b26-542151ddb331';
const claimId = '11c25435-fece-4401-b729-54dbf0baa065';
const center = { code: 'TEST', name: 'Testkostenstelle', active: true };
const account = {
  id: employeeId, name: 'Synthetisches Testkonto', email: 'person@example.test',
  personnel_no: 'TEST1', role: 'employee', cost_center: center.code,
  active: true, manager_id: null, executive: false, must_change: false,
};
const claim = {
  id: claimId, employee_id: employeeId, employee_name: account.name,
  start_at: '2026-03-16T08:00:00+01:00', end_at: '2026-03-16T12:00:00+01:00',
  cost_center: center.code, destination: 'Synthetisches Reiseziel', purpose: 'Reiseanlass im Test',
  status: 'rejected', overnight: false, meals: {}, receipts: [], allowances: [], history: [], revision: 3,
};

async function workspace(page: Page, role = 'employee') {
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/session') return route.fulfill({ json: { ...account, role } });
    if (path === '/api/cost-centers') return route.fulfill({ json: [center] });
    if (path === '/api/claims') return route.fulfill({ json: [claim] });
    if (path === '/api/claims/' + claimId) return route.fulfill({ json: claim });
    if (path === '/api/accounts') return route.fulfill({ json: [{ ...account, role, executive: true }] });
    if (path === '/api/retention') return route.fulfill({ json: { retention_years: 8 } });
    if (path === '/api/reports/exports' || path === '/api/allowance-rates') return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: { detail: 'Eintrag nicht gefunden.' } });
  });
}

test('Direktlink und Navigation erhalten den Vorgang, offene Bearbeitung blockiert das Einreichen', async ({ page }) => {
  await workspace(page);
  await page.goto('/');
  await page.getByRole('link', { name: claim.destination }).click();
  await expect(page).toHaveURL(new RegExp('/abrechnungen/' + claimId + '$'));
  await page.reload();
  await expect(page.getByRole('heading', { name: claim.destination })).toBeVisible();
  const submit = page.getByRole('button', { name: 'Abrechnung einreichen' });
  await expect(submit).toBeEnabled();
  await page.getByRole('button', { name: 'Reisedaten bearbeiten' }).click();
  await page.getByLabel('Anlass').fill('Neuer, noch ungespeicherter Anlass');
  await expect(submit).toBeDisabled();
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('link', { name: 'Mein Konto' }).click();
  await expect(page.getByLabel('Anlass')).toHaveValue('Neuer, noch ungespeicherter Anlass');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(submit).toBeEnabled();
  await page.getByRole('link', { name: 'Zurück zur Übersicht', exact: false }).click();
  await page.goBack();
  await expect(page.getByRole('heading', { name: claim.destination })).toBeVisible();
});

test('Serverseitige Feldfehler erscheinen an der betroffenen Eingabe', async ({ page }) => {
  await workspace(page);
  await page.route('**/api/claims/' + claimId + '?revision=3', (route) => route.fulfill({
    status: 422, json: { detail: 'Bitte prüfe deine Eingaben.', fields: [
      { field: 'purpose', message: 'Der Reiseanlass ist ungültig.' },
    ] },
  }));
  await page.goto('/abrechnungen/' + claimId);
  await page.getByRole('button', { name: 'Reisedaten bearbeiten' }).click();
  await page.getByRole('button', { name: 'Änderungen speichern' }).click();
  const reason = page.getByLabel('Anlass');
  await expect(reason).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toContainText('Der Reiseanlass ist ungültig.');
  await reason.fill('Korrigierter Anlass');
  await expect(reason).not.toHaveAttribute('aria-invalid', 'true');
});

test('Auswertung und CSV verschwinden bei Filteränderungen und ungültigem Zeitraum', async ({ page }) => {
  await workspace(page, 'accounting');
  await page.route('**/api/reports/costs?**', (route) => route.fulfill({
    json: [{ cost_center: center.code, category: 'transport', total_cents: 480 }],
  }));
  await page.goto('/auswertung');
  await page.getByLabel('Freigabe ab').fill('2026-01-01');
  await page.getByLabel('Freigabe bis').fill('2026-02-01');
  await page.getByRole('button', { name: 'Auswerten' }).click();
  const download = page.getByRole('link', { name: 'Auswertung als CSV herunterladen' });
  await expect(download).toHaveAttribute('href', /since=2026-01-01&until=2026-02-01&export=true$/);
  await page.getByLabel('Freigabe bis').fill('2025-01-01');
  await expect(download).toHaveCount(0);
  await page.getByRole('button', { name: 'Auswerten' }).click();
  await expect(page.getByRole('alert')).toContainText('Enddatum');
  await expect(download).toHaveCount(0);
});

test('Organisationsformulare erhalten den Fokus und passen auf schmale Anzeigen', async ({ page }) => {
  await workspace(page, 'admin');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/organisation');
  const create = page.getByRole('button', { name: 'Konto anlegen' });
  await create.click();
  await expect(page.getByLabel('Name', { exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(create).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

const viewports = [
  [320, 568], [360, 800], [375, 812], [390, 844], [430, 932], [844, 390],
  [768, 1024], [820, 1180], [1024, 768], [1280, 720], [1366, 768], [1440, 900],
] as const;
const commonPages = [
  ['/abrechnungen', 'Meine Abrechnungen'], ['/postfach', 'Postfach'], ['/konto', 'Mein Konto'],
  ['/abrechnungen/neu', 'Dienstreise anlegen'], ['/abrechnungen/' + claimId, claim.destination],
];

test('Fünf beobachtete Fehlversuche zeigen einen Hinweis ohne konkreten Kontostatus', async ({ page }) => {
  await page.route('**/api/session', (route) => route.fulfill({
    status: 401, json: { detail: 'Anmeldung fehlgeschlagen.' },
  }));
  await page.goto('/');
  await page.getByLabel('E-Mail-Adresse').fill('nicht-registriert@example.test');
  await page.getByLabel('Passwort', { exact: true }).fill('Synthetische Falscheingabe');
  const notice = page.getByText('Fünf Anmeldeversuche sind in diesem Formular fehlgeschlagen.');
  const login = page.getByRole('button', { name: 'Anmelden', exact: true });
  for (let attempt = 1; attempt <= 5; attempt++) {
    const failed = page.waitForResponse((response) =>
      new URL(response.url()).pathname === '/api/session' && response.request().method() === 'POST');
    await login.click();
    expect((await failed).status()).toBe(401);
    await expect(login).toBeEnabled();
    if (attempt < 5) await expect(notice).toHaveCount(0);
  }
  await expect(notice).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Falls eine Sperre ausgelöst wurde');
  await page.getByLabel('E-Mail-Adresse').fill('andere-adresse@example.test');
  await expect(notice).toHaveCount(0);
});
const rolePages = {
  employee: [],
  supervisor: [],
  accounting: [['/auswertung', 'Auswertung und Export'], ['/pauschalen', 'Verpflegungspauschalen']],
  admin: [['/organisation', 'Organisation']],
};

for (const [role, pages] of Object.entries(rolePages)) {
  test('Kein seitenweiter Überlauf für ' + role, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'Tablet', 'Die Viewport-Matrix enthält bereits Tabletgrößen.');
    test.setTimeout(120_000);
    await workspace(page, role);
    for (const [path, title] of [...commonPages, ...pages]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
      for (const [width, height] of viewports) {
        await page.setViewportSize({ width, height });
        const sizes = await page.evaluate(() => ({
          actual: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth,
        }));
        expect(sizes.actual, path + ' bei ' + width + ' × ' + height).toBeLessThanOrEqual(sizes.viewport);
      }
    }
  });
}
