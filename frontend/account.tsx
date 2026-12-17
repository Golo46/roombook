// Anmeldung und Passwort (aus main.tsx ausgelagert, B-002 #41). Inhalt und Verhalten unverändert.
import { useState, type FormEvent } from 'react';
import { api, showError, type Account } from './api';
import { useTrackedForm } from './forms';
import { attachSession } from './session';

export function Brand() {
  return <div className="brand"><span className="brand-icon" aria-hidden="true">E</span><strong>ExpenseFlow</strong></div>;
}

export function LoginPage({ onSession, message }: { onSession: (account: Account) => void; message: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
    } finally {
      setBusy(false);
    }
  }
  return <main className="login-shell"><div className="login-card">
    <Brand /><h1>Anmelden</h1>
    <form className="form" onSubmit={signIn}>
      <label>E-Mail-Adresse<input name="email" type="email" autoComplete="username" required readOnly={busy}
        onChange={() => setError('')} /></label>
      <label>Passwort<input name="password" type="password" autoComplete="current-password" required /></label>
      {!error && <p className="muted">Nach fünf fehlgeschlagenen Anmeldeversuchen wird der Zugang für 15 Minuten gesperrt. Die Sperre endet automatisch.</p>}
      {(error || message) && <div role="alert" className="error">
        <p>{error || message}</p>
      </div>}
      <button className="primary" disabled={busy}>{busy ? 'Anmeldung läuft …' : 'Anmelden'}</button>
    </form>
  </div></main>;
}

export function PasswordForm({ account, onSession }: { account: Account; onSession: (account: Account) => void }) {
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

/** Erste Anmeldung mit Initialpasswort: nur Passwortwechsel und Abmelden möglich. */
export function InitialPasswordPage({ account, onSession, onLogout, error }: {
  account: Account; onSession: (account: Account) => void; onLogout: () => void; error: string;
}) {
  return <main className="login-shell"><div className="login-card">
    <Brand /><h1>Initialpasswort ändern</h1>
    <PasswordForm account={account} onSession={onSession} />
    <button className="text-button" onClick={onLogout}>Abmelden</button>
    {error && <p className="error" role="alert">{error}</p>}
  </div></main>;
}

/** Seite „Mein Konto“: Passwort ändern und eigene Daten (DSGVO) herunterladen. */
export function ProfilePage({ account, onSession }: { account: Account; onSession: (account: Account) => void }) {
  return <section className="card">
    <h2>Passwort ändern</h2><PasswordForm account={account} onSession={onSession} />
    <hr /><a href="/api/privacy">Meine gespeicherten Daten als JSON herunterladen</a>
  </section>;
}
