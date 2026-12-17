// Seitenleiste und Kopfzeile des Arbeitsbereichs (aus Workspace ausgelagert, B-002 #41). Reine Darstellung.
import type { MouseEvent, RefObject } from 'react';
import { Brand } from './account';
import { roleText, type Account, type Claim } from './api';
import { routePath, type Page, type Route } from './navigation';
import { pageTitle, titles } from './workspaceRules';

export function Sidebar({ account, navigation, page, followLink, onLogout }: {
  account: Account; navigation: Page[]; page: Page; onLogout: () => void;
  followLink: (event: MouseEvent<HTMLAnchorElement>, destination: Route) => void;
}) {
  return <aside className="sidebar">
    <Brand />
    <nav aria-label="Hauptnavigation">{navigation.map((item) => <a key={item} aria-current={page === item ? 'page' : undefined}
      href={routePath({ page: item })} onClick={(event) => followLink(event, { page: item })}>{titles[item]}</a>)}</nav>
    <div className="account-footer"><div><strong>{account.name}</strong><span>{roleText[account.role]}</span></div>
      <button className="text-button" onClick={onLogout}>Abmelden</button></div>
  </aside>;
}

export function PageHeader({ route, page, allowedPage, detail, heading, navigate, followLink }: {
  route: Route | null; page: Page; allowedPage: boolean; detail: Claim | null;
  heading: RefObject<HTMLHeadingElement | null>;
  navigate: (destination: Route) => void;
  followLink: (event: MouseEvent<HTMLAnchorElement>, destination: Route) => void;
}) {
  const sub = Boolean(route?.creating || route?.id);
  return <header className="page-header">
    <div>
      {sub && <a className="text-button back" href={routePath({ page })}
        onClick={(event) => followLink(event, { page })}>← Zurück zur Übersicht</a>}
      <h1 ref={heading} tabIndex={-1}>{pageTitle(route, allowedPage, detail)}</h1>
    </div>
    {route && page === 'mine' && !sub && <button className="primary"
      onClick={() => navigate({ page, creating: true })}>Neue Dienstreise</button>}
  </header>;
}
