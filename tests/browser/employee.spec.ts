import { expect, test } from '@playwright/test';

const email = process.env.EXPENSEFLOW_E2E_EMAIL;
const password = process.env.EXPENSEFLOW_E2E_PASSWORD;

function largePdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>',
  ];
  const content = ('% Synthetischer PDF-Testbeleg ohne Echtdaten\n').repeat(32_000);
  objects.push('<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream');
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return offset;
  });
  const crossReference = pdf.length;
  pdf += 'xref\n0 5\n0000000000 65535 f \n';
  for (const offset of offsets) pdf += String(offset).padStart(10, '0') + ' 00000 n \n';
  pdf += 'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + crossReference + '\n%%EOF\n';
  return Buffer.from(pdf, 'ascii');
}

test('Login, Reiseerfassung und Belegdateien bis 5 MB', async ({ page }, testInfo) => {
  test.skip(!email || !password, 'Benötigt ein synthetisches Konto mit geändertem Initialpasswort auf dem lokalen Testserver.');
  await page.goto('/');
  await page.getByLabel('E-Mail-Adresse').fill(email!);
  await page.getByLabel('Passwort', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page.getByRole('heading', { name: 'Meine Abrechnungen' })).toBeVisible();
  await page.getByRole('button', { name: 'Neue Dienstreise' }).click();
  const dayOffset = (testInfo.project.name === 'Tablet' ? 1000 : 0) + Math.floor(Math.random() * 1000);
  const start = new Date(Date.UTC(2030, 0, 1) + dayOffset * 86_400_000)
    .toISOString().slice(0, 10);
  await page.getByLabel('Reiseziel').fill('Synthetisches Testziel');
  await page.getByLabel('Beginn (deutsche Zeit)').fill(start + 'T08:00');
  await page.getByLabel('Ende (deutsche Zeit)').fill(start + 'T10:00');
  await page.getByLabel('Anlass').fill('Lokal erzeugter Testfall');
  await page.getByRole('button', { name: 'Reise anlegen' }).click();
  await expect(page.getByRole('heading', { name: 'Synthetisches Testziel' })).toBeVisible();
  await expect(page.getByText('Dienstreise erfolgreich angelegt.', { exact: true })).toBeVisible();
  await expect(page.getByText('Entwurf', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Beleg hinzufügen' }).click();
  await page.getByLabel('Bruttobetrag in Euro').fill('12,34');
  await page.getByLabel('Belegdatei', { exact: false }).setInputFiles({
    name: 'unecht.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('kein PDF'),
  });
  await page.getByRole('button', { name: 'Beleg speichern' }).click();
  await expect(page.getByRole('alert')).toContainText('Dateiinhalt');
  const validReceipt = largePdf();
  expect(validReceipt.length).toBeGreaterThan(1024 * 1024);
  await page.getByLabel('Belegdatei', { exact: false }).setInputFiles({
    name: 'synthetischer-beleg.pdf',
    mimeType: 'application/pdf',
    buffer: validReceipt,
  });
  await page.getByRole('button', { name: 'Beleg speichern' }).click();
  const receiptLink = page.getByRole('link', { name: 'synthetischer-beleg.pdf' });
  await expect(receiptLink).toBeVisible();
  const download = await page.request.get((await receiptLink.getAttribute('href'))!);
  expect(download.ok()).toBeTruthy();
  expect(await download.body()).toEqual(validReceipt);
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
});

test('Administration legt Kostenstelle und Konto mit Initialpasswort an', async ({ page, browser }, testInfo) => {
  test.skip(!email || !password, 'Benötigt die synthetischen Konten des lokalen Integrationsdienstes.');
  const suffix = testInfo.project.name === 'Tablet' ? 'T' : 'D';
  const code = 'QA' + suffix;
  const name = 'Test für Benutzeranlage ' + suffix;
  const newEmail = 'new-' + suffix.toLowerCase() + '@example.test';
  const initialPassword = 'Synthetisches Initialpasswort 7';
  await page.goto('/organisation');
  await page.getByLabel('E-Mail-Adresse').fill('bench-admin@example.test');
  await page.getByLabel('Passwort', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await page.getByRole('button', { name: 'Kostenstelle anlegen' }).click();
  await page.getByLabel('Nummer', { exact: true }).fill(code);
  await page.getByLabel('Bezeichnung', { exact: true }).fill('Synthetische Kostenstelle ' + suffix);
  const centerSaved = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/cost-centers' && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Kostenstelle speichern' }).click();
  const centerResponse = await centerSaved;
  expect(centerResponse.status(), await centerResponse.text()).toBe(201);
  await expect(page.getByRole('button', { name: code, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Konto anlegen' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('E-Mail-Adresse').fill(newEmail);
  await page.getByLabel('Personalnummer').fill(code);
  await page.locator('select[name="cost_center"]').selectOption(code);
  await page.locator('select[name="manager_id"]').selectOption({ label: 'Testvorgesetzte Person' });
  await page.getByLabel('Initialpasswort').fill(initialPassword);
  const accountSaved = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/accounts' && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Konto speichern' }).click();
  const accountResponse = await accountSaved;
  expect(accountResponse.status(), await accountResponse.text()).toBe(201);
  await expect(page.getByRole('button', { name, exact: true })).toBeVisible();

  const isolated = await browser.newContext();
  try {
    const employee = await isolated.newPage();
    await employee.goto(new URL('/', page.url()).href);
    await employee.getByLabel('E-Mail-Adresse').fill(newEmail);
    await employee.getByLabel('Passwort', { exact: true }).fill(initialPassword);
    await employee.getByRole('button', { name: 'Anmelden' }).click();
    await expect(employee.getByRole('heading', { name: 'Initialpasswort ändern' })).toBeVisible();
  } finally {
    await isolated.close();
  }
});

test('Genehmigung, Freigabe und Auswertungs-CSV im Browser mit echtem Backend', async ({ page, browser }, testInfo) => {
  test.skip(!email || !password, 'Benötigt den synthetischen Integrationsdienst.');
  if (testInfo.project.name === 'Tablet') await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/postfach');
  await page.getByLabel('E-Mail-Adresse').fill('bench-manager@example.test');
  await page.getByLabel('Passwort', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await page.locator('.table-wrap tbody a').first().click();
  const approval = page.getByRole('button', { name: 'Genehmigen', exact: true });
  const claimPath = new URL(page.url()).pathname;
  await approval.click();
  await expect(page.getByText('Genehmigt', { exact: true }).first()).toBeVisible();

  const secondSession = await browser.newContext();
  try {
    const accounts = await secondSession.newPage();
    if (testInfo.project.name === 'Tablet') await accounts.setViewportSize({ width: 1024, height: 768 });
    await accounts.goto(new URL(claimPath, page.url()).href);
    await accounts.getByLabel('E-Mail-Adresse').fill('bench-accounting@example.test');
    await accounts.getByLabel('Passwort', { exact: true }).fill(password!);
    await accounts.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await accounts.getByRole('button', { name: 'Zur Auszahlung freigeben' }).click();
    await expect(accounts.getByText('Freigegeben', { exact: true }).first()).toBeVisible();
    await accounts.getByRole('link', { name: 'Auswertung und Export', exact: true }).click();
    await accounts.getByRole('button', { name: 'Auswerten', exact: true }).click();
    const link = accounts.getByRole('link', { name: 'Auswertung als CSV herunterladen' });
    await expect(link).toBeVisible();
    const download = await accounts.request.get(new URL((await link.getAttribute('href'))!, accounts.url()).href);
    expect(download.status()).toBe(200);
    expect(download.headers()['content-type']).toContain('text/csv');
  } finally {
    await secondSession.close();
  }
});
