// Formular „Dienstreise anlegen/bearbeiten“ (aus claims.tsx ausgelagert, B-002 #41).
// Zerlegt in Zeitfeld mit Sommer-/Winterzeit-Auswahl, Mahlzeitentabelle und das eigentliche Formular.
// Verhalten und angezeigte Texte sind unverändert.
import { useEffect, useState, type FormEvent } from 'react';
import { datesBetween } from './claimRules';
import { confirmDiscard, focusFirstField, useTrackedForm } from './forms';
import {
  api, berlinIso, berlinTimeOptions, berlinWallTime, claimMutation, dateLabel, timeInput,
  type Account, type Center, type Claim, type Meal,
} from './api';

type TimeOption = { value: string; label: string };

/** Welche Zeitvariante zur gespeicherten Zeit passt (für den Hinweis „Gespeicherte Zeit beibehalten“). */
function storedVariant(options: TimeOption[], original: string) {
  const minute = Math.floor(Date.parse(original) / 60_000);
  return options.find(option => Math.floor(Date.parse(option.value) / 60_000) === minute);
}

function OffsetSelect({ label, name, options, selected, originalMatches, original, onSelect }: {
  label: string; name: string; options: TimeOption[]; selected: string; originalMatches: boolean; original?: string;
  onSelect: (value: string) => void;
}) {
  const displayed = originalMatches ? storedVariant(options, original!) : undefined;
  const keep = 'Gespeicherte Zeit beibehalten' + (displayed ? ' (' + displayed.label + ')' : '');
  return <label>{label.startsWith('Beginn') ? 'Zeitumstellung beim Beginn' : 'Zeitumstellung beim Ende'}
    <select name={name + '_offset'} value={selected} onChange={(event) => onSelect(event.target.value)} required={!originalMatches}>
      <option value="">{originalMatches ? keep : 'Zeitvariante auswählen'}</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>;
}

function BerlinTimeField({ label, name, local, selected, original, onChange, onSelect }: {
  label: string; name: string; local: string; selected: string; original?: string;
  onChange: (value: string) => void; onSelect: (value: string) => void;
}) {
  const options = berlinTimeOptions(local);
  const originalMatches = Boolean(original && timeInput(original) === local);
  const error = local && options.length === 0 && !originalMatches;
  return <div>
    <label>{label}<input name={name} type="datetime-local" value={local} required
      aria-invalid={error || undefined} aria-describedby={error ? name + '-time-error' : undefined}
      onChange={(event) => onChange(event.target.value)} /></label>
    {error && <p id={name + '-time-error'} className="error">Diese Uhrzeit existiert in Europe/Berlin nicht. Wähle eine andere Uhrzeit.</p>}
    {options.length > 1 && <OffsetSelect label={label} name={name} options={options} selected={selected}
      originalMatches={originalMatches} original={original} onSelect={onSelect} />}
  </div>;
}

const mealKinds = ['breakfast', 'lunch', 'dinner'] as const;
const mealLabels = ['Frühstück', 'Mittagessen', 'Abendessen'];
const noMeals: Meal = { breakfast: false, lunch: false, dinner: false };

function MealTable({ days, meals, onToggle }: {
  days: string[]; meals: Record<string, Meal>; onToggle: (day: string, kind: keyof Meal, checked: boolean) => void;
}) {
  return <details><summary>Gestellte Mahlzeiten erfassen</summary>
    <div className="table-wrap"><table><thead><tr><th>Tag</th><th>Frühstück</th><th>Mittagessen</th><th>Abendessen</th></tr></thead>
      <tbody>{days.map((day) => <tr key={day}><td>{dateLabel(day)}</td>
        {mealKinds.map((kind, index) => <td key={kind}>
          <input type="checkbox" name={day + '-' + kind} aria-label={mealLabels[index] + ' am ' + dateLabel(day)}
            checked={meals[day]?.[kind] ?? false} onChange={(event) => onToggle(day, kind, event.target.checked)} />
        </td>)}</tr>)}</tbody></table></div>
  </details>;
}

/** Ende für die Tagesberechnung: gespeichertes Ende sekundengenau, solange die Uhrzeit unverändert ist. */
function calendarEndOf(claim: Claim | undefined, end: string, endOffset: string) {
  return claim && !endOffset && timeInput(claim.end_at) === end ? berlinWallTime(claim.end_at) : end;
}

function tripRequest(claim: Claim | undefined) {
  return claim
    ? { path: claimMutation('/claims/' + claim.id, claim.revision), method: 'PUT' }
    : { path: '/claims', method: 'POST' };
}

function submitLabel(busy: boolean, claim?: Claim) {
  if (busy) return 'Speichert …';
  return claim ? 'Änderungen speichern' : 'Reise anlegen';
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
  const days = datesBetween(start, calendarEndOf(claim, end, endOffset));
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
      const { path, method } = tripRequest(claim);
      const updated = await api<Claim>(path, method, content);
      saved();
      onSaved(updated);
    } catch (failure) {
      setError(showFailure(failure));
    } finally {
      finish(); setBusy(false);
    }
  }

  function toggleMeal(day: string, kind: keyof Meal, checked: boolean) {
    setMeals((previous) => ({ ...previous, [day]: { ...(previous[day] ?? noMeals), [kind]: checked } }));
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
    {days.length > 0 && <MealTable days={days} meals={meals} onToggle={toggleMeal} />}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions"><button disabled={busy} className="primary">{submitLabel(busy, claim)}</button>
      <button className="secondary" type="button" disabled={busy}
        onClick={() => {
          if (!confirmDiscard(formRef.current)) return;
          saved(); onCancel();
        }}>Abbrechen</button></div>
  </form>;
}
