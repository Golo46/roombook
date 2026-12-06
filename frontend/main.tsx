import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { api, ApiError, roleText, sessionExpired, showError, statusText, type Account, type Center, type Claim, type Summary } from './api';
import { ClaimDetail, ClaimsTable, TripForm } from './claims';
import { confirmDiscard, hasUnsavedChanges, useTrackedForm } from './forms';
import { attachSession, attachedSession, detachSession, idleMilliseconds, readSessionDeadline, sessionActivity, sessionStorageKey } from './session';
import { readRoute, routePath, type Page, type Route } from './navigation';
import { AllowanceRates, Organization, Reports } from './organization';
import './style.css';

const titles: Record<Page, string> = {
  mine: 'Meine Abrechnungen',
  inbox: 'Postfach',
  organization: 'Organisation',
  rates: 'Verpflegungspauschalen',
  reports: 'Auswertung und Export',
  profile: 'Mein Konto',
};
const pageSize = 25;
const emptyFilters = { search: '', status: '', since: '', until: '' };
type Filters = typeof emptyFilters;

function LoginPage({ onSession, message }: { onSession: (account: Account) => void; message: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const startedAt = Date.now();
      const account = await api<Account>('/session', 'POST', { email: form.get('email'), password: form.get('password') });
      attachSession(startedAt);
      onSession(account);
    } catch (failure) {
      setError(showError(failure));
      if (failure instanceof ApiError && failure.status === 401) {
        setFailedAttempts((previous) => Math.min(previous + 1, 5));
      }
    } finally {
      setBusy(false);
    }
  }
  return <main className="login-shell"><div className="login-card">
    <Brand /><h1>Anmelden</h1>
    <form className="form" onSubmit={signIn}>
      <label>E-Mail-Adresse<input name="email" type="email" autoComplete="username" required readOnly={busy}
        onChange={() => { setFailedAttempts(0); setError(''); }} /></label>
      <label>Passwort<input name="password" type="password" autoComplete="current-password" required /></label>
      {!error && <p className="muted">Nach fünf fehlgeschlagenen Anmeldeversuchen wird der Zugang für 15 Minuten gesperrt. Die Sperre endet automatisch.</p>}
      {(error || message) && <div role="alert" className="error">
        <p>{error || message}</p>
        {error && failedAttempts >= 5 && <p><strong>Fünf Anmeldeversuche sind in diesem Formular fehlgeschlagen.</strong>
          {' '}Falls eine Sperre ausgelöst wurde, warte bis zum Ablauf der 15 Minuten, bevor du es erneut versuchst.</p>}
      </div>}
      <button className="primary" disabled={busy}>{busy ? 'Anmeldung läuft …' : 'Anmelden'}</button>
    </form>
  </div></main>;
}

function Brand() {
  return <div className="brand"><span className="brand-icon" aria-hidden="true">E</span><strong>ExpenseFlow</strong></div>;
}

function PasswordForm({ account, onSession }: { account: Account; onSession: (account: Account) => void }) {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const { formRef, updateDirty, saved, begin, finish, showFailure } = useTrackedForm();
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!begin()) return;
    const formElement = event.currentTarget;
    const values = new FormData(formElement);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (values.get('password') !== values.get('confirmation')) throw new Error('Die neuen Passwörter stimmen nicht überein.');
      const updated = await api<Account>('/session/password', 'PUT', {
        password: values.get('password'), current_password: values.get('current_password'),
      });
      formElement.reset();
      saved();
      setNotice('Das Passwort wurde geändert.');
      onSession(updated);
    } catch (failure) {
      setError(showFailure(failure));
    } finally {
      finish(); setBusy(false);
    }
  }
  return <form className="form" ref={formRef} onChange={updateDirty} onSubmit={update}>
    {account.must_change && <p>Ändere dein Initialpasswort, um ExpenseFlow zu nutzen.</p>}
    <label>Bisheriges Passwort<input type="password" name="current_password" autoComplete="current-password" required /></label>
    <label>Neues Passwort (mindestens 12 Zeichen)<input type="password" name="password" minLength={12} maxLength={72} autoComplete="new-password" required /></label>
    <label>Neues Passwort wiederholen<input type="password" name="confirmation" minLength={12} maxLength={72} autoComplete="new-password" required /></label>
    {error && <p role="alert" className="error">{error}</p>}{notice && <p role="status" className="notice">{notice}</p>}
    <button className="primary" disabled={busy}>Passwort speichern</button>
  </form>;
}

function ClaimFilters({ filters, onApply }: { filters: Filters; onApply: (value: Filters) => void }) {
  const [draft, setDraft] = useState(filters);
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply({ ...draft, search: draft.search.trim() });
  }
  return <form className="form claim-filters" aria-label="Abrechnungen filtern" onSubmit={apply}>
    <div className="form-grid">
      <label>Reiseziel<input type="search" maxLength={200} value={draft.search}
        onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></label>
      <label>Status<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
        <option value="">Alle Status</option>
        {Object.entries(statusText).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
      </select></label>
      <label>Reisezeitraum ab<input type="date" value={draft.since} max={draft.until || undefined}
        onChange={(event) => setDraft({ ...draft, since: event.target.value })} /></label>
      <label>Reisezeitraum bis<input type="date" value={draft.until} min={draft.since || undefined}
        onChange={(event) => setDraft({ ...draft, until: event.target.value })} /></label>
    </div>
    <div className="actions"><button className="secondary">Filtern</button>
      <button className="text-button" type="button" onClick={() => {
        setDraft(emptyFilters); onApply(emptyFilters);
      }}>Filter zurücksetzen</button></div>
  </form>;
}

function Workspace({ account, onSession, onEnd }: {
  account: Account; onSession: (account: Account) => void; onEnd: (message: string) => void;
}) {
  const [route, setRoute] = useState(() => readRoute(window.location.pathname));
  const [centers, setCenters] = useState<Center[] | null>(null);
  const [detail, setDetail] = useState<Claim | null>(null);
  const [rows, setRows] = useState<Summary[]>([]);
  const [positions, setPositions] = useState({ mine: 0, inbox: 0 });
  const [filters, setFilters] = useState({ mine: emptyFilters, inbox: emptyFilters });
  const [listBusy, setListBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const historyLocation = useRef({
    index: Number(history.state?.expenseflowIndex ?? 0), path: window.location.pathname,
  });
  const ignoreRestoredEntry = useRef(false);
  const page = route?.page ?? 'mine';
  const claimId = route?.id;
  const creating = route?.creating === true;
  const isList = route !== null && (page === 'mine' || page === 'inbox');
  const inbox = page === 'inbox';
  const listPage = inbox ? 'inbox' : 'mine';
  const offset = positions[listPage];
  const activeFilters = filters[listPage];
  const filtered = Object.values(activeFilters).some(Boolean);
  const navigation: Page[] = ['mine', 'inbox'];
  if (account.role === 'accounting') navigation.push('rates', 'reports');
  if (account.role === 'admin') navigation.push('organization');
  navigation.push('profile');
  const allowedPage = navigation.includes(page);

  const handleFailure = useCallback((failure: unknown) => {
    // The API client invalidates the session only for the generation that made the request.
    if (!(failure instanceof ApiError && failure.status === 401)) setError(showError(failure));
  }, []);

  const reloadCenters = useCallback(async () => {
    setCenters(await api<Center[]>('/cost-centers'));
  }, []);

  useEffect(() => {
    if (!account.must_change) void reloadCenters().catch(handleFailure);
  }, [account.must_change, reloadCenters, handleFailure]);

  useEffect(() => {
    if (account.must_change || !isList || creating || claimId) return;
    let alive = true;
    setListBusy(true);
    setRows([]);
    const query = new URLSearchParams({ inbox: String(inbox), limit: String(pageSize), offset: String(offset) });
    for (const [name, value] of Object.entries(activeFilters)) if (value) query.set(name, value);
    void api<Summary[]>('/claims?' + query).then((records) => { if (alive) setRows(records); })
      .catch((failure) => { if (alive) handleFailure(failure); })
      .finally(() => { if (alive) setListBusy(false); });
    return () => { alive = false; };
  }, [account.must_change, activeFilters, claimId, creating, handleFailure, inbox, isList, offset]);

  useEffect(() => {
    if (!claimId || detail?.id === claimId || account.must_change || !allowedPage) return;
    let active = true;
    void api<Claim>('/claims/' + claimId)
      .then((claim) => { if (active) setDetail(claim); })
      .catch((failure) => { if (active) handleFailure(failure); });
    return () => { active = false; };
  }, [account.must_change, allowedPage, claimId, detail?.id, handleFailure]);

  useEffect(() => {
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsavedChanges()) return;
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warnBeforeUnload);
    history.replaceState({ ...history.state, expenseflowIndex: historyLocation.current.index }, '');
    function browserNavigation(event: PopStateEvent) {
      if (ignoreRestoredEntry.current) {
        ignoreRestoredEntry.current = false;
        return;
      }
      const index = event.state?.expenseflowIndex;
      if (!confirmDiscard()) {
        if (typeof index === 'number' && index !== historyLocation.current.index) {
          ignoreRestoredEntry.current = true;
          history.go(historyLocation.current.index - index);
        } else {
          history.pushState({ expenseflowIndex: historyLocation.current.index }, '', historyLocation.current.path);
        }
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
  }, []);

  useEffect(() => {
    if (!creating && !account.must_change) heading.current?.focus();
  }, [account.must_change, creating, claimId, page]);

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

  async function logout() {
    if (!confirmDiscard()) return;
    try { await api('/session', 'DELETE'); onEnd(''); }
    catch (failure) { handleFailure(failure); }
  }

  if (account.must_change) {
    return <main className="login-shell"><div className="login-card">
      <Brand /><h1>Initialpasswort ändern</h1>
      <PasswordForm account={account} onSession={onSession} />
      <button className="text-button" onClick={() => void logout()}>Abmelden</button>
      {error && <p className="error" role="alert">{error}</p>}
    </div></main>;
  }

  return <div className="layout">
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Hauptnavigation">{navigation.map((item) => <a key={item} aria-current={page === item ? 'page' : undefined}
        href={routePath({ page: item })} onClick={(event) => followLink(event, { page: item })}>{titles[item]}</a>)}</nav>
      <div className="account-footer"><div><strong>{account.name}</strong><span>{roleText[account.role]}</span></div>
        <button className="text-button" onClick={() => void logout()}>Abmelden</button></div>
    </aside>
    <main className="content">
      <header className="page-header">
        <div>
          {(creating || claimId) && <a className="text-button back" href={routePath({ page })}
            onClick={(event) => followLink(event, { page })}>← Zurück zur Übersicht</a>}
          <h1 ref={heading} tabIndex={-1}>{route === null ? 'Seite nicht gefunden' : !allowedPage ? 'Kein Zugriff' :
            detail?.destination ?? (creating ? 'Dienstreise anlegen' : claimId ? 'Abrechnung' : titles[page])}</h1>
        </div>
        {route && page === 'mine' && !creating && !claimId && <button className="primary"
          onClick={() => navigate({ page, creating: true })}>Neue Dienstreise</button>}
      </header>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}
      {route === null || !allowedPage ? <p>Wähle einen Bereich aus der Hauptnavigation.</p>
        : !centers && (creating || claimId || page === 'organization') ? (!error && <p role="status">Lade Kostenstellen …</p>)
        : creating ? <section className="card"><TripForm user={account} centers={centers ?? []}
          onCancel={() => navigate({ page })} onSaved={(claim) => navigate({ page, id: claim.id }, claim)} /></section>
        : claimId ? (detail?.id === claimId
          ? <ClaimDetail key={claimId} claim={detail} centers={centers ?? []} user={account} onChange={(updated) => {
            if (readRoute(window.location.pathname)?.id === updated.id) setDetail(updated);
          }} />
          : !error && <p role="status">Lade Abrechnung …</p>)
        : isList ? <section className="card">
          <ClaimFilters key={listPage} filters={activeFilters} onApply={(value) => {
            setError(''); setFilters({ ...filters, [listPage]: value });
            setPositions({ ...positions, [listPage]: 0 });
          }} />
          {listBusy ? <p role="status">Lade Abrechnungen …</p> : !error &&
            <ClaimsTable rows={rows} inbox={inbox} filtered={filtered}
              detailPath={(id) => routePath({ page, id })} onOpen={(event, id) => followLink(event, { page, id })} />}
          {(offset > 0 || rows.length === pageSize) && <div className="actions pagination">
            <button className="secondary" disabled={listBusy || offset === 0}
              onClick={() => setPositions({ ...positions, [listPage]: Math.max(0, offset - pageSize) })}>Zurück</button>
            <span>Seite {offset / pageSize + 1}</span>
            <button className="secondary" disabled={listBusy || rows.length < pageSize}
              onClick={() => setPositions({ ...positions, [listPage]: offset + pageSize })}>Weiter</button>
          </div>}
        </section> : page === 'organization' ? <Organization centers={centers ?? []} refresh={reloadCenters} />
        : page === 'rates' ? <AllowanceRates /> : page === 'reports' ? <Reports /> : <section className="card">
          <h2>Passwort ändern</h2><PasswordForm account={account} onSession={onSession} />
          <hr /><a href="/api/privacy">Meine gespeicherten Daten als JSON herunterladen</a>
        </section>}
    </main>
  </div>;
}

const idleMessage = 'Du wurdest nach 30 Minuten Inaktivität automatisch abgemeldet. Bitte melde dich erneut an.';
const expiredMessage = 'Die Sitzung ist abgelaufen. Bitte melde dich erneut an.';

function App() {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    let restoring = false;
    function restoreVisibleSession() {
      if (restoring || document.visibilityState === 'hidden') return;
      restoring = true;
      const previous = readSessionDeadline();
      if (previous && previous.expiresAt <= Date.now()) {
        if (previous.expiresAt > 0) setMessage(idleMessage);
        setLoading(false);
        return;
      }
      const startedAt = Date.now();
      void api<Account>('/session').then(user => {
        if (alive && attachSession(startedAt, previous)) setAccount(user);
      }).catch((error: unknown) => {
        if (alive && !(error instanceof ApiError && error.status === 401)) setMessage(showError(error));
      }).finally(() => { if (alive) setLoading(false); });
    }
    restoreVisibleSession();
    document.addEventListener('visibilitychange', restoreVisibleSession);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', restoreVisibleSession);
    };
  }, []);

  const endSession = useCallback((notice: string, invalidateOtherTabs = true) => {
    detachSession(invalidateOtherTabs);
    setAccount(null);
    setMessage(notice);
  }, []);

  useEffect(() => {
    if (!account) return;
    const id = attachedSession();
    let timer: number | undefined;
    let activityPending = false;

    function checkDeadline() {
      window.clearTimeout(timer);
      const current = readSessionDeadline();
      if (!current || current.id !== id || current.expiresAt === 0) {
        endSession(expiredMessage, false);
        return null;
      }
      const remaining = current.expiresAt - Date.now();
      if (remaining <= 0) {
        // Leave the timestamp so a reload can display the same inactivity notice.
        endSession(idleMessage, false);
        return null;
      }
      timer = window.setTimeout(checkDeadline, remaining);
      return current;
    }

    function onActivity(event: Event) {
      const current = checkDeadline();
      if (!current) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (!event.isTrusted || activityPending || current.expiresAt - Date.now() > idleMilliseconds - 60_000) return;
      activityPending = true;
      // This call is driven by real input. Waking or showing a tab only checks the local deadline.
      void api<Account>('/session').catch(() => undefined).finally(() => { activityPending = false; });
    }

    function fromOtherTab(event: StorageEvent) {
      if (event.key === sessionStorageKey || event.key === null) checkDeadline();
    }

    function expireSession() { endSession(expiredMessage); }

    checkDeadline();
    window.addEventListener(sessionExpired, expireSession);
    window.addEventListener(sessionActivity, checkDeadline);
    window.addEventListener('storage', fromOtherTab);
    window.addEventListener('pageshow', checkDeadline);
    window.addEventListener('focus', checkDeadline);
    document.addEventListener('visibilitychange', checkDeadline);
    document.addEventListener('pointerdown', onActivity, true);
    document.addEventListener('keydown', onActivity, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(sessionExpired, expireSession);
      window.removeEventListener(sessionActivity, checkDeadline);
      window.removeEventListener('storage', fromOtherTab);
      window.removeEventListener('pageshow', checkDeadline);
      window.removeEventListener('focus', checkDeadline);
      document.removeEventListener('visibilitychange', checkDeadline);
      document.removeEventListener('pointerdown', onActivity, true);
      document.removeEventListener('keydown', onActivity, true);
    };
  }, [account, endSession]);

  if (loading) return <main className="login-shell"><p role="status">ExpenseFlow wird geladen …</p></main>;
  if (!account) return <LoginPage message={message} onSession={setAccount} />;
  return <Workspace account={account} onSession={setAccount} onEnd={endSession} />;
}

createRoot(document.getElementById('root')!).render(<App />);
