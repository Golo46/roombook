import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { api, ApiError, roleText, showError, type Account, type Center, type Claim, type Summary } from './api';
import { ClaimDetail, ClaimsTable, TripForm } from './claims';
import { AllowanceRates, Organization, Reports } from './organization';
import './style.css';

type Page = 'mine' | 'inbox' | 'organization' | 'rates' | 'reports' | 'profile';
const titles: Record<Page, string> = {
  mine: 'Meine Abrechnungen',
  inbox: 'Postfach',
  organization: 'Organisation',
  rates: 'Verpflegungspauschalen',
  reports: 'Auswertung und Export',
  profile: 'Mein Konto',
};
const pageSize = 25;

function LoginPage({ onSession, message }: { onSession: (account: Account) => void; message: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      onSession(await api<Account>('/session', 'POST', { email: form.get('email'), password: form.get('password') }));
    } catch (failure) {
      setError(showError(failure));
    } finally {
      setBusy(false);
    }
  }
  return <main className="login-shell"><div className="login-card">
    <Brand /><h1>Anmelden</h1>
    <form className="form" onSubmit={signIn}>
      <label>E-Mail-Adresse<input name="email" type="email" autoComplete="username" required /></label>
      <label>Passwort<input name="password" type="password" autoComplete="current-password" required /></label>
      {(error || message) && <p role="alert" className="error">{error || message}</p>}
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
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
      setNotice('Das Passwort wurde geändert.');
      onSession(updated);
    } catch (failure) {
      setError(showError(failure));
    } finally {
      setBusy(false);
    }
  }
  return <form className="form" onSubmit={update}>
    {account.must_change && <p>Ändere dein Initialpasswort, um ExpenseFlow zu nutzen.</p>}
    <label>Bisheriges Passwort<input type="password" name="current_password" autoComplete="current-password" required /></label>
    <label>Neues Passwort (mindestens 12 Zeichen)<input type="password" name="password" minLength={12} maxLength={72} autoComplete="new-password" required /></label>
    <label>Neues Passwort wiederholen<input type="password" name="confirmation" minLength={12} maxLength={72} autoComplete="new-password" required /></label>
    {error && <p role="alert" className="error">{error}</p>}{notice && <p role="status" className="notice">{notice}</p>}
    <button className="primary" disabled={busy}>Passwort speichern</button>
  </form>;
}

function Workspace({ account, onSession, onEnd }: {
  account: Account; onSession: (account: Account) => void; onEnd: (message: string) => void;
}) {
  const [page, setPage] = useState<Page>('mine');
  const [centers, setCenters] = useState<Center[]>([]);
  const [detail, setDetail] = useState<Claim | null>(null);
  const [rows, setRows] = useState<Summary[]>([]);
  const [creating, setCreating] = useState(false);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lastActivity = useRef(Date.now());
  const isList = page === 'mine' || page === 'inbox';
  const inbox = page === 'inbox';
  const lastOpen = useRef(0);

  const handleFailure = useCallback((failure: unknown) => {
    if (failure instanceof ApiError && failure.status === 401) {
      onEnd('Die Sitzung ist abgelaufen. Bitte melde dich erneut an.');
    } else {
      setError(showError(failure));
    }
  }, [onEnd]);

  const reloadCenters = useCallback(async () => {
    setCenters(await api<Center[]>('/cost-centers'));
  }, []);

  useEffect(() => {
    if (!account.must_change) void reloadCenters().catch(handleFailure);
  }, [account.must_change, reloadCenters, handleFailure]);

  useEffect(() => {
    if (account.must_change || !isList || creating || detail) return;
    let alive = true;
    setBusy(true);
    const query = '/claims?inbox=' + inbox + '&limit=' + pageSize + '&offset=' + offset;
    void api<Summary[]>(query).then((records) => { if (alive) setRows(records); })
      .catch((failure) => { if (alive) handleFailure(failure); })
      .finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
  }, [account.must_change, creating, detail, handleFailure, inbox, isList, offset]);

  useEffect(() => {
    function keepActive() {
      if (Date.now() - lastActivity.current < 240_000) return;
      lastActivity.current = Date.now();
      void api<Account>('/session').catch(handleFailure);
    }
    document.addEventListener('pointerdown', keepActive);
    document.addEventListener('keydown', keepActive);
    return () => {
      document.removeEventListener('pointerdown', keepActive);
      document.removeEventListener('keydown', keepActive);
    };
  }, [handleFailure]);

  function navigate(destination: Page) {
    if (page === destination && !detail && !creating) return;
    lastOpen.current++;
    setError(''); setDetail(null); setCreating(false); setPage(destination); setOffset(0); setRows([]); setBusy(false);
  }

  async function openClaim(id: string) {
    const request = ++lastOpen.current;
    setBusy(true);
    setError('');
    try {
      const claim = await api<Claim>('/claims/' + id);
      if (request === lastOpen.current) setDetail(claim);
    } catch (failure) {
      if (request === lastOpen.current) handleFailure(failure);
    } finally {
      if (request === lastOpen.current) setBusy(false);
    }
  }

  async function logout() {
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

  const navigation: Page[] = ['mine', 'inbox'];
  if (account.role === 'accounting') navigation.push('rates', 'reports');
  if (account.role === 'admin') navigation.push('organization');
  navigation.push('profile');

  return <div className="layout">
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Hauptnavigation">{navigation.map((item) => <button key={item} aria-current={page === item ? 'page' : undefined}
        onClick={() => navigate(item)}>{titles[item]}</button>)}</nav>
      <div className="account-footer"><div><strong>{account.name}</strong><span>{roleText[account.role]}</span></div>
        <button className="text-button" onClick={() => void logout()}>Abmelden</button></div>
    </aside>
    <main className="content">
      <header className="page-header">
        <div>
          {(creating || detail) && <button className="text-button back" onClick={() => {
            lastOpen.current++; setDetail(null); setCreating(false); setError('');
          }}>← Zurück zur Übersicht</button>}
          <h1>{detail?.destination ?? (creating ? 'Dienstreise anlegen' : titles[page])}</h1>
        </div>
        {page === 'mine' && !creating && !detail && <button className="primary" onClick={() => setCreating(true)}>Neue Dienstreise</button>}
      </header>
      {error && <p role="alert" className="error">{error}</p>}
      {creating ? <section className="card"><TripForm user={account} centers={centers}
        onCancel={() => setCreating(false)} onSaved={(claim) => { setCreating(false); setDetail(claim); }} /></section>
        : detail ? <ClaimDetail key={detail.id} claim={detail} centers={centers} user={account} onChange={setDetail} />
        : isList ? <section className="card">
          {busy ? <p role="status">Lade Abrechnungen …</p> : <ClaimsTable rows={rows} inbox={inbox} onOpen={(id) => void openClaim(id)} />}
          {(offset > 0 || rows.length === pageSize) && <div className="actions pagination">
            <button className="secondary" disabled={busy || offset === 0} onClick={() => setOffset(Math.max(0, offset - pageSize))}>Zurück</button>
            <span>Seite {offset / pageSize + 1}</span>
            <button className="secondary" disabled={busy || rows.length < pageSize} onClick={() => setOffset(offset + pageSize)}>Weiter</button>
          </div>}
        </section> : page === 'organization' ? <Organization centers={centers} refresh={reloadCenters} />
        : page === 'rates' ? <AllowanceRates /> : page === 'reports' ? <Reports /> : <section className="card">
          <h2>Passwort ändern</h2><PasswordForm account={account} onSession={onSession} />
          <hr /><a href="/api/privacy">Meine gespeicherten Daten als JSON herunterladen</a>
        </section>}
    </main>
  </div>;
}

function App() {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    void api<Account>('/session').then(setAccount).catch((error: unknown) => {
      if (!(error instanceof ApiError && error.status === 401)) setMessage(showError(error));
    }).finally(() => setLoading(false));
  }, []);

  const endSession = useCallback((notice: string) => { setAccount(null); setMessage(notice); }, []);
  if (loading) return <main className="login-shell"><p role="status">ExpenseFlow wird geladen …</p></main>;
  if (!account) return <LoginPage message={message} onSession={setAccount} />;
  return <Workspace account={account} onSession={setAccount} onEnd={endSession} />;
}

createRoot(document.getElementById('root')!).render(<App />);
