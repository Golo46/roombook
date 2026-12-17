// Tabellen und Formulare der Organisationsverwaltung (aus Organization in organization.tsx ausgelagert, B-002 #41).
// Reine Darstellung: Daten und Aktionen kommen als Props, der Zustand bleibt in Organization.
import type { FormEvent, MouseEvent, ReactNode } from 'react';
import { roleText, timeLabel, type AdminAccount, type Center, type Role } from './api';
import type { useTrackedForm } from './forms';

type TrackedForm = ReturnType<typeof useTrackedForm>;

function managerName(accounts: AdminAccount[], account: AdminAccount) {
  if (account.executive) return 'Geschäftsführung';
  return accounts.find((item) => item.id === account.manager_id)?.name ?? '–';
}

function AccountStatus({ account, now }: { account: AdminAccount; now: number }) {
  const locked = account.locked_until && Date.parse(account.locked_until) > now;
  return <td>{account.active ? 'Administrativ aktiv' : 'Administrativ deaktiviert'}
    {locked && <div className="muted">Anmeldung vorübergehend gesperrt bis {timeLabel(account.locked_until!)} Uhr</div>}</td>;
}

export function AccountTable({ accounts, now, onOpen }: {
  accounts: AdminAccount[]; now: number; onOpen: (event: MouseEvent<HTMLButtonElement>, account: AdminAccount) => void;
}) {
  return <div className="table-wrap"><table>
    <thead><tr><th>Name</th><th>Personalnummer</th><th>Rolle</th><th>Vorgesetzte Person</th><th>Status</th></tr></thead>
    <tbody>{accounts.map((account) => <tr key={account.id}>
      <td><button className="text-button" onClick={(event) => onOpen(event, account)}>{account.name}</button>
        <div className="muted">{account.email}</div></td>
      <td>{account.personnel_no}</td><td>{roleText[account.role]}</td>
      <td>{managerName(accounts, account)}</td>
      <AccountStatus account={account} now={now} />
    </tr>)}</tbody>
  </table></div>;
}

function CenterOptions({ centers, current }: { centers: Center[]; current?: string }) {
  return <>{centers.filter((center) => center.active || center.code === current)
    .map((center) => <option key={center.code} value={center.code}>{center.code} · {center.name}</option>)}</>;
}

function ManagerSelect({ accounts, selected }: { accounts: AdminAccount[]; selected?: AdminAccount }) {
  const candidates = accounts.filter((account) => account.id !== selected?.id &&
    (account.active || account.id === selected?.manager_id));
  return <label>Vorgesetzte Person<select name="manager_id" defaultValue={selected?.manager_id ?? ''} required>
    <option value="">Auswählen</option>{candidates.map((account) => (
      <option key={account.id} value={account.id}>{account.name}</option>
    ))}
  </select></label>;
}

export function AccountForm({ selected, accounts, centers, form, busy, onSubmit, onCancel, onDelete, feedback }: {
  selected?: AdminAccount; accounts: AdminAccount[]; centers: Center[]; form: TrackedForm; busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void; onDelete: (account: AdminAccount) => void;
  feedback: ReactNode;
}) {
  return <form className="form inner-form" key={selected?.id ?? 'new'}
    id="admin-account-form" data-inline-errors ref={form.formRef} onChange={form.updateDirty} onSubmit={onSubmit}>
    <h3>{selected ? 'Konto bearbeiten' : 'Konto anlegen'}</h3>
    <div className="form-grid">
      <label>Name<input name="name" maxLength={120} required defaultValue={selected?.name} /></label>
      <label>E-Mail-Adresse<input name="email" type="email" required defaultValue={selected?.email} /></label>
      <label>Personalnummer<input name="personnel_no" maxLength={30} required defaultValue={selected?.personnel_no} /></label>
      <label>Kostenstelle<select name="cost_center" defaultValue={selected?.cost_center ?? ''} required>
        <option value="">Auswählen</option><CenterOptions centers={centers} current={selected?.cost_center} />
      </select></label>
      <label>Rolle<select name="role" defaultValue={selected?.role ?? 'employee'} required>
        {Object.entries(roleText).map(([role, label]) => <option value={role as Role} key={role}>{label}</option>)}
      </select></label>
      {!selected?.executive && <ManagerSelect accounts={accounts} selected={selected} />}
      {!selected && <label>Initialpasswort<input name="password" type="password" minLength={12} maxLength={72} required autoComplete="new-password" /></label>}
    </div>
    <label className="check"><input name="active" type="checkbox" defaultChecked={selected?.active ?? true} /> Konto aktiv</label>
    <div className="actions"><button className="primary" disabled={busy}>Konto speichern</button>
      <button type="button" className="secondary" disabled={busy} onClick={onCancel}>Abbrechen</button>
      {selected && !selected.executive && <button type="button" className="text-button danger" disabled={busy}
        onClick={() => onDelete(selected)}>Konto löschen</button>}</div>
    {feedback}
  </form>;
}

export function CenterTable({ centers, onOpen }: {
  centers: Center[]; onOpen: (event: MouseEvent<HTMLButtonElement>, center: Center) => void;
}) {
  return <div className="table-wrap"><table><thead><tr><th>Nummer</th><th>Bezeichnung</th><th>Status</th></tr></thead>
    <tbody>{centers.map((center) => <tr key={center.code}>
      <td><button className="text-button" onClick={(event) => onOpen(event, center)}>{center.code}</button></td>
      <td>{center.name}</td><td>{center.active ? 'Aktiv' : 'Inaktiv'}</td>
    </tr>)}</tbody></table></div>;
}

export function CenterForm({ selected, form, busy, onSubmit, onCancel, feedback }: {
  selected?: Center; form: TrackedForm; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void; feedback: ReactNode;
}) {
  return <form className="form inner-form" key={selected?.code ?? 'new'}
    id="admin-center-form" data-inline-errors ref={form.formRef} onChange={form.updateDirty} onSubmit={onSubmit}>
    <div className="form-grid">
      <label>Nummer<input name="code" defaultValue={selected?.code} readOnly={!!selected}
        maxLength={24} required /></label>
      <label>Bezeichnung<input name="name" maxLength={100} defaultValue={selected?.name} required /></label>
    </div>
    <label className="check"><input name="active" type="checkbox" defaultChecked={selected?.active ?? true} /> Kostenstelle aktiv</label>
    <div className="actions"><button className="primary" disabled={busy}>Kostenstelle speichern</button>
      <button className="secondary" type="button" disabled={busy} onClick={onCancel}>Abbrechen</button></div>
    {feedback}
  </form>;
}

export function RetentionSection({ years, form, busy, onSubmit, feedback }: {
  years: number | null; form: TrackedForm; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  feedback: ReactNode;
}) {
  return <section className="card">
    <h2>Aufbewahrung</h2>
    <form className="form inline-form" key={years ?? 'unset'} id="admin-retention-form" data-inline-errors ref={form.formRef}
      onChange={form.updateDirty} onSubmit={onSubmit}>
      <label>Jahre ab Ende des Freigabejahres<input key={years ?? 'unset'} name="years" type="number" min={1} max={99}
        defaultValue={years ?? undefined} required /></label>
      <button className="primary" disabled={busy}>Frist speichern</button>
      {feedback}
    </form>
    {years === null && <p className="muted">Solange keine Frist gespeichert ist, werden keine freigegebenen Abrechnungen automatisch gelöscht.</p>}
  </section>;
}
