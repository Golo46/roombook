// Regeln des Arbeitsbereichs ohne React (B-002 #41, B-010 #49): Navigation je Rolle, Seitentitel, Routenangaben.
import type { Account, Claim } from './api.ts';
import type { Page, Route } from './navigation.ts';

export const titles: Record<Page, string> = {
  mine: 'Meine Abrechnungen',
  inbox: 'Postfach',
  organization: 'Organisation',
  rates: 'Verpflegungspauschalen',
  reports: 'Auswertung und Export',
  profile: 'Mein Konto',
};

/** Aus der Route abgeleitete Angaben für den Arbeitsbereich. */
export function routeInfo(route: Route | null) {
  const page = route?.page ?? 'mine';
  return {
    page, claimId: route?.id, creating: route?.creating === true,
    isList: route !== null && (page === 'mine' || page === 'inbox'), inbox: page === 'inbox',
  };
}

/** Hauptnavigation je Rolle. */
export function navigationFor(role: Account['role']): Page[] {
  const navigation: Page[] = ['mine', 'inbox'];
  if (role === 'accounting') navigation.push('rates', 'reports');
  if (role === 'admin') navigation.push('organization');
  navigation.push('profile');
  return navigation;
}

/** Seitenüberschrift: Fehlerseiten, Vorgang, Neuanlage oder Bereich. */
export function pageTitle(route: Route | null, allowed: boolean, detail: Claim | null) {
  if (route === null) return 'Seite nicht gefunden';
  if (!allowed) return 'Kein Zugriff';
  if (detail?.destination != null) return detail.destination;
  if (route.creating) return 'Dienstreise anlegen';
  return route.id ? 'Abrechnung' : titles[route.page];
}
