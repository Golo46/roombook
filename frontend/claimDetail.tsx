// Detailansicht einer Abrechnung (aus claims.tsx ausgelagert und zerlegt, B-002 #41).
// Aufbau: ClaimDetail hält den Zustand (was ist gerade geöffnet, läuft eine Aktion?) und gibt ihn an vier
// Abschnitte weiter: Reisedaten, Belege, Verpflegung/Gesamtkosten, Verlauf mit Aktionen.
// Die Regeln, wer was darf, stehen in claimRules.ts (claimRights, submissionBlockers) – mit node:test geprüft.
import { useEffect, useRef, useState, type MouseEvent, type MutableRefObject, type ReactNode } from 'react';
import {
  api, categoryText, claimMutation, dateLabel, money, showError, statusText, timeLabel,
  type Account, type Center, type Claim, type Receipt,
} from './api';
import { claimRights, submissionBlockers } from './claimRules';
import { StatusTag } from './claims';
import { ReceiptForm } from './receiptForm';
import { TripForm } from './tripForm';

type Mutate = (path: string, method: string, body?: unknown) => Promise<void>;
type ReceiptEdit = Receipt | 'new' | null;

/** Aktuelle Uhrzeit, sekündlich aktualisiert, solange die Abrechnung bearbeitbar ist (für die Einreichungsfrist). */
function useTicker(active: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
}

/** Statuswechsel und Beleg löschen: höchstens eine Anfrage gleichzeitig, Fehler als Meldung. */
function useClaimMutation(claim: Claim, blocked: boolean, onChange: (claim: Claim) => void, onDone: () => void) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const mutate: Mutate = async (path, method, body) => {
    if (pending.current || blocked) return;
    pending.current = true;
    setError('');
    setBusy(true);
    try {
      onChange(await api<Claim>(claimMutation('/claims/' + claim.id + path, claim.revision), method, body));
      onDone();
    } catch (failure) {
      setError(showError(failure));
    } finally {
      pending.current = false; setBusy(false);
    }
  };
  return { error, busy, mutate };
}

function focusTripButton() {
  window.requestAnimationFrame(() => document.getElementById('edit-trip')?.focus());
}

function TripFacts({ claim }: { claim: Claim }) {
  return <dl className="facts">
    <div><dt>Person</dt><dd>{claim.employee_name}</dd></div>
    <div><dt>Kostenstelle</dt><dd>{claim.cost_center}</dd></div>
    <div><dt>Reisebeginn</dt><dd>{timeLabel(claim.start_at)}</dd></div>
    <div><dt>Reiseende</dt><dd>{timeLabel(claim.end_at)}</dd></div>
    <div><dt>Anlass</dt><dd>{claim.purpose}</dd></div>
    <div><dt>Übernachtung</dt><dd>{claim.overnight ? 'Ja' : 'Nein'}</dd></div>
  </dl>;
}

function TripSection({ claim, centers, user, editable, locked, editing, setEditing, onChange }: {
  claim: Claim; centers: Center[]; user: Account; editable: boolean; locked: boolean;
  editing: boolean; setEditing: (editing: boolean) => void; onChange: (claim: Claim) => void;
}) {
  const [tripSaved, setTripSaved] = useState(false);
  return <section className="card">
    <div className="card-head"><h2>Reisedaten</h2><StatusTag status={claim.status} /></div>
    {tripSaved && <p className="notice" role="status">Änderungen erfolgreich gespeichert.</p>}
    {editing ? <TripForm claim={claim} centers={centers} user={user} onCancel={() => {
      setEditing(false);
      focusTripButton();
    }}
      onSaved={(updated) => {
        onChange(updated); setEditing(false); setTripSaved(true);
        focusTripButton();
      }} /> :
      <><TripFacts claim={claim} />{editable && <button id="edit-trip" className="secondary" disabled={locked}
        onClick={() => { setTripSaved(false); setEditing(true); }}>Reisedaten bearbeiten</button>}</>}
  </section>;
}

function ReceiptRow({ claim, receipt, editable, locked, onEdit, mutate }: {
  claim: Claim; receipt: Receipt; editable: boolean; locked: boolean;
  onEdit: (event: MouseEvent<HTMLButtonElement>) => void; mutate: Mutate;
}) {
  return <tr>
    <td><a href={'/api/claims/' + claim.id + '/receipts/' + receipt.id + '/file'}>{receipt.filename}</a></td>
    <td className="numeric">{dateLabel(receipt.receipt_date)}</td><td>{categoryText[receipt.category]}</td>
    <td className="numeric">{money(receipt.gross_cents)}</td><td className="numeric">{money(receipt.net_cents)}</td>
    <td className="numeric">{money(receipt.vat_cents)} ({receipt.vat_rate} %)</td>
    {editable && <td><div className="actions"><button className="text-button" disabled={locked} onClick={onEdit}>Bearbeiten</button>
      <button className="text-button danger" disabled={locked} onClick={() => {
        if (window.confirm('Diesen Beleg entfernen?')) void mutate('/receipts/' + receipt.id, 'DELETE');
      }}>Entfernen</button></div></td>}
  </tr>;
}

function ReceiptsSection({ claim, editable, locked, receiptEdit, setReceiptEdit, trigger, mutate, onChange }: {
  claim: Claim; editable: boolean; locked: boolean; receiptEdit: ReceiptEdit;
  setReceiptEdit: (edit: ReceiptEdit) => void; trigger: MutableRefObject<HTMLButtonElement | null>;
  mutate: Mutate; onChange: (claim: Claim) => void;
}) {
  function open(event: MouseEvent<HTMLButtonElement>, edit: Receipt | 'new') {
    trigger.current = event.currentTarget; setReceiptEdit(edit);
  }
  return <section className="card">
    <div className="card-head"><h2>Belege</h2>
      {editable && <button className="secondary" disabled={locked} onClick={(event) => open(event, 'new')}>Beleg hinzufügen</button>}</div>
    {!!claim.receipts.length && <div className="table-wrap"><table><thead>
      <tr><th>Datei</th><th>Datum</th><th>Kategorie</th><th>Brutto</th><th>Netto</th><th>MwSt.</th>{editable && <th>Bearbeitung</th>}</tr>
    </thead><tbody>{claim.receipts.map((receipt) => <ReceiptRow key={receipt.id} claim={claim} receipt={receipt}
      editable={editable} locked={locked} onEdit={(event) => open(event, receipt)} mutate={mutate} />)}</tbody></table></div>}
    {!claim.receipts.length && !receiptEdit && <p className="muted">Für diese Reise liegen noch keine Belege vor.</p>}
    {receiptEdit && <ReceiptForm key={receiptEdit === 'new' ? 'new' : receiptEdit.id} claim={claim}
      receipt={receiptEdit === 'new' ? undefined : receiptEdit} onCancel={() => {
        setReceiptEdit(null); window.requestAnimationFrame(() => trigger.current?.focus());
      }}
      onSaved={(updated) => { onChange(updated); setReceiptEdit(null); }} />}
  </section>;
}

function AllowanceTable({ claim }: { claim: Claim }) {
  return <div className="table-wrap"><table>
    <thead><tr><th>Reisetag</th><th>Satz</th><th>Pauschale nach Kürzung</th></tr></thead>
    <tbody>{claim.allowances.map((day) => <tr key={day.day}><td>{dateLabel(day.day)}</td>
      <td>{day.tier === 'full' ? 'Voller Satz' : 'Teilsatz'}</td>
      <td>{day.cents === null ? 'Gültiger Satz fehlt' : money(day.cents)}</td></tr>)}</tbody>
  </table></div>;
}

function CostSection({ claim }: { claim: Claim }) {
  const allowance = claim.allowances.reduce((sum, day) => sum + (day.cents ?? 0), 0);
  const gross = claim.receipts.reduce((sum, receipt) => sum + receipt.gross_cents, 0);
  const missingRate = claim.allowances.some((day) => day.missing_rate);
  return <section className="card">
    <div className="card-head"><h2>Verpflegung und Gesamtkosten</h2>
      <strong className="total">{missingRate ? 'Noch nicht vollständig' : money(gross + allowance)}</strong></div>
    {claim.allowances.length > 0 ? <AllowanceTable claim={claim} />
      : <p className="muted">Für den Zeitraum fällt keine Verpflegungspauschale an.</p>}
  </section>;
}

function SubmitAction({ blockers, busy, mutate }: { blockers: string[]; busy: boolean; mutate: Mutate }) {
  return <>
    {blockers.length > 0 && <p className="notice" id="submission-blockers" role="status">{blockers.join(' ')}</p>}
    <button className="primary" disabled={busy || blockers.length > 0}
      aria-describedby={blockers.length ? 'submission-blockers' : undefined}
      onClick={() => void mutate('/transitions', 'POST', { status: 'submitted' })}>Abrechnung einreichen</button>
  </>;
}

function DecisionAction({ approving, busy, reason, setReason, mutate }: {
  approving: boolean; busy: boolean; reason: string; setReason: (reason: string) => void; mutate: Mutate;
}) {
  return <div className="form">
    <label>Begründung für Zurückweisung<textarea value={reason} maxLength={1000} onChange={(event) => setReason(event.target.value)} /></label>
    <div className="actions"><button className="primary" disabled={busy} onClick={() => void mutate('/transitions', 'POST', {
      status: approving ? 'approved' : 'released',
    })}>{approving ? 'Genehmigen' : 'Zur Auszahlung freigeben'}</button>
      <button className="secondary" disabled={busy || !reason.trim()} onClick={() => void mutate('/transitions', 'POST', {
        status: 'rejected', reason,
      })}>Zurückweisen</button></div>
  </div>;
}

function HistorySection({ claim, error, children }: { claim: Claim; error: string; children: ReactNode }) {
  return <section className="card">
    <h2>Verlauf</h2>
    <ul className="timeline">{claim.history.map((entry) => <li key={entry.id}>
      <span><strong>{statusText[entry.to_status]}</strong> · {entry.actor_name ?? 'Gelöschtes Konto'} · {timeLabel(entry.changed_at)}</span>
      {entry.reason && <span>{entry.reason}</span>}
    </li>)}</ul>
    {error && <p role="alert" className="error">{error}</p>}
    {children}
  </section>;
}

export function ClaimDetail({ claim, centers, user, onChange }: {
  claim: Claim; centers: Center[]; user: Account; onChange: (claim: Claim) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [receiptEdit, setReceiptEdit] = useState<ReceiptEdit>(null);
  const [reason, setReason] = useState('');
  const editorTrigger = useRef<HTMLButtonElement>(null);
  const { editable, approving, releasing } = claimRights(claim, user);
  const editorOpen = editing || receiptEdit !== null;
  const now = useTicker(editable);
  const { error, busy, mutate } = useClaimMutation(claim, editable && editorOpen, onChange, () => setReason(''));
  const locked = busy || editorOpen;

  return <>
    <TripSection claim={claim} centers={centers} user={user} editable={editable} locked={locked}
      editing={editing} setEditing={setEditing} onChange={onChange} />
    <ReceiptsSection claim={claim} editable={editable} locked={locked} receiptEdit={receiptEdit}
      setReceiptEdit={setReceiptEdit} trigger={editorTrigger} mutate={mutate} onChange={onChange} />
    <CostSection claim={claim} />
    <HistorySection claim={claim} error={error}>
      {editable && <SubmitAction blockers={submissionBlockers(claim, editorOpen, now)} busy={busy} mutate={mutate} />}
      {(approving || releasing) && <DecisionAction approving={approving} busy={busy} reason={reason}
        setReason={setReason} mutate={mutate} />}
    </HistorySection>
  </>;
}
