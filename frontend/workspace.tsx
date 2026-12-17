// Arbeitsbereich nach der Anmeldung (aus main.tsx ausgelagert und zerlegt, B-002 #41).
// Workspace hält nur noch den Zustand der Seite (Route, geöffneter Vorgang, Meldungen) und setzt zusammen:
// Hooks aus workspaceHooks.ts (Laden, Verlauf), Seitenleiste, Kopfzeile und PageContent (pages.tsx).
import { useEffect, useRef, useState } from 'react';
import { InitialPasswordPage } from './account';
import type { Account, Claim } from './api';
import { PageHeader, Sidebar } from './layout';
import { PageContent, type PageView } from './pages';
import {
  isShownClaim, logout, useCenters, useClaimLoader, useClaimRows, useFailureHandler, useListState, useWorkspaceRoute,
} from './workspaceHooks';

export function Workspace({ account, onSession, onEnd }: {
  account: Account; onSession: (account: Account) => void; onEnd: (message: string) => void;
}) {
  const [detail, setDetail] = useState<Claim | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const { route, page, claimId, creating, isList, inbox, navigation, allowedPage, navigate, followLink } =
    useWorkspaceRoute({ role: account.role, setDetail, setError, setNotice });
  const mustChange = Boolean(account.must_change);

  const handleFailure = useFailureHandler(setError);
  const { centers, reloadCenters } = useCenters(mustChange, handleFailure);
  const listState = useListState(inbox ? 'inbox' : 'mine');
  const { rows, listBusy } = useClaimRows({
    enabled: !mustChange && isList && !creating && !claimId, inbox,
    offset: listState.offset, activeFilters: listState.activeFilters, handleFailure,
  });
  useClaimLoader(claimId, !mustChange && allowedPage, detail, setDetail, handleFailure);

  useEffect(() => {
    if (!creating && !mustChange) heading.current?.focus();
  }, [mustChange, creating, claimId, page]);

  const signOut = () => void logout(onEnd, handleFailure);

  if (mustChange) {
    return <InitialPasswordPage account={account} onSession={onSession} onLogout={signOut} error={error} />;
  }

  const view: PageView = {
    route, page, allowedPage, isList, account, onSession, centers, reloadCenters, detail, error,
    showDetail: (updated) => { if (isShownClaim(updated)) setDetail(updated); },
    clearError: () => setError(''),
    list: { ...listState, rows, listBusy },
    navigate, followLink,
  };

  return <div className="layout">
    <Sidebar account={account} navigation={navigation} page={page} followLink={followLink} onLogout={signOut} />
    <main className="content">
      <PageHeader route={route} page={page} allowedPage={allowedPage} detail={detail} heading={heading}
        navigate={navigate} followLink={followLink} />
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}
      <PageContent view={view} />
    </main>
  </div>;
}
