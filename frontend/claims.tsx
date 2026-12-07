import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { confirmDiscard, focusFirstField, useTrackedForm } from './forms';
import {
  api, berlinIso, berlinTimeOptions, berlinWallTime, categoryText, cents, claimMutation, dateLabel, money, showError, statusText, timeInput, timeLabel,
  type Account, type Center, type Claim, type Meal, type Receipt, type Status, type Summary,
} from './api';

export function StatusTag({ status }: { status: Status }) {
  return <span className={'status status-' + status}>{statusText[status]}</span>;
}

export function ClaimsTable({ rows, onOpen, inbox, filtered, detailPath }: {
  rows: Summary[]; onOpen: (event: MouseEvent<HTMLAnchorElement>, id: string) => void;
  inbox: boolean; filtered: boolean; detailPath: (id: string) => string;
}) {
  if (!rows.length) return <p className="empty">{filtered ? 'Keine Abrechnungen entsprechen diesen Filtern.'
    : inbox ? 'In diesem Postfach sind keine Abrechnungen.' : 'Du hast noch keine Dienstreise erfasst.'}</p>;
  return <div className="table-wrap"><table>
    <thead><tr><th>Reiseziel</th>{inbox && <th>Person</th>}<th>Zeitraum</th><th>Kostenstelle</th><th>Status</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>
      <td><a href={detailPath(row.id)} onClick={(event) => onOpen(event, row.id)}>{row.destination}</a></td>
      {inbox && <td>{row.employee_name}</td>}
      <td><span className="numeric">{dateLabel(row.start_at)}</span> – <span className="numeric">{dateLabel(row.end_at)}</span></td><td>{row.cost_center}</td>
      <td><StatusTag status={row.status} /></td>
    </tr>)}</tbody>
  </table></div>;
}

function datesBetween(start: string, end: string) {
  if (!start || !end) return [];
  const current = new Date(start.slice(0, 10) + 'T00:00:00Z');
  const last = new Date(end.slice(0, 10) + 'T00:00:00Z');
  if (/^00:00(?::00(?:\.0+)?)?$/.test(end.slice(11))) last.setUTCDate(last.getUTCDate() - 1);
  const days: string[] = [];
  while (current <= last && days.length < 31) {
    days.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return days;
}

function BerlinTimeField({ label, name, local, selected, original, onChange, onSelect }: {
  label: string; name: string; local: string; selected: string; original?: string;
  onChange: (value: string) => void; onSelect: (value: string) => void;
}) {
  const options = berlinTimeOptions(local);
  const originalMatches = Boolean(original && timeInput(original) === local);
  const displayed = originalMatches
    ? options.find(option => Math.floor(Date.parse(option.value) / 60_000) === Math.floor(Date.parse(original!) / 60_000))
    : undefined;
  const error = local && options.length === 0 && !originalMatches;
  return <div>
    <label>{label}<input name={name} type="datetime-local" value={local} required
      aria-invalid={error || undefined} aria-describedby={error ? name + '-time-error' : undefined}
      onChange={(event) => onChange(event.target.value)} /></label>
    {error && <p id={name + '-time-error'} className="error">Diese Uhrzeit existiert in Europe/Berlin nicht. Wähle eine andere Uhrzeit.</p>}
    {options.length > 1 && <label>{label.startsWith('Beginn') ? 'Zeitumstellung beim Beginn' : 'Zeitumstellung beim Ende'}
      <select name={name + '_offset'} value={selected} onChange={(event) => onSelect(event.target.value)} required={!originalMatches}>
        <option value="">{originalMatches ? 'Gespeicherte Zeit beibehalten' + (displayed ? ' (' + displayed.label + ')' : '') : 'Zeitvariante auswählen'}</option>
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>}
  </div>;
}

export function TripForm({ claim, centers, user, onSaved, onCancel }: {
  claim?: Claim; centers: Center[]; user: Account; onSaved: (claim: Claim) => void; onCancel: () => void;
}) {
  const [start, setStart] = useState(claim ? timeInput(claim.start_at) : '');
  const [end, setEnd] = useState(claim ? timeInput(claim.end_at) : '');
  const [startOffset, setStartOffset] = useState('');
  const [endOffset, setEndOffset] = useState('');
  const [meals, setMeals] = useState<Record<string, Meal>>(claim?.meals ?? {});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { formRef, updateDirty, saved, begin, finish, showFailure } = useTrackedForm();
  const calendarEnd = claim && !endOffset && timeInput(claim.end_at) === end ? berlinWallTime(claim.end_at) : end;
  const days = datesBetween(start, calendarEnd);
  useEffect(() => { focusFirstField(formRef.current); }, [formRef]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!begin()) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const content = {
        start_at: berlinIso(start, startOffset, claim?.start_at),
        end_at: berlinIso(end, endOffset, claim?.end_at), destination: form.get('destination'),
        purpose: form.get('purpose'), cost_center: form.get('cost_center'), overnight: form.has('overnight'),
        meals: Object.fromEntries(days.filter((day) => meals[day]).map((day) => [day, meals[day]])),
      };
      const path = claim ? claimMutation('/claims/' + claim.id, claim.revision) : '/claims';
      const updated = await api<Claim>(path, claim ? 'PUT' : 'POST', content);
      saved();
      onSaved(updated);
    } catch (failure) {
      setError(showFailure(failure));
    } finally {
      finish(); setBusy(false);
    }
  }

  return <form className="form" ref={formRef} onChange={updateDirty} onSubmit={save}>
    <div className="form-grid">
      <label>Reiseziel<input name="destination" maxLength={200} defaultValue={claim?.destination} required /></label>
      <label>Kostenstelle<select name="cost_center" defaultValue={claim?.cost_center ?? user.cost_center} required>
        <option value="">Auswählen</option>{centers.filter((center) => center.active || center.code === claim?.cost_center)
          .map((center) => <option key={center.code} value={center.code}>{center.code} · {center.name}</option>)}
      </select></label>
      <BerlinTimeField label="Beginn (deutsche Zeit)" name="start_at" local={start} selected={startOffset}
        original={claim?.start_at} onChange={(value) => { setStart(value); setStartOffset(''); }} onSelect={setStartOffset} />
      <BerlinTimeField label="Ende (deutsche Zeit)" name="end_at" local={end} selected={endOffset}
        original={claim?.end_at} onChange={(value) => { setEnd(value); setEndOffset(''); }} onSelect={setEndOffset} />
    </div>
    <label>Anlass<textarea name="purpose" minLength={3} maxLength={200} defaultValue={claim?.purpose} required /></label>
    <label className="check"><input name="overnight" type="checkbox" defaultChecked={claim?.overnight} /> Reise mit Übernachtung</label>
    {days.length > 0 && <details><summary>Gestellte Mahlzeiten erfassen</summary>
      <div className="table-wrap"><table><thead><tr><th>Tag</th><th>Frühstück</th><th>Mittagessen</th><th>Abendessen</th></tr></thead>
        <tbody>{days.map((day) => <tr key={day}><td>{dateLabel(day)}</td>
          {(['breakfast', 'lunch', 'dinner'] as const).map((kind, index) => <td key={kind}>
            <input type="checkbox" name={day + '-' + kind} aria-label={['Frühstück', 'Mittagessen', 'Abendessen'][index] + ' am ' + dateLabel(day)}
              checked={meals[day]?.[kind] ?? false} onChange={(event) => {
                const checked = event.target.checked;
                setMeals((previous) => ({
                  ...previous, [day]: { ...(previous[day] ?? { breakfast: false, lunch: false, dinner: false }), [kind]: checked },
                }));
              }} />
          </td>)}</tr>)}</tbody></table></div>
    </details>}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions"><button disabled={busy} className="primary">
      {busy ? 'Speichert …' : claim ? 'Änderungen speichern' : 'Reise anlegen'}</button>
      <button className="secondary" type="button" disabled={busy}
        onClick={() => {
          if (!confirmDiscard(formRef.current)) return;
          saved(); onCancel();
        }}>Abbrechen</button></div>
  </form>;
}

function ReceiptForm({ claim, receipt, onSaved, onCancel }: {
  claim: Claim; receipt?: Receipt; onSaved: (claim: Claim) => void; onCancel: () => void;
}) {
  const [category, setCategory] = useState(receipt?.category ?? 'transport');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { formRef, updateDirty, saved, begin, finish, showFailure } = useTrackedForm();
  useEffect(() => { focusFirstField(formRef.current); }, [formRef]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!begin()) return;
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
      const updated = await api<Claim>(claimMutation(path, claim.revision), receipt ? 'PUT' : 'POST', transfer);
      saved();
      onSaved(updated);
    } catch (failure) {
      setError(showFailure(failure));
    } finally {
      finish(); setBusy(false);
    }
  }

  return <form className="form inner-form" ref={formRef} onChange={updateDirty} onSubmit={save}>
    <div className="form-grid">
      <label>Belegdatum<input name="receipt_date" type="date" defaultValue={receipt?.receipt_date ?? timeInput(claim.start_at).slice(0, 10)} required /></label>
      <label>Kategorie<select name="category" value={category} onChange={(event) => setCategory(event.target.value as Receipt['category'])}>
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
      <button className="secondary" type="button" disabled={busy}
        onClick={() => { if (confirmDiscard(formRef.current)) onCancel(); }}>Abbrechen</button></div>
  </form>;
}

export function ClaimDetail({ claim, centers, user, onChange }: {
  claim: Claim; centers: Center[]; user: Account; onChange: (claim: Claim) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [tripSaved, setTripSaved] = useState(false);
  const [receiptEdit, setReceiptEdit] = useState<Receipt | 'new' | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const mutationPending = useRef(false);
  const editorTrigger = useRef<HTMLButtonElement>(null);
  const own = claim.employee_id === user.id;
  const editable = own && (claim.status === 'draft' || claim.status === 'rejected');
  const approving = !own && claim.status === 'submitted';
  const releasing = !own && claim.status === 'approved' && user.role === 'accounting';
  const allowance = claim.allowances.reduce((sum, day) => sum + (day.cents ?? 0), 0);
  const gross = claim.receipts.reduce((sum, receipt) => sum + receipt.gross_cents, 0);
  const missingRate = claim.allowances.some((day) => day.missing_rate);
  const editorOpen = editing || receiptEdit !== null;
  useEffect(() => {
    if (!editable) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [editable]);
  const submissionBlockers = [
    editorOpen && 'Speichere oder verwirf zuerst die geöffnete Bearbeitung.',
    Date.parse(claim.end_at) > now.valueOf() && ('Einreichung möglich ab ' + timeLabel(claim.end_at) + ' Uhr.'),
    claim.submission_deadline_local && berlinWallTime(now) > claim.submission_deadline_local &&
      'Die Einreichungsfrist für diese Reise ist bereits abgelaufen.',
    missingRate && 'Für den Reisezeitraum fehlt ein gültiger Pauschalensatz. Bitte wende dich an die Buchhaltung.',
  ].filter(Boolean);

  async function mutate(path: string, method: string, body?: unknown) {
    if (mutationPending.current || (editable && editorOpen)) return;
    mutationPending.current = true;
    setError('');
    setBusy(true);
    try {
      onChange(await api<Claim>(claimMutation('/claims/' + claim.id + path, claim.revision), method, body));
      setReason('');
    } catch (failure) {
      setError(showError(failure));
    } finally {
      mutationPending.current = false; setBusy(false);
    }
  }

  return <>
    <section className="card">
      <div className="card-head"><h2>Reisedaten</h2><StatusTag status={claim.status} /></div>
      {tripSaved && <p className="notice" role="status">Änderungen erfolgreich gespeichert.</p>}
      {editing ? <TripForm claim={claim} centers={centers} user={user} onCancel={() => {
        setEditing(false);
        window.requestAnimationFrame(() => document.getElementById('edit-trip')?.focus());
      }}
        onSaved={(updated) => {
          onChange(updated); setEditing(false); setTripSaved(true);
          window.requestAnimationFrame(() => document.getElementById('edit-trip')?.focus());
        }} /> :
        <><dl className="facts">
          <div><dt>Person</dt><dd>{claim.employee_name}</dd></div>
          <div><dt>Kostenstelle</dt><dd>{claim.cost_center}</dd></div>
          <div><dt>Reisebeginn</dt><dd>{timeLabel(claim.start_at)}</dd></div>
          <div><dt>Reiseende</dt><dd>{timeLabel(claim.end_at)}</dd></div>
          <div><dt>Anlass</dt><dd>{claim.purpose}</dd></div>
          <div><dt>Übernachtung</dt><dd>{claim.overnight ? 'Ja' : 'Nein'}</dd></div>
        </dl>{editable && <button id="edit-trip" className="secondary" disabled={busy || editorOpen}
          onClick={() => { setTripSaved(false); setEditing(true); }}>Reisedaten bearbeiten</button>}</>}
    </section>
    <section className="card">
      <div className="card-head"><h2>Belege</h2>
        {editable && <button className="secondary" disabled={busy || editorOpen} onClick={(event) => {
          editorTrigger.current = event.currentTarget; setReceiptEdit('new');
        }}>Beleg hinzufügen</button>}</div>
      {!!claim.receipts.length && <div className="table-wrap"><table><thead>
        <tr><th>Datei</th><th>Datum</th><th>Kategorie</th><th>Brutto</th><th>Netto</th><th>MwSt.</th>{editable && <th>Bearbeitung</th>}</tr>
      </thead><tbody>{claim.receipts.map((receipt) => <tr key={receipt.id}>
        <td><a href={'/api/claims/' + claim.id + '/receipts/' + receipt.id + '/file'}>{receipt.filename}</a></td>
        <td className="numeric">{dateLabel(receipt.receipt_date)}</td><td>{categoryText[receipt.category]}</td>
        <td className="numeric">{money(receipt.gross_cents)}</td><td className="numeric">{money(receipt.net_cents)}</td>
        <td className="numeric">{money(receipt.vat_cents)} ({receipt.vat_rate} %)</td>
        {editable && <td><div className="actions"><button className="text-button" disabled={busy || editorOpen} onClick={(event) => {
          editorTrigger.current = event.currentTarget; setReceiptEdit(receipt);
        }}>Bearbeiten</button>
          <button className="text-button danger" disabled={busy || editorOpen} onClick={() => {
            if (window.confirm('Diesen Beleg entfernen?')) void mutate('/receipts/' + receipt.id, 'DELETE');
          }}>Entfernen</button></div></td>}
      </tr>)}</tbody></table></div>}
      {!claim.receipts.length && !receiptEdit && <p className="muted">Für diese Reise liegen noch keine Belege vor.</p>}
      {receiptEdit && <ReceiptForm key={receiptEdit === 'new' ? 'new' : receiptEdit.id} claim={claim}
        receipt={receiptEdit === 'new' ? undefined : receiptEdit} onCancel={() => {
          setReceiptEdit(null); window.requestAnimationFrame(() => editorTrigger.current?.focus());
        }}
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
      {editable && <>
        {submissionBlockers.length > 0 && <p className="notice" id="submission-blockers" role="status">{submissionBlockers.join(' ')}</p>}
        <button className="primary" disabled={busy || submissionBlockers.length > 0}
          aria-describedby={submissionBlockers.length ? 'submission-blockers' : undefined}
          onClick={() => void mutate('/transitions', 'POST', { status: 'submitted' })}>Abrechnung einreichen</button>
      </>}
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
