// Inhalt der Hauptfläche je nach Route (aus dem großen Bedingungsausdruck in Workspace ausgelagert, B-002 #41).
// Reihenfolge der Prüfungen wie in der Baseline: unbekannte/unerlaubte Seite → Kostenstellen laden →
// Neuanlage → Abrechnung → Liste → Verwaltungsseiten → Mein Konto.
import { ProfilePage } from './account';
import type { Account } from './api';
import { ClaimContent, type ClaimView } from './claimPages';
import { AllowanceRates, Organization, Reports } from './organization';

export type PageView = ClaimView & {
  allowedPage: boolean; isList: boolean; onSession: (account: Account) => void; reloadCenters: () => Promise<void>;
};

function needsCenters(view: PageView) {
  return Boolean(view.route?.creating || view.route?.id || view.page === 'organization');
}

function AreaContent({ view }: { view: PageView }) {
  if (view.page === 'organization') return <Organization centers={view.centers ?? []} refresh={view.reloadCenters} />;
  if (view.page === 'rates') return <AllowanceRates />;
  if (view.page === 'reports') return <Reports />;
  return <ProfilePage account={view.account} onSession={view.onSession} />;
}

export function PageContent({ view }: { view: PageView }) {
  if (view.route === null || !view.allowedPage) return <p>Wähle einen Bereich aus der Hauptnavigation.</p>;
  if (!view.centers && needsCenters(view)) return view.error ? null : <p role="status">Lade Kostenstellen …</p>;
  if (view.route.creating || view.route.id || view.isList) return <ClaimContent view={view} />;
  return <AreaContent view={view} />;
}
