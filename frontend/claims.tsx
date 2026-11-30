import { useState, type FormEvent } from 'react';
import {
  api, berlinIso, categoryText, cents, dateLabel, money, showError, statusText, timeInput, timeLabel,
  type Account, type Center, type Claim, type Meal, type Receipt, type Status, type Summary,
} from './api';

export function StatusTag({ status }: { status: Status }) {
  return <span className={'status status-' + status}>{statusText[status]}</span>;
}

export function ClaimsTable({ rows, onOpen, inbox }: {
  rows: Summary[]; onOpen: (id: string) => void; inbox: boolean;
}) {
  if (!rows.length) return <div className="empty">{inbox ? 'In diesem Postfach sind keine Abrechnungen.' : 'Du hast noch keine Dienstreise erfasst.'}</div>;
  return <div className="table-wrap"><table>
    <thead><tr><th>Reiseziel</th>{inbox && <th>Person</th>}<th>Zeitraum</th><th>Kostenstelle</th><th>Status</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>
      <td><button className="text-button" onClick={() => onOpen(row.id)}>{row.destination}</button></td>
      {inbox && <td>{row.employee_name}</td>}
      <td>{dateLabel(row.start_at)} – {dateLabel(row.end_at)}</td><td>{row.cost_center}</td>
      <td><StatusTag status={row.status} /></td>
    </tr>)}</tbody>
  </table></div>;
}

function datesBetween(start: string, end: string) {
  if (!start || !end) return [];
  const current = new Date(start.slice(0, 10) + 'T00:00:00Z');
  const last = new Date(end.slice(0, 10) + 'T00:00:00Z');
  if (end.slice(11) === '00:00') last.setUTCDate(last.getUTCDate() - 1);
  const days: string[] = [];
  while (current <= last && days.length < 31) {
    days.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return days;
}

export function TripForm({ claim, centers, user, onSaved, onCancel }: {
  claim?: Claim; centers: Center[]; user: Account; onSaved: (claim: Claim) => void; onCancel: () => void;
}) {
  const [start, setStart] = useState(claim ? timeInput(claim.start_at) : '');
  const [end, setEnd] = useState(claim ? timeInput(claim.end_at) : '');
  const [meals, setMeals] = useState<Record<string, Meal>>(claim?.meals ?? {});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const days = datesBetween(start, end);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const content = {
        start_at: berlinIso(start), end_at: berlinIso(end), destination: form.get('destination'),
        purpose: form.get('purpose'), cost_center: form.get('cost_center'), overnight: form.has('overnight'),
        meals: Object.fromEntries(days.filter((day) => meals[day]).map((day) => [day, meals[day]])),
      };
      onSaved(await api<Claim>(claim ? '/claims/' + claim.id : '/claims', claim ? 'PUT' : 'POST', content));
    } catch (failure) {
      setError(showError(failure));
    } finally {
      setBusy(false);
    }
  }

  return <form className="form" onSubmit={save}>
    <div className="form-grid">
      <label>Reiseziel<input name="destination" maxLength={200} defaultValue={claim?.destination} required /></label>
      <label>Kostenstelle<select name="cost_center" defaultValue={claim?.cost_center ?? user.cost_center} required>
        <option value="">Auswählen</option>{centers.filter((center) => center.active || center.code === claim?.cost_center)
          .map((center) => <option key={center.code} value={center.code}>{center.code} · {center.name}</option>)}
      </select></label>
      <label>Beginn (deutsche Zeit)<input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} required /></label>
      <label>Ende (deutsche Zeit)<input type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} required /></label>
    </div>
    <label>Anlass<textarea name="purpose" minLength={3} maxLength={200} defaultValue={claim?.purpose} required /></label>
    <label className="check"><input name="overnight" type="checkbox" defaultChecked={claim?.overnight} /> Reise mit Übernachtung</label>
    {days.length > 0 && <details><summary>Gestellte Mahlzeiten erfassen</summary>
      <div className="table-wrap"><table><thead><tr><th>Tag</th><th>Frühstück</th><th>Mittagessen</th><th>Abendessen</th></tr></thead>
        <tbody>{days.map((day) => <tr key={day}><td>{dateLabel(day)}</td>
          {(['breakfast', 'lunch', 'dinner'] as const).map((kind, index) => <td key={kind}>
            <input type="checkbox" aria-label={['Frühstück', 'Mittagessen', 'Abendessen'][index] + ' am ' + dateLabel(day)}
              checked={meals[day]?.[kind] ?? false} onChange={(event) => {
                const checked = event.target.checked;
                setMeals((previous) => ({
                  ...previous, [day]: { ...(previous[day] ?? { breakfast: false, lunch: false, dinner: false }), [kind]: checked },
                }));
              }} />
          </td>)}</tr>)}</tbody></table></div>
    </details>}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions"><button disabled={busy} className="primary">{claim ? 'Änderungen speichern' : 'Reise anlegen'}</button>
      <button className="secondary" type="button" onClick={onCancel}>Abbrechen</button></div>
  </form>;
}

function ReceiptForm({ claim, receipt, onSaved, onCancel }: {
  claim: Claim; receipt?: Receipt; onSaved: (claim: Claim) => void; onCancel: () => void;
}) {
  const [category, setCategory] = useState(receipt?.category ?? 'transport');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const transfer = new FormData();
    setError('');
    setBusy(true);
    try {
      transfer.set('metadata', JSON.stringify({
        receipt_date: form.get('receipt_date'), category, gross_cents: cents(form.get('gross')),
        vat_rate: Number(form.get('vat_rate')), is_ticket: category === 'transport' && form.has('is_ticket'),
      }));
      const file = form.get('file');
      if (file instanceof File && file.size) transfer.set('file', file);
      const path = '/claims/' + claim.id + '/receipts' + (receipt ? '/' + receipt.id : '');
      onSaved(await api<Claim>(path, receipt ? 'PUT' : 'POST', transfer));
    } catch (failure) {
      setError(showError(failure));
    } finally {
      setBusy(false);
    }
  }

  return <form className="form inner-form" onSubmit={save}>
    <div className="form-grid">
      <label>Belegdatum<input name="receipt_date" type="date" defaultValue={receipt?.receipt_date ?? timeInput(claim.start_at).slice(0, 10)} required /></label>
      <label>Kategorie<select value={category} onChange={(event) => setCategory(event.target.value as Receipt['category'])}>
        <option value="transport">Fahrtkosten</option><option value="lodging">Übernachtung</option><option value="other">Sonstiges</option>
      </select></label>
      <label>Bruttobetrag in Euro<input name="gross" inputMode="decimal" defaultValue={receipt ? (receipt.gross_cents / 100).toFixed(2) : ''} required /></label>
      <label>Mehrwertsteuer<select name="vat_rate" defaultValue={receipt?.vat_rate ?? 19}>
        <option value="0">0 %</option><option value="7">7 %</option><option value="19">19 %</option>
      </select></label>
    </div>
    {category === 'transport' && <label className="check"><input name="is_ticket" type="checkbox" defaultChecked={receipt?.is_ticket} /> Fahrkarte</label>}
    <label>{receipt ? 'Datei ersetzen (optional)' : 'Belegdatei (PDF, JPG oder PNG, bis 5 MB)'}
      <input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" required={!receipt} /></label>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button className="primary" disabled={busy}>Beleg speichern</button>
      <button className="secondary" type="button" onClick={onCancel}>Abbrechen</button></div>
  </form>;
}

export function ClaimDetail({ claim, centers, user, onChange }: {
  claim: Claim; centers: Center[]; user: Account; onChange: (claim: Claim) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [receiptEdit, setReceiptEdit] = useState<Receipt | 'new' | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const own = claim.employee_id === user.id;
  const editable = own && (claim.status === 'draft' || claim.status === 'rejected');
  const approving = !own && claim.status === 'submitted';
  const releasing = !own && claim.status === 'approved' && user.role === 'accounting';
  const allowance = claim.allowances.reduce((sum, day) => sum + (day.cents ?? 0), 0);
  const gross = claim.receipts.reduce((sum, receipt) => sum + receipt.gross_cents, 0);
  const missingRate = claim.allowances.some((day) => day.missing_rate);

  async function mutate(path: string, method: string, body?: unknown) {
    setError('');
    setBusy(true);
    try {
      onChange(await api<Claim>('/claims/' + claim.id + path, method, body));
      setReason('');
    } catch (failure) {
      setError(showError(failure));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <section className="card">
      <div className="card-head"><h2>Reisedaten</h2><StatusTag status={claim.status} /></div>
      {editing ? <TripForm claim={claim} centers={centers} user={user} onCancel={() => setEditing(false)}
        onSaved={(updated) => { onChange(updated); setEditing(false); }} /> :
        <><dl className="facts">
          <div><dt>Person</dt><dd>{claim.employee_name}</dd></div>
          <div><dt>Kostenstelle</dt><dd>{claim.cost_center}</dd></div>
          <div><dt>Reisebeginn</dt><dd>{timeLabel(claim.start_at)}</dd></div>
          <div><dt>Reiseende</dt><dd>{timeLabel(claim.end_at)}</dd></div>
          <div><dt>Anlass</dt><dd>{claim.purpose}</dd></div>
          <div><dt>Übernachtung</dt><dd>{claim.overnight ? 'Ja' : 'Nein'}</dd></div>
        </dl>{editable && <button className="secondary" onClick={() => setEditing(true)}>Reisedaten bearbeiten</button>}</>}
    </section>
    <section className="card">
      <div className="card-head"><h2>Belege</h2>
        {editable && !receiptEdit && <button className="secondary" onClick={() => setReceiptEdit('new')}>Beleg hinzufügen</button>}</div>
      {!!claim.receipts.length && <div className="table-wrap"><table><thead>
        <tr><th>Datei</th><th>Datum</th><th>Kategorie</th><th>Brutto</th><th>Netto</th><th>MwSt.</th>{editable && <th>Bearbeitung</th>}</tr>
      </thead><tbody>{claim.receipts.map((receipt) => <tr key={receipt.id}>
        <td><a href={'/api/claims/' + claim.id + '/receipts/' + receipt.id + '/file'}>{receipt.filename}</a></td>
        <td>{dateLabel(receipt.receipt_date)}</td><td>{categoryText[receipt.category]}</td>
        <td>{money(receipt.gross_cents)}</td><td>{money(receipt.net_cents)}</td><td>{money(receipt.vat_cents)} ({receipt.vat_rate} %)</td>
        {editable && <td className="actions"><button className="text-button" onClick={() => setReceiptEdit(receipt)}>Bearbeiten</button>
          <button className="text-button danger" disabled={busy} onClick={() => {
            if (window.confirm('Diesen Beleg entfernen?')) void mutate('/receipts/' + receipt.id, 'DELETE');
          }}>Entfernen</button></td>}
      </tr>)}</tbody></table></div>}
      {!claim.receipts.length && !receiptEdit && <p className="muted">Für diese Reise liegen noch keine Belege vor.</p>}
      {receiptEdit && <ReceiptForm key={receiptEdit === 'new' ? 'new' : receiptEdit.id} claim={claim}
        receipt={receiptEdit === 'new' ? undefined : receiptEdit} onCancel={() => setReceiptEdit(null)}
        onSaved={(updated) => { onChange(updated); setReceiptEdit(null); }} />}
    </section>
    <section className="card">
      <div className="card-head"><h2>Verpflegung und Gesamtkosten</h2>
        <strong className="total">{missingRate ? 'Noch nicht vollständig' : money(gross + allowance)}</strong></div>
      {claim.allowances.length > 0 ? <div className="table-wrap"><table>
        <thead><tr><th>Reisetag</th><th>Satz</th><th>Pauschale nach Kürzung</th></tr></thead>
        <tbody>{claim.allowances.map((day) => <tr key={day.day}><td>{dateLabel(day.day)}</td>
          <td>{day.tier === 'full' ? 'Voller Satz' : 'Teilsatz'}</td>
          <td>{day.cents === null ? 'Gültiger Satz fehlt' : money(day.cents)}</td></tr>)}</tbody>
      </table></div> : <p className="muted">Für den Zeitraum fällt keine Verpflegungspauschale an.</p>}
    </section>
    <section className="card">
      <h2>Verlauf</h2>
      <ul className="timeline">{claim.history.map((entry) => <li key={entry.id}>
        <span><strong>{statusText[entry.to_status]}</strong> · {entry.actor_name ?? 'Gelöschtes Konto'} · {timeLabel(entry.changed_at)}</span>
        {entry.reason && <span>{entry.reason}</span>}
      </li>)}</ul>
      {error && <p role="alert" className="error">{error}</p>}
      {editable && <button className="primary" disabled={busy || missingRate}
        onClick={() => void mutate('/transitions', 'POST', { status: 'submitted' })}>Abrechnung einreichen</button>}
      {(approving || releasing) && <div className="form">
        <label>Begründung für Zurückweisung<textarea value={reason} maxLength={1000} onChange={(event) => setReason(event.target.value)} /></label>
        <div className="actions"><button className="primary" disabled={busy} onClick={() => void mutate('/transitions', 'POST', {
          status: approving ? 'approved' : 'released',
        })}>{approving ? 'Genehmigen' : 'Zur Auszahlung freigeben'}</button>
          <button className="secondary" disabled={busy || !reason.trim()} onClick={() => void mutate('/transitions', 'POST', {
            status: 'rejected', reason,
          })}>Zurückweisen</button></div>
      </div>}
    </section>
  </>;
}
