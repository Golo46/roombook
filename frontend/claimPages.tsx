// Seiten rund um Abrechnungen: Neuanlage, Detail und Auswahl der passenden Seite (aus Workspace ausgelagert, B-002 #41).
// Die Listenseite liegt bei Tabelle und Filtern in claims.tsx.
import type { Account, Center, Claim } from './api';
import { ClaimDetail } from './claimDetail';
import { ClaimListPage, type ClaimList, type FollowLink } from './claims';
import type { Page, Route } from './navigation';
import { TripForm } from './tripForm';

export type ClaimView = {
  route: Route | null; page: Page; account: Account; centers: Center[] | null; detail: Claim | null;
  showDetail: (claim: Claim) => void; error: string; clearError: () => void; list: ClaimList;
  navigate: (destination: Route, newClaim?: Claim) => void; followLink: FollowLink;
};

/** Neuanlage, geöffnete Abrechnung oder Liste – je nach Adresse. */
export function ClaimContent({ view }: { view: ClaimView }) {
  const { route, page, account, centers, error } = view;
  if (route?.creating) {
    return <NewClaimPage account={account} centers={centers ?? []} onCancel={() => view.navigate({ page })}
      onSaved={(claim) => view.navigate({ page, id: claim.id }, claim)} />;
  }
  if (route?.id) {
    return <ClaimDetailPage claimId={route.id} detail={view.detail} account={account} centers={centers ?? []}
      error={error} onChange={view.showDetail} />;
  }
  return <ClaimListPage page={page} list={view.list} error={error} clearError={view.clearError}
    followLink={view.followLink} />;
}

function NewClaimPage({ account, centers, onCancel, onSaved }: {
  account: Account; centers: Center[]; onCancel: () => void; onSaved: (claim: Claim) => void;
}) {
  return <section className="card"><TripForm user={account} centers={centers} onCancel={onCancel} onSaved={onSaved} /></section>;
}

function ClaimDetailPage({ claimId, detail, account, centers, error, onChange }: {
  claimId: string; detail: Claim | null; account: Account; centers: Center[]; error: string;
  onChange: (claim: Claim) => void;
}) {
  if (detail?.id !== claimId) return error ? null : <p role="status">Lade Abrechnung …</p>;
  return <ClaimDetail key={claimId} claim={detail} centers={centers} user={account} onChange={onChange} />;
}
