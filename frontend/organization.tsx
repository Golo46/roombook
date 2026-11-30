import { useEffect, useState, type FormEvent } from 'react';
import {
  api, categoryText, cents, dateLabel, money, roleText, showError, timeInput, timeLabel,
  type Account, type Center, type CostTotal, type FinanceBatch, type Rate, type Role,
} from './api';

export function Organization({ centers, refresh }: { centers: Center[]; refresh: () => Promise<void> }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [edit, setEdit] = useState<Account | 'new' | null>(null);
  const [centerEdit, setCenterEdit] = useState<Center | 'new' | null>(null);
  const [years, setYears] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([api<Account[]>('/accounts'), api<{ retention_years: number | null }>('/retention')])
      .then(([users, retention]) => {
        if (active) { setAccounts(users); setYears(retention.retention_years); }
      }).catch((failure) => { if (active) setError(showError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function save(work: () => Promise<void>, message: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await work(); setNotice(message); }
    catch (failure) { setError(showError(failure)); }
    finally { setBusy(false); }
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit) return;
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form);
    await save(async () => {
      const payload = { ...data, manager_id: data.manager_id || null, active: form.has('active') };
      await api(edit === 'new' ? '/accounts' : '/accounts/' + edit.id, edit === 'new' ? 'POST' : 'PUT', payload);
      setAccounts(await api<Account[]>('/accounts'));
      setEdit(null);
    }, 'Benutzerkonto gespeichert.');
  }

  function deleteAccount(account: Account) {
    if (!window.confirm('Konto ' + account.name + ' und seine nicht aufzubewahrenden Abrechnungen löschen?')) return;
    void save(async () => {
      await api('/accounts/' + account.id, 'DELETE');
      setAccounts(await api<Account[]>('/accounts'));
      setEdit(null);
    }, 'Benutzerkonto gelöscht.');
  }

  function saveCenter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code'));
    void save(async () => {
      await api('/cost-centers/' + encodeURIComponent(code), 'PUT', { code, name: form.get('name'), active: form.has('active') });
      await refresh();
      setCenterEdit(null);
    }, 'Kostenstelle gespeichert.');
  }

  function saveRetention(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void save(async () => {
      const result = await api<{ retention_years: number }>('/retention', 'PUT', { years: Number(form.get('years')) });
      setYears(result.retention_years);
    }, 'Aufbewahrungsfrist gespeichert.');
  }

  const selected = edit === 'new' ? undefined : edit ?? undefined;
  const selectedCenter = centerEdit === 'new' ? undefined : centerEdit ?? undefined;

  return <>
    {error && <p role="alert" className="error">{error}</p>}
    {notice && <p role="status" className="notice">{notice}</p>}
    <section className="card">
      <div className="card-head"><h2>Benutzerkonten</h2><button className="secondary" onClick={() => setEdit('new')}>Konto anlegen</button></div>
      {loading ? <p>Lade Benutzerkonten …</p> : <div className="table-wrap"><table>
        <thead><tr><th>Name</th><th>Personalnummer</th><th>Rolle</th><th>Vorgesetzte Person</th><th>Status</th></tr></thead>
        <tbody>{accounts.map((account) => <tr key={account.id}>
          <td><button className="text-button" onClick={() => setEdit(account)}>{account.name}</button>
            <div className="muted">{account.email}</div></td>
          <td>{account.personnel_no}</td><td>{roleText[account.role]}</td>
          <td>{account.executive ? 'Geschäftsführung' : accounts.find((item) => item.id === account.manager_id)?.name ?? '–'}</td>
          <td>{account.active ? 'Aktiv' : 'Gesperrt'}</td>
        </tr>)}</tbody>
      </table></div>}
      {edit && <form className="form inner-form" key={selected?.id ?? 'new'} onSubmit={saveAccount}>
        <h3>{selected ? 'Konto bearbeiten' : 'Konto anlegen'}</h3>
        <div className="form-grid">
          <label>Name<input name="name" maxLength={120} required defaultValue={selected?.name} /></label>
          <label>E-Mail-Adresse<input name="email" type="email" required defaultValue={selected?.email} /></label>
          <label>Personalnummer<input name="personnel_no" maxLength={30} required defaultValue={selected?.personnel_no} /></label>
          <label>Kostenstelle<select name="cost_center" defaultValue={selected?.cost_center ?? ''} required>
            <option value="">Auswählen</option>{centers.filter((center) => center.active || center.code === selected?.cost_center)
              .map((center) => <option key={center.code} value={center.code}>{center.code} · {center.name}</option>)}
          </select></label>
          <label>Rolle<select name="role" defaultValue={selected?.role ?? 'employee'} required>
            {Object.entries(roleText).map(([role, label]) => <option value={role as Role} key={role}>{label}</option>)}
          </select></label>
          {!selected?.executive && <label>Vorgesetzte Person<select name="manager_id" defaultValue={selected?.manager_id ?? ''} required>
            <option value="">Auswählen</option>{accounts.filter((account) => account.id !== selected?.id &&
              (account.active || account.id === selected?.manager_id)).map((account) => (
              <option key={account.id} value={account.id}>{account.name}</option>
            ))}
          </select></label>}
          {edit === 'new' && <label>Initialpasswort<input name="password" type="password" minLength={12} maxLength={72} required autoComplete="new-password" /></label>}
        </div>
        <label className="check"><input name="active" type="checkbox" defaultChecked={selected?.active ?? true} /> Konto aktiv</label>
        <div className="actions"><button className="primary" disabled={busy}>Konto speichern</button>
          <button type="button" className="secondary" onClick={() => setEdit(null)}>Abbrechen</button>
          {selected && !selected.executive && <button type="button" className="text-button danger" disabled={busy}
            onClick={() => deleteAccount(selected)}>Konto löschen</button>}</div>
      </form>}
    </section>
    <section className="card">
      <div className="card-head"><h2>Kostenstellen</h2><button className="secondary" onClick={() => setCenterEdit('new')}>Kostenstelle anlegen</button></div>
      <div className="table-wrap"><table><thead><tr><th>Nummer</th><th>Bezeichnung</th><th>Status</th></tr></thead>
        <tbody>{centers.map((center) => <tr key={center.code}>
          <td><button className="text-button" onClick={() => setCenterEdit(center)}>{center.code}</button></td>
          <td>{center.name}</td><td>{center.active ? 'Aktiv' : 'Inaktiv'}</td>
        </tr>)}</tbody></table></div>
      {centerEdit && <form className="form inner-form" key={selectedCenter?.code ?? 'new'} onSubmit={saveCenter}>
        <div className="form-grid">
          <label>Nummer<input name="code" defaultValue={selectedCenter?.code} readOnly={!!selectedCenter}
            pattern="[A-Za-z0-9][A-Za-z0-9._\-]{0,23}" required /></label>
          <label>Bezeichnung<input name="name" maxLength={100} defaultValue={selectedCenter?.name} required /></label>
        </div>
        <label className="check"><input name="active" type="checkbox" defaultChecked={selectedCenter?.active ?? true} /> Kostenstelle aktiv</label>
        <div className="actions"><button className="primary" disabled={busy}>Kostenstelle speichern</button>
          <button className="secondary" type="button" onClick={() => setCenterEdit(null)}>Abbrechen</button></div>
      </form>}
    </section>
    <section className="card">
      <h2>Aufbewahrung</h2>
      <form className="form inline-form" onSubmit={saveRetention}>
        <label>Jahre ab Ende des Freigabejahres<input key={years ?? 'unset'} name="years" type="number" min={1} max={99}
          defaultValue={years ?? undefined} required /></label>
        <button className="primary" disabled={busy}>Frist speichern</button>
      </form>
      {years === null && <p className="muted">Solange keine Frist gespeichert ist, werden keine freigegebenen Abrechnungen automatisch gelöscht.</p>}
    </section>
  </>;
}

export function AllowanceRates() {
  const [rates, setRates] = useState<Rate[]>([]);
  const [selected, setSelected] = useState<Rate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Rate[]>('/allowance-rates').then(setRates).catch((failure) => setError(showError(failure)));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const validFrom = String(form.get('valid_from'));
    setBusy(true);
    setError('');
    try {
      setRates(await api<Rate[]>('/allowance-rates/' + validFrom, 'PUT', {
        valid_from: validFrom, partial_cents: cents(form.get('partial')), full_cents: cents(form.get('full')),
      }));
      setSelected(null);
    } catch (failure) {
      setError(showError(failure));
    } finally {
      setBusy(false);
    }
  }

  return <section className="card">
    <div className="card-head"><h2>Gültige Sätze</h2>{selected && <button className="secondary" onClick={() => setSelected(null)}>Neuer Satz</button>}</div>
    {rates.length > 0 ? <div className="table-wrap"><table><thead><tr><th>Gültig ab</th><th>Teilsatz</th><th>Voller Satz</th></tr></thead>
      <tbody>{rates.map((rate) => <tr key={rate.valid_from}>
        <td><button className="text-button" onClick={() => setSelected(rate)}>{dateLabel(rate.valid_from)}</button></td>
        <td>{money(rate.partial_cents)}</td><td>{money(rate.full_cents)}</td>
      </tr>)}</tbody></table></div> : <p className="muted">Es sind noch keine Sätze hinterlegt.</p>}
    <form className="form inner-form" key={selected?.valid_from ?? 'new'} onSubmit={save}>
      <h3>{selected ? 'Satz bearbeiten' : 'Satz hinzufügen'}</h3>
      <div className="form-grid">
        <label>Gültig ab<input name="valid_from" type="date" defaultValue={selected?.valid_from} readOnly={!!selected} required /></label>
        <label>Teilsatz in Euro<input name="partial" inputMode="decimal" defaultValue={selected ? selected.partial_cents / 100 : ''} required /></label>
        <label>Voller Satz in Euro<input name="full" inputMode="decimal" defaultValue={selected ? selected.full_cents / 100 : ''} required /></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>Satz speichern</button>
    </form>
  </section>;
}

export function Reports() {
  const today = timeInput(new Date()).slice(0, 10);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CostTotal[]>([]);
  const [batches, setBatches] = useState<FinanceBatch[]>([]);
  const [exportKey, setExportKey] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<FinanceBatch[]>('/reports/exports').then(setBatches).catch((failure) => setError(showError(failure)));
  }, []);

  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams({ since: String(form.get('since')), until: String(form.get('until')) }).toString();
    setError('');
    setBusy(true);
    try { setResults(await api<CostTotal[]>('/reports/costs?' + next)); setQuery(next); }
    catch (failure) { setError(showError(failure)); }
    finally { setBusy(false); }
  }

  async function createExport() {
    const id = exportKey ?? crypto.randomUUID();
    setExportKey(id);
    setBusy(true);
    setError('');
    try {
      await api('/reports/exports', 'POST', { id });
      setBatches(await api<FinanceBatch[]>('/reports/exports'));
      setExportKey(null);
    } catch (failure) {
      setError(showError(failure));
    } finally {
      setBusy(false);
    }
  }

  return <>
    {error && <p className="error" role="alert">{error}</p>}
    <section className="card">
      <h2>Reisekosten nach Kostenstelle</h2>
      <form className="form inline-form" onSubmit={report}>
        <label>Freigabe ab<input name="since" type="date" defaultValue={today.slice(0, 4) + '-01-01'} required /></label>
        <label>Freigabe bis<input name="until" type="date" defaultValue={today} required /></label>
        <button className="primary" disabled={busy}>Auswerten</button>
        {query && <a className="button secondary" href={'/api/reports/costs?' + query + '&export=true'}>CSV herunterladen</a>}
      </form>
      {query && (results.length ? <div className="table-wrap"><table><thead><tr><th>Kostenstelle</th><th>Kategorie</th><th>Summe</th></tr></thead>
        <tbody>{results.map((row) => <tr key={row.cost_center + ':' + row.category}>
          <td>{row.cost_center}</td><td>{categoryText[row.category]}</td><td>{money(row.total_cents)}</td>
        </tr>)}</tbody></table></div> : <p className="muted">Keine freigegebenen Reisekosten in diesem Zeitraum.</p>)}
    </section>
    <section className="card">
      <div className="card-head"><h2>Export für die Finanzbuchhaltung</h2>
        <button className="primary" disabled={busy} onClick={() => void createExport()}>Neuen Export erzeugen</button></div>
      {batches.length > 0 ? <div className="table-wrap"><table><thead><tr><th>Erstellt</th><th>Abrechnungen</th><th>Datei</th></tr></thead>
        <tbody>{batches.map((batch) => <tr key={batch.id}><td>{timeLabel(batch.created_at)}</td><td>{batch.entry_count}</td>
          <td><a href={'/api/reports/exports/' + batch.id + '/file'}>CSV herunterladen</a></td></tr>)}</tbody>
      </table></div> : <p className="muted">Es gibt noch keinen Export.</p>}
    </section>
  </>;
}
