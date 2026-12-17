// Charakterisierungstests der Oberfläche (Reengineering B-002 #41 / B-010 #49), KI-unterstützt: Claude.
// Sie halten das Verhalten der Baseline fest und laufen gegen Baseline und reengineerte Oberfläche gleich grün.
// Die API wird im Browser nachgebildet (keine Datenbank nötig).
import { expect, test, type Page } from '@playwright/test';

const me = 'caccf361-751b-4e56-9b26-542151ddb331';
const other = 'b3b9a7e4-2f4c-4a51-9d6e-0c1e2f3a4b5c';
const claimId = '11c25435-fece-4401-b729-54dbf0baa065';
const center = { code: 'TEST', name: 'Testkostenstelle', active: true };
const account = (role: string) => ({
  id: me, name: 'Synthetisches Testkonto', email: 'person@example.test', personnel_no: 'TEST1', role,
  cost_center: center.code, active: true, manager_id: null, executive: false, must_change: false,
});
const baseClaim = {
  id: claimId, employee_id: me, employee_name: 'Synthetisches Testkonto',
  start_at: '2026-03-16T08:00:00+01:00', end_at: '2026-03-16T12:00:00+01:00',
  cost_center: center.code, destination: 'Synthetisches Reiseziel', purpose: 'Reiseanlass im Test',
  status: 'draft', overnight: false, meals: {}, receipts: [], allowances: [], history: [], revision: 1,
};
const summary = (index: number) => ({
  id: '00000000-0000-4000-8000-' + String(index).padStart(12, '0'), employee_id: me, employee_name: 'Test',
  destination: 'Ziel ' + index, start_at: '2026-03-16T08:00:00+01:00', end_at: '2026-03-16T12:00:00+01:00',
  status: 'draft', cost_center: center.code,
});

async function mock(page: Page, role: string, claim: object, requests: string[] = []) {
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    requests.push(route.request().method() + ' ' + url.pathname + url.search);
    if (url.pathname === '/api/session') return route.fulfill({ json: account(role) });
    if (url.pathname === '/api/cost-centers') return route.fulfill({ json: [center] });
    if (url.pathname === '/api/claims') {
      const offset = Number(url.searchParams.get('offset'));
      return route.fulfill({ json: offset === 0 ? Array.from({ length: 25 }, (_, i) => summary(i)) : [summary(99)] });
    }
    if (url.pathname === '/api/claims/' + claimId) return route.fulfill({ json: claim });
    return route.fulfill({ status: 404, json: { detail: 'Eintrag nicht gefunden.' } });
  });
}

test('Unbekannte Adresse und fremder Bereich zeigen einen Hinweis statt Inhalt', async ({ page }) => {
  await mock(page, 'employee', baseClaim);
  await page.goto('/gibt-es-nicht');
  await expect(page.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeVisible();
  await page.goto('/organisation');
  await expect(page.getByRole('heading', { name: 'Kein Zugriff' })).toBeVisible();
  await expect(page.getByText('Wähle einen Bereich aus der Hauptnavigation.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Organisation' })).toHaveCount(0);
});

test('Blättern und Filter fragen die richtige Seite ab', async ({ page }) => {
  const requests: string[] = [];
  await mock(page, 'employee', baseClaim, requests);
  await page.goto('/');
  await expect(page.getByText('Seite 1')).toBeVisible();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByText('Seite 2')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ziel 99' })).toBeVisible();
  expect(requests.some((r) => r.includes('offset=25'))).toBe(true);
  await page.getByLabel('Reiseziel').fill('  Berlin ');
  await page.getByRole('button', { name: 'Filtern' }).click();
  await expect(page.getByText('Seite 1')).toBeVisible();
  expect(requests.some((r) => r.includes('search=Berlin') && r.includes('offset=0'))).toBe(true);
  requests.length = 0;
  await page.getByRole('button', { name: 'Filter zurücksetzen' }).click();
  await expect.poll(() => requests.filter((r) => r.startsWith('GET /api/claims?')).length).toBeGreaterThan(0);
  expect(requests.filter((r) => r.startsWith('GET /api/claims?')).every((r) => !r.includes('search='))).toBe(true);
});

test('Einreichen ist gesperrt, solange die Reise nicht beendet ist oder ein Satz fehlt', async ({ page }) => {
  await mock(page, 'employee', {
    ...baseClaim, end_at: '2099-01-01T12:00:00+01:00', start_at: '2098-12-31T08:00:00+01:00',
    allowances: [{ day: '2099-01-01', tier: 'partial', cents: null, missing_rate: true }],
  });
  await page.goto('/abrechnungen/' + claimId);
  await expect(page.getByRole('button', { name: 'Abrechnung einreichen' })).toBeDisabled();
  await expect(page.getByRole('status').filter({ hasText: 'Einreichung möglich ab' })).toContainText('fehlt ein gültiger Pauschalensatz');
  await expect(page.getByText('Noch nicht vollständig')).toBeVisible();
  await expect(page.getByText('Gültiger Satz fehlt')).toBeVisible();
});

test('Vorgesetzte genehmigen sofort, Zurückweisen braucht eine Begründung', async ({ page }) => {
  const requests: string[] = [];
  await mock(page, 'supervisor', { ...baseClaim, employee_id: other, status: 'submitted' }, requests);
  await page.goto('/postfach/' + claimId);
  const reject = page.getByRole('button', { name: 'Zurückweisen' });
  await expect(page.getByRole('button', { name: 'Genehmigen', exact: true })).toBeEnabled();
  await expect(reject).toBeDisabled();
  await page.getByLabel('Begründung für Zurückweisung').fill('   ');
  await expect(reject).toBeDisabled();
  await page.getByLabel('Begründung für Zurückweisung').fill('Beleg fehlt');
  await expect(reject).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Reisedaten bearbeiten' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Abrechnung einreichen' })).toHaveCount(0);
});

test('Buchhaltung gibt genehmigte fremde Abrechnungen frei, eigene nicht', async ({ page }) => {
  await mock(page, 'accounting', { ...baseClaim, employee_id: other, status: 'approved' });
  await page.goto('/postfach/' + claimId);
  await expect(page.getByRole('button', { name: 'Zur Auszahlung freigeben' })).toBeVisible();
  await page.unrouteAll();
  await mock(page, 'accounting', { ...baseClaim, status: 'approved' });
  await page.goto('/abrechnungen/' + claimId);
  await expect(page.getByRole('heading', { name: baseClaim.destination })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zur Auszahlung freigeben' })).toHaveCount(0);
});

test('Neue Dienstreise: Mahlzeiten je Reisetag und Abbrechen ohne Änderung', async ({ page }) => {
  await mock(page, 'employee', baseClaim);
  await page.goto('/abrechnungen/neu');
  await expect(page.getByRole('heading', { name: 'Dienstreise anlegen' })).toBeVisible();
  await page.getByLabel('Beginn (deutsche Zeit)').fill('2026-03-16T08:00');
  await page.getByLabel('Ende (deutsche Zeit)').fill('2026-03-18T12:00');
  await page.getByText('Gestellte Mahlzeiten erfassen').click();
  await expect(page.getByRole('checkbox', { name: /^Frühstück am/ })).toHaveCount(3);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(page.getByRole('heading', { name: 'Meine Abrechnungen' })).toBeVisible();
});
