import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import {
  api, categoryText, cents, dateLabel, money, roleText, showError, timeInput, timeLabel,
  type AdminAccount, type Center, type CostTotal, type FinanceBatch, type Rate, type Role,
} from './api';
import { confirmDiscard, focusFirstField, useTrackedForm } from './forms';

type AdminForm = 'account' | 'center' | 'retention';

export function Organization({ centers, refresh }: { centers: Center[]; refresh: () => Promise<void> }) {
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [now, setNow] = useState(Date.now);
  const [edit, setEdit] = useState<AdminAccount | 'new' | null>(null);
  const [centerEdit, setCenterEdit] = useState<Center | 'new' | null>(null);
  const [years, setYears] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [problem, setProblem] = useState<{ form: AdminForm; message: string } | null>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const accountForm = useTrackedForm();
  const centerForm = useTrackedForm();
  const retentionForm = useTrackedForm();
  const saving = useRef(false);
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const centerTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (edit) focusFirstField(accountForm.formRef.current); }, [edit, accountForm.formRef]);
  useEffect(() => { if (centerEdit) focusFirstField(centerForm.formRef.current); }, [centerEdit, centerForm.formRef]);

  useEffect(() => {
    if (problem && !alertRef.current?.closest('form')?.querySelector('[data-api-invalid]')) {
      alertRef.current?.focus();
    }
  }, [problem]);

  useEffect(() => {
    const nextExpiry = Math.min(...accounts.flatMap(({ locked_until }) => {
      const expiration = Date.parse(locked_until ?? '');
      return expiration > now ? [expiration] : [];
    }));
    if (!Number.isFinite(nextExpiry)) return;
    const timeout = window.setTimeout(() => setNow(Date.now()), Math.max(0, nextExpiry - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [accounts, now]);

  function actionFeedback(form: AdminForm) {
    return problem?.form === form && <p ref={alertRef} role="alert" tabIndex={-1} className="error">{problem.message}</p>;
  }

  function openAccount(event: MouseEvent<HTMLButtonElement>, account: AdminAccount | 'new') {
    if (busy || (edit === account) || !confirmDiscard()) return;
    accountTrigger.current = event.currentTarget;
    setProblem(null); setNotice(''); setCenterEdit(null); setEdit(account);
  }

  function openCenter(event: MouseEvent<HTMLButtonElement>, center: Center | 'new') {
    if (busy || (centerEdit === center) || !confirmDiscard()) return;
    centerTrigger.current = event.currentTarget;
    setProblem(null); setNotice(''); setEdit(null); setCenterEdit(center);
  }

  useEffect(() => {
    let active = true;
    Promise.allSettled([api<AdminAccount[]>('/accounts'), api<{ retention_years: number | null }>('/retention')])
      .then(([users, retention]) => {
        if (!active) return;
        if (users.status === 'fulfilled') setAccounts(users.value);
        if (retention.status === 'fulfilled') setYears(retention.value.retention_years);
        const failures = [users, retention].filter((result) => result.status === 'rejected');
        if (failures.length) setError(failures.map((result) => showError(result.reason)).join(' '));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function save(form: AdminForm, work: () => Promise<void>, message: string, describe = showError) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setProblem(null);
    setNotice('');
    try { await work(); setNotice(message); }
    catch (failure) { setProblem({ form, message: describe(failure) }); }
    finally { saving.current = false; setBusy(false); }
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit || saving.current || !accountForm.begin()) return;
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form);
    await save('account', async () => {
      const payload = { ...data, manager_id: data.manager_id || null, active: form.has('active') };
      const updated = await api<AdminAccount>(edit === 'new' ? '/accounts' : '/accounts/' + edit.id,
        edit === 'new' ? 'POST' : 'PUT', payload);
      const account = { ...updated, locked_until: edit === 'new' ? null : edit.locked_until };
      setAccounts((previous) => [...previous.filter(({ id }) => id !== account.id), account]
        .sort((a, b) => a.name.localeCompare(b.name, 'de') || a.id.localeCompare(b.id)));
      accountForm.saved();
      setEdit(null);
    }, 'Benutzerkonto gespeichert.', accountForm.showFailure);
    accountForm.finish();
  }

  function deleteAccount(account: AdminAccount) {
    if (!window.confirm('Konto ' + account.name + ' und seine nicht aufzubewahrenden Abrechnungen löschen?')) return;
    void save('account', async () => {
      await api('/accounts/' + account.id, 'DELETE');
      setAccounts(await api<AdminAccount[]>('/accounts'));
      setEdit(null);
    }, 'Benutzerkonto gelöscht.', accountForm.showFailure);
  }

  async function saveCenter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!centerEdit || saving.current || !centerForm.begin()) return;
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code'));
    await save('center', async () => {
      await api(centerEdit === 'new' ? '/cost-centers' : '/cost-centers/' + encodeURIComponent(code),
        centerEdit === 'new' ? 'POST' : 'PUT', { code, name: form.get('name'), active: form.has('active') });
      centerForm.saved();
      setCenterEdit(null);
      await refresh();
    }, 'Kostenstelle gespeichert.', centerForm.showFailure);
    centerForm.finish();
  }

  async function saveRetention(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || !retentionForm.begin()) return;
    const form = new FormData(event.currentTarget);
    await save('retention', async () => {
      const result = await api<{ retention_years: number }>('/retention', 'PUT', { years: Number(form.get('years')) });
      retentionForm.saved();
      setYears(result.retention_years);
    }, 'Aufbewahrungsfrist gespeichert.', retentionForm.showFailure);
    retentionForm.finish();
  }

  const selected = edit === 'new' ? undefined : edit ?? undefined;
  const selectedCenter = centerEdit === 'new' ? undefined : centerEdit ?? undefined;

  return <>
    {error && <p role="alert" className="error">{error}</p>}
    {notice && <p role="status" className="notice">{notice}</p>}
    <section className="card">
      <div className="card-head"><h2>Benutzerkonten</h2><button className="secondary" disabled={busy || loading || !accounts.length}
        onClick={(event) => openAccount(event, 'new')}>Konto anlegen</button></div>
      {loading ? <p>Lade Benutzerkonten …</p> : <div className="table-wrap"><table>
        <thead><tr><th>Name</th><th>Personalnummer</th><th>Rolle</th><th>Vorgesetzte Person</th><th>Status</th></tr></thead>
        <tbody>{accounts.map((account) => <tr key={account.id}>
          <td><button className="text-button" onClick={(event) => openAccount(event, account)}>{account.name}</button>
            <div className="muted">{account.email}</div></td>
          <td>{account.personnel_no}</td><td>{roleText[account.role]}</td>
          <td>{account.executive ? 'Geschäftsführung' : accounts.find((item) => item.id === account.manager_id)?.name ?? '–'}</td>
          <td>{account.active ? 'Administrativ aktiv' : 'Administrativ deaktiviert'}
            {account.locked_until && Date.parse(account.locked_until) > now &&
              <div className="muted">Anmeldung vorübergehend gesperrt bis {timeLabel(account.locked_until)} Uhr</div>}</td>
        </tr>)}</tbody>
      </table></div>}
      {edit && <form className="form inner-form" key={selected?.id ?? 'new'}
        id="admin-account-form" data-inline-errors ref={accountForm.formRef} onChange={accountForm.updateDirty} onSubmit={saveAccount}>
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
          <button type="button" className="secondary" disabled={busy} onClick={() => {
            if (!confirmDiscard(accountForm.formRef.current)) return;
            setEdit(null); setProblem(null); accountTrigger.current?.focus();
          }}>Abbrechen</button>
          {selected && !selected.executive && <button type="button" className="text-button danger" disabled={busy}
            onClick={() => deleteAccount(selected)}>Konto löschen</button>}</div>
        {actionFeedback('account')}
      </form>}
    </section>
    <section className="card">
      <div className="card-head"><h2>Kostenstellen</h2><button className="secondary" disabled={busy}
        onClick={(event) => openCenter(event, 'new')}>Kostenstelle anlegen</button></div>
      <div className="table-wrap"><table><thead><tr><th>Nummer</th><th>Bezeichnung</th><th>Status</th></tr></thead>
        <tbody>{centers.map((center) => <tr key={center.code}>
          <td><button className="text-button" onClick={(event) => openCenter(event, center)}>{center.code}</button></td>
          <td>{center.name}</td><td>{center.active ? 'Aktiv' : 'Inaktiv'}</td>
        </tr>)}</tbody></table></div>
      {centerEdit && <form className="form inner-form" key={selectedCenter?.code ?? 'new'}
        id="admin-center-form" data-inline-errors ref={centerForm.formRef} onChange={centerForm.updateDirty} onSubmit={saveCenter}>
        <div className="form-grid">
          <label>Nummer<input name="code" defaultValue={selectedCenter?.code} readOnly={!!selectedCenter}
            maxLength={24} required /></label>
          <label>Bezeichnung<input name="name" maxLength={100} defaultValue={selectedCenter?.name} required /></label>
        </div>
        <label className="check"><input name="active" type="checkbox" defaultChecked={selectedCenter?.active ?? true} /> Kostenstelle aktiv</label>
        <div className="actions"><button className="primary" disabled={busy}>Kostenstelle speichern</button>
          <button className="secondary" type="button" disabled={busy} onClick={() => {
            if (!confirmDiscard(centerForm.formRef.current)) return;
            setCenterEdit(null); setProblem(null); centerTrigger.current?.focus();
          }}>Abbrechen</button></div>
        {actionFeedback('center')}
      </form>}
    </section>
    <section className="card">
      <h2>Aufbewahrung</h2>
      <form className="form inline-form" key={years ?? 'unset'} id="admin-retention-form" data-inline-errors ref={retentionForm.formRef}
        onChange={retentionForm.updateDirty} onSubmit={saveRetention}>
        <label>Jahre ab Ende des Freigabejahres<input key={years ?? 'unset'} name="years" type="number" min={1} max={99}
          defaultValue={years ?? undefined} required /></label>
        <button className="primary" disabled={busy}>Frist speichern</button>
        {actionFeedback('retention')}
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
  const [notice, setNotice] = useState('');
  const { formRef, updateDirty, saved, begin, finish, showFailure } = useTrackedForm();
  const trigger = useRef<HTMLButtonElement>(null);
  const today = timeInput(new Date()).slice(0, 10);
  const currentRate = rates.find((rate) => rate.valid_from <= today);

  useEffect(() => { if (selected) focusFirstField(formRef.current); }, [selected, formRef]);

  useEffect(() => {
    api<Rate[]>('/allowance-rates').then(setRates).catch((failure) => setError(showError(failure)));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!begin()) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const validFrom = String(form.get('valid_from'));
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setRates(await api<Rate[]>('/allowance-rates/' + validFrom, 'PUT', {
        valid_from: validFrom, partial_cents: cents(form.get('partial')), full_cents: cents(form.get('full')),
      }));
      formElement.reset();
      saved();
      setSelected(null);
      setNotice('Pauschalensatz gespeichert.');
    } catch (failure) {
      setError(showFailure(failure));
    } finally {
      finish(); setBusy(false);
    }
  }

  return <section className="card">
    <div className="card-head"><h2>Gültigkeit der Pauschalensätze</h2></div>
    {notice && <p className="notice" role="status">{notice}</p>}
    {rates.length > 0 ? <div className="table-wrap"><table><thead><tr><th>Gültig ab</th><th>Teilsatz</th><th>Voller Satz</th></tr></thead>
      <tbody>{rates.map((rate, index) => <tr key={rate.valid_from}>
        <td><button className="text-button" onClick={(event) => {
          if (busy || selected === rate || !confirmDiscard(formRef.current)) return;
          trigger.current = event.currentTarget;
          setError(''); setNotice(''); setSelected(rate);
        }}>{dateLabel(rate.valid_from)}</button>
          {index > 0 && <span> bis vor {dateLabel(rates[index - 1].valid_from)}</span>}
          <div className="muted">{rate === currentRate ? 'Aktuell gültig' : rate.valid_from > today ? 'Zukünftig gültig' : 'Historisch'}</div></td>
        <td>{money(rate.partial_cents)}</td><td>{money(rate.full_cents)}</td>
      </tr>)}</tbody></table></div> : <p className="muted">Es sind noch keine Sätze hinterlegt.</p>}
    <form className="form inner-form" key={selected?.valid_from ?? 'new'} ref={formRef}
      onChange={updateDirty} onSubmit={save}>
      <h3>{selected ? 'Satz bearbeiten' : 'Satz hinzufügen'}</h3>
      <div className="form-grid">
        <label>Gültig ab<input name="valid_from" type="date" defaultValue={selected?.valid_from} readOnly={!!selected} required /></label>
        <label>Teilsatz in Euro<input name="partial" inputMode="decimal" defaultValue={selected ? selected.partial_cents / 100 : ''} required /></label>
        <label>Voller Satz in Euro<input name="full" inputMode="decimal" defaultValue={selected ? selected.full_cents / 100 : ''} required /></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions"><button className="primary" disabled={busy}>Satz speichern</button>
        {selected && <button className="secondary" type="button" disabled={busy} onClick={() => {
          if (!confirmDiscard(formRef.current)) return;
          setSelected(null); setError(''); trigger.current?.focus();
        }}>Abbrechen</button>}</div>
    </form>
  </section>;
}

export function Reports() {
  const today = timeInput(new Date()).slice(0, 10);
  const [since, setSince] = useState(today.slice(0, 4) + '-01-01');
  const [until, setUntil] = useState(today);
  const [overview, setOverview] = useState<{ query: string; rows: CostTotal[] } | null>(null);
  const reportRequest = useRef(0);
  const [batches, setBatches] = useState<FinanceBatch[]>([]);
  const [exportKey, setExportKey] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');
  const [filtersChanged, setFiltersChanged] = useState(false);

  useEffect(() => {
    api<FinanceBatch[]>('/reports/exports').then(setBatches).catch((failure) => setError(showError(failure)));
  }, []);

  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = ++reportRequest.current;
    setOverview(null); setReportError(''); setFiltersChanged(false);
    if (since > until) {
      setReportError('Das Enddatum muss am oder nach dem Startdatum liegen.');
      return;
    }
    const query = new URLSearchParams({ since, until }).toString();
    setReportBusy(true);
    try {
      const rows = await api<CostTotal[]>('/reports/costs?' + query);
      if (request === reportRequest.current) setOverview({ query, rows });
    } catch (failure) {
      if (request === reportRequest.current) setReportError(showError(failure));
    } finally {
      if (request === reportRequest.current) setReportBusy(false);
    }
  }

  function changeFilters() {
    reportRequest.current++;
    setOverview(null); setReportError(''); setReportBusy(false); setFiltersChanged(true);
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
        <label>Freigabe ab<input name="since" type="date" value={since} required
          onChange={(event) => { setSince(event.target.value); changeFilters(); }} /></label>
        <label>Freigabe bis<input name="until" type="date" value={until} required
          onChange={(event) => { setUntil(event.target.value); changeFilters(); }} /></label>
        <button className="primary" disabled={reportBusy}>{reportBusy ? 'Wertet aus …' : 'Auswerten'}</button>
        {overview && <a className="button secondary" href={'/api/reports/costs?' + overview.query + '&export=true'}>
          Auswertung als CSV herunterladen</a>}
      </form>
      {reportError && <p className="error" role="alert">{reportError}</p>}
      {filtersChanged && <p className="muted" role="status">Die geänderten Filter wurden noch nicht angewendet.</p>}
      {overview && <p className="muted" role="status">Auswertung vom {dateLabel(since)} bis {dateLabel(until)}</p>}
      {overview && (overview.rows.length ? <div className="table-wrap"><table><thead><tr><th>Kostenstelle</th><th>Kategorie</th><th>Summe</th></tr></thead>
        <tbody>{overview.rows.map((row) => <tr key={row.cost_center + ':' + row.category}>
          <td>{row.cost_center}</td><td>{categoryText[row.category]}</td><td className="numeric">{money(row.total_cents)}</td>
        </tr>)}</tbody></table></div> : <p className="muted">Keine freigegebenen Reisekosten in diesem Zeitraum.</p>)}
    </section>
    <section className="card">
      <div className="card-head"><h2>Export für die Finanzbuchhaltung</h2>
        <button className="primary" disabled={busy} onClick={() => void createExport()}>Neuen Export erzeugen</button></div>
      {batches.length > 0 ? <div className="table-wrap"><table><thead><tr><th>Erstellt</th><th>Abrechnungen</th><th>Datei</th></tr></thead>
        <tbody>{batches.map((batch) => <tr key={batch.id}><td>{timeLabel(batch.created_at)}</td><td>{batch.entry_count}</td>
          <td><a href={'/api/reports/exports/' + batch.id + '/file'}>Finanzexport vom {timeLabel(batch.created_at)} herunterladen</a></td></tr>)}</tbody>
      </table></div> : <p className="muted">Es gibt noch keinen Export.</p>}
    </section>
  </>;
}
