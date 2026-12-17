// Liste der Abrechnungen: Statusanzeige, Tabelle, Filter, Listenseite mit Blättern (B-002 #41: Formulare und Detailansicht liegen jetzt in
// tripForm.tsx, receiptForm.tsx und claimDetail.tsx; ClaimFilters kam aus main.tsx hierher).
import { useState, type FormEvent, type MouseEvent } from 'react';
import { dateLabel, statusText, type Status, type Summary } from './api';
import { emptyFilters, pageSize, type Filters } from './claimRules';
import { routePath, type Page, type Route } from './navigation';

export type FollowLink = (event: MouseEvent<HTMLAnchorElement>, destination: Route) => void;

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


export function ClaimFilters({ filters, onApply }: { filters: Filters; onApply: (value: Filters) => void }) {
  const [draft, setDraft] = useState(filters);
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply({ ...draft, search: draft.search.trim() });
  }
  return <form className="form claim-filters" aria-label="Abrechnungen filtern" onSubmit={apply}>
    <div className="form-grid">
      <label>Reiseziel<input type="search" maxLength={200} value={draft.search}
        onChange={(event) => setDraft({ ...draft, search: event.target.value })} /></label>
      <label>Status<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
        <option value="">Alle Status</option>
        {Object.entries(statusText).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
      </select></label>
      <label>Reisezeitraum ab<input type="date" value={draft.since} max={draft.until || undefined}
        onChange={(event) => setDraft({ ...draft, since: event.target.value })} /></label>
      <label>Reisezeitraum bis<input type="date" value={draft.until} min={draft.since || undefined}
        onChange={(event) => setDraft({ ...draft, until: event.target.value })} /></label>
    </div>
    <div className="actions"><button className="secondary">Filtern</button>
      <button className="text-button" type="button" onClick={() => {
        setDraft(emptyFilters); onApply(emptyFilters);
      }}>Filter zurücksetzen</button></div>
  </form>;
}

function Pagination({ offset, rows, listBusy, setOffset }: {
  offset: number; rows: Summary[]; listBusy: boolean; setOffset: (offset: number) => void;
}) {
  return <div className="actions pagination">
    <button className="secondary" disabled={listBusy || offset === 0}
      onClick={() => setOffset(Math.max(0, offset - pageSize))}>Zurück</button>
    <span>Seite {offset / pageSize + 1}</span>
    <button className="secondary" disabled={listBusy || rows.length < pageSize}
      onClick={() => setOffset(offset + pageSize)}>Weiter</button>
  </div>;
}

export type ClaimList = {
  listPage: 'mine' | 'inbox'; offset: number; activeFilters: Filters; filtered: boolean;
  setOffset: (offset: number) => void; applyFilters: (value: Filters) => void;
  rows: Summary[]; listBusy: boolean;
};

export function ClaimListPage({ page, list, error, clearError, followLink }: {
  page: Page; list: ClaimList; error: string; clearError: () => void; followLink: FollowLink;
}) {
  const { listPage, offset, rows, listBusy } = list;
  return <section className="card">
    <ClaimFilters key={listPage} filters={list.activeFilters} onApply={(value) => {
      clearError(); list.applyFilters(value);
    }} />
    {listBusy ? <p role="status">Lade Abrechnungen …</p> : !error &&
      <ClaimsTable rows={rows} inbox={listPage === 'inbox'} filtered={list.filtered}
        detailPath={(id) => routePath({ page, id })} onOpen={(event, id) => followLink(event, { page, id })} />}
    {(offset > 0 || rows.length === pageSize) &&
      <Pagination offset={offset} rows={rows} listBusy={listBusy} setOffset={list.setOffset} />}
  </section>;
}
