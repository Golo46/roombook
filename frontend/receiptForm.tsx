// Formular „Beleg erfassen/ändern“ (aus claims.tsx ausgelagert, B-002 #41). Verhalten unverändert.
import { useEffect, useState, type FormEvent } from 'react';
import { confirmDiscard, focusFirstField, useTrackedForm } from './forms';
import { api, cents, claimMutation, timeInput, type Claim, type Receipt } from './api';

/** Baut die Multipart-Anfrage: Belegangaben als JSON, Datei nur wenn ausgewählt. */
function receiptTransfer(form: FormData, category: Receipt['category']) {
  const transfer = new FormData();
  transfer.set('metadata', JSON.stringify({
    receipt_date: form.get('receipt_date'), category, gross_cents: cents(form.get('gross')),
    vat_rate: Number(form.get('vat_rate')), is_ticket: category === 'transport' && form.has('is_ticket'),
  }));
  const file = form.get('file');
  if (file instanceof File && file.size) transfer.set('file', file);
  return transfer;
}

export function ReceiptForm({ claim, receipt, onSaved, onCancel }: {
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
    setError('');
    setBusy(true);
    try {
      const transfer = receiptTransfer(form, category);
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
