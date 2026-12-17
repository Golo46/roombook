const paths = {
  mine: '/abrechnungen',
  inbox: '/postfach',
  organization: '/organisation',
  rates: '/pauschalen',
  reports: '/auswertung',
  profile: '/konto',
};

export type Page = keyof typeof paths;
export type Route = { page: Page; id?: string; creating?: boolean };
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function routePath(route: Route) {
  const path = paths[route.page];
  if (route.creating) return path + '/neu';
  return route.id ? path + '/' + route.id : path;
}

// Unterseite eines Bereichs: „neu“ (nur Meine Abrechnungen) oder eine Abrechnungs-ID (Listenbereiche).
function childRoute(page: Page, child: string): Route | null {
  if (page === 'mine' && child === 'neu') return { page, creating: true };
  if ((page === 'mine' || page === 'inbox') && uuid.test(child)) return { page, id: child };
  return null;
}

export function readRoute(path: string): Route | null {
  const [pagePath, child, ...rest] = path.replace(/^\/|\/$/g, '').split('/');
  if (!pagePath) return rest.length || child !== undefined ? null : { page: 'mine' };
  const page = (Object.keys(paths) as Page[]).find((key) => paths[key] === '/' + pagePath);
  if (!page || rest.length) return null;
  return child === undefined ? { page } : childRoute(page, child);
}
