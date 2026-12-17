// Hooks des Arbeitsbereichs (aus Workspace in main.tsx ausgelagert, B-002 #41).
// Jeder Hook erledigt genau eine Aufgabe: Kostenstellen laden, Liste laden, Vorgang laden, Browser-Verlauf.
// Logik unverändert übernommen; Workspace setzt die Teile nur noch zusammen.
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { api, ApiError, showError, type Account, type Center, type Claim, type Summary } from './api';
import { emptyFilters, pageSize, type Filters } from './claimRules';
import { confirmDiscard, hasUnsavedChanges } from './forms';
import { readRoute, routePath, type Route } from './navigation';
import { navigationFor, routeInfo } from './workspaceRules';

export type ListPage = 'mine' | 'inbox';

/** Fehler anzeigen, außer bei abgelaufener Sitzung (die beendet der API-Client selbst). */
export function useFailureHandler(setError: (message: string) => void) {
  return useCallback((failure: unknown) => {
    // The API client invalidates the session only for the generation that made the request.
    if (!(failure instanceof ApiError && failure.status === 401)) setError(showError(failure));
  }, [setError]);
}

export function useCenters(mustChange: boolean | undefined, handleFailure: (failure: unknown) => void) {
  const [centers, setCenters] = useState<Center[] | null>(null);
  const reloadCenters = useCallback(async () => {
    setCenters(await api<Center[]>('/cost-centers'));
  }, []);
  useEffect(() => {
    if (!mustChange) void reloadCenters().catch(handleFailure);
  }, [mustChange, reloadCenters, handleFailure]);
  return { centers, reloadCenters };
}

/** Filter und Seitenposition je Liste (Meine Abrechnungen / Postfach) bleiben beim Öffnen eines Vorgangs erhalten. */
export function useListState(listPage: ListPage) {
  const [positions, setPositions] = useState({ mine: 0, inbox: 0 });
  const [filters, setFilters] = useState({ mine: emptyFilters, inbox: emptyFilters });
  const offset = positions[listPage];
  const activeFilters = filters[listPage];
  return {
    listPage, offset, activeFilters,
    filtered: Object.values(activeFilters).some(Boolean),
    setOffset: (value: number) => setPositions({ ...positions, [listPage]: value }),
    applyFilters: (value: Filters) => {
      setFilters({ ...filters, [listPage]: value });
      setPositions({ ...positions, [listPage]: 0 });
    },
  };
}

type ListQuery = {
  enabled: boolean; inbox: boolean; offset: number; activeFilters: Filters; handleFailure: (failure: unknown) => void;
};

export function useClaimRows({ enabled, inbox, offset, activeFilters, handleFailure }: ListQuery) {
  const [rows, setRows] = useState<Summary[]>([]);
  const [listBusy, setListBusy] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setListBusy(true);
    setRows([]);
    const query = new URLSearchParams({ inbox: String(inbox), limit: String(pageSize), offset: String(offset) });
    for (const [name, value] of Object.entries(activeFilters)) if (value) query.set(name, value);
    void api<Summary[]>('/claims?' + query).then((records) => { if (alive) setRows(records); })
      .catch((failure) => { if (alive) handleFailure(failure); })
      .finally(() => { if (alive) setListBusy(false); });
    return () => { alive = false; };
  }, [activeFilters, enabled, handleFailure, inbox, offset]);
  return { rows, listBusy };
}

export function useClaimLoader(claimId: string | undefined, enabled: boolean, detail: Claim | null,
  setDetail: (claim: Claim) => void, handleFailure: (failure: unknown) => void) {
  useEffect(() => {
    if (!claimId || detail?.id === claimId || !enabled) return;
    let active = true;
    void api<Claim>('/claims/' + claimId)
      .then((claim) => { if (active) setDetail(claim); })
      .catch((failure) => { if (active) handleFailure(failure); });
    return () => { active = false; };
  }, [claimId, detail?.id, enabled, handleFailure, setDetail]);
}

type NavigationTarget = {
  role: Account['role']; setDetail: (claim: Claim | null) => void;
  setError: (message: string) => void; setNotice: (message: string) => void;
};

/** Gilt die Abrechnung für die gerade angezeigte Adresse? (Antwort könnte nach einem Seitenwechsel eintreffen.) */
export function isShownClaim(claim: Claim) {
  return readRoute(window.location.pathname)?.id === claim.id;
}

/**
 * Aktuelle Seite (aus der Adresse) und Navigation: Vor/Zurück im Browser, Warnung bei ungespeicherten Änderungen,
 * Direktlinks. Liefert außerdem die erlaubten Bereiche der Rolle.
 */
export function useWorkspaceRoute({ role, setDetail, setError, setNotice }: NavigationTarget) {
  const [route, setRoute] = useState(() => readRoute(window.location.pathname));
  const historyLocation = useRef({
    index: Number(history.state?.expenseflowIndex ?? 0), path: window.location.pathname,
  });
  const ignoreRestoredEntry = useRef(false);

  useEffect(() => {
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsavedChanges()) return;
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warnBeforeUnload);
    history.replaceState({ ...history.state, expenseflowIndex: historyLocation.current.index }, '');
    function restoreEntry(index: unknown) {
      if (typeof index === 'number' && index !== historyLocation.current.index) {
        ignoreRestoredEntry.current = true;
        history.go(historyLocation.current.index - index);
      } else {
        history.pushState({ expenseflowIndex: historyLocation.current.index }, '', historyLocation.current.path);
      }
    }
    function browserNavigation(event: PopStateEvent) {
      if (ignoreRestoredEntry.current) {
        ignoreRestoredEntry.current = false;
        return;
      }
      const index = event.state?.expenseflowIndex;
      if (!confirmDiscard()) {
        restoreEntry(index);
        return;
      }
      historyLocation.current = { index: index ?? 0, path: window.location.pathname };
      setError(''); setNotice(''); setDetail(null);
      setRoute(readRoute(window.location.pathname));
    }
    window.addEventListener('popstate', browserNavigation);
    return () => {
      window.removeEventListener('beforeunload', warnBeforeUnload);
      window.removeEventListener('popstate', browserNavigation);
    };
    // Wie in der Baseline nur beim ersten Anzeigen registrieren (Setter sind stabil).
  }, []);

  function navigate(destination: Route, newClaim?: Claim) {
    const path = routePath(destination);
    if (path === historyLocation.current.path || (!newClaim && !confirmDiscard())) return;
    const index = historyLocation.current.index + Number(!newClaim);
    if (newClaim) history.replaceState({ expenseflowIndex: index }, '', path);
    else history.pushState({ expenseflowIndex: index }, '', path);
    historyLocation.current = { index, path };
    setError('');
    setNotice(newClaim ? 'Dienstreise erfolgreich angelegt.' : '');
    setDetail(newClaim ?? null);
    setRoute(destination);
  }

  function followLink(event: MouseEvent<HTMLAnchorElement>, destination: Route) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(destination);
  }

  const info = routeInfo(route);
  const navigation = navigationFor(role);
  return { route, ...info, navigation, allowedPage: navigation.includes(info.page), navigate, followLink };
}

export async function logout(onEnd: (message: string) => void, handleFailure: (failure: unknown) => void) {
  if (!confirmDiscard()) return;
  try { await api('/session', 'DELETE'); onEnd(''); }
  catch (failure) { handleFailure(failure); }
}
