#!/usr/bin/env bash
# Regressionstest B-007 (#46), KI-unterstützt: Claude.
# Zwei gleichzeitige Genehmigungen desselben Vorgangs durch die zuständige Person (zwei Sitzungen, z. B. zwei
# Browser-Tabs): genau eine ist erfolgreich, die andere wird mit 409 abgewiesen, nie mit 404.
# Aufruf: tests/parallel_transition.sh [Datenbank-URL]   (Standard: lokale Supabase-Datenbank)
# Legt synthetische Daten an und entfernt sie am Ende wieder.
set -euo pipefail
DB="${1:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
PSQL=(psql "$DB" -X -q -t -A -v ON_ERROR_STOP=1)
TAG="b007-$$"
OUT="$(mktemp -d)"

cleanup() {
    "${PSQL[@]}" >/dev/null <<SQL
set search_path = expenseflow, extensions, public;
delete from claims where purpose = '$TAG';
delete from sessions where account_id in (select id from accounts where email like '%@$TAG.test');
delete from passwords where account_id in (select id from accounts where email like '%@$TAG.test');
delete from accounts where email = 'emp@$TAG.test';
delete from accounts where email = 'boss@$TAG.test';
delete from cost_centers where code = '$TAG';
SQL
}
trap 'cleanup; rm -rf "$OUT"' EXIT

CLAIM=$("${PSQL[@]}" <<SQL
set search_path = expenseflow, extensions, public;
insert into cost_centers(code, name) values ('$TAG', 'Paralleltest');
with boss as (
    -- unter die Geschäftsführung hängen; gibt es noch keine (leere Datenbank), wird die Vorgesetzte selbst Wurzel
    insert into accounts(email, name, personnel_no, cost_center, role, manager_id, executive)
    select 'boss@$TAG.test', 'Vorgesetzte', '$TAG-1', '$TAG', 'supervisor', root.id, root.id is null
      from (select (select id from accounts where executive) as id) root returning id
), emp as (
    insert into accounts(email, name, personnel_no, cost_center, role, manager_id)
    select 'emp@$TAG.test', 'Mitarbeiter', '$TAG-2', '$TAG', 'employee', id from boss returning id, manager_id
), pw as (
    insert into passwords(account_id, password_hash, must_change)
    select id, hash_password('Synthetic parallel password'), false from boss
    union all select id, hash_password('Synthetic parallel password'), false from emp
), claim as (
    insert into claims(employee_id, approver_id, start_at, end_at, destination, purpose, cost_center, status)
    select id, manager_id, now() - interval '2 days', now() - interval '1 day', 'Paralleltest', '$TAG', '$TAG',
           'submitted' from emp returning id
)
select id from claim;
SQL
)
CLAIM=$(echo "$CLAIM" | tail -n 1)
for t in a b; do
    "${PSQL[@]}" -c "select public.ef_identity('login', '$TAG-$t',
        '{\"email\":\"boss@$TAG.test\",\"password\":\"Synthetic parallel password\"}')" >/dev/null
done

approve() {  # $1 = Sitzung, $2 = Wartezeit vor Commit
    "${PSQL[@]}" >"$OUT/$1.out" 2>"$OUT/$1.err" <<SQL || true
begin;
select public.ef_claim_transition('$TAG-$1', '{"id":"$CLAIM","status":"approved"}')->>'status';
select pg_sleep($2);
commit;
SQL
}

approve a 2 &
sleep 0.5
approve b 0 &
wait

status_of() {
    if grep -q "approved" "$OUT/$1.out"; then echo 200; else grep -oE '[0-9]{3}\|' "$OUT/$1.err" | head -1 | tr -d '|'; fi
}
A=$(status_of a); B=$(status_of b)
echo "Sitzung a: $A, Sitzung b: $B"
HISTORY=$("${PSQL[@]}" -c "select count(*) from expenseflow.claim_history where claim_id = '$CLAIM' and to_status = 'approved'")
if [[ "$A" == 200 && "$B" == 409 && "$HISTORY" == 1 ]]; then
    echo "OK: genau eine Genehmigung, die zweite mit 409 abgewiesen, ein Protokolleintrag."
else
    echo "FEHLER: erwartet 200/409 und 1 Protokolleintrag, erhalten $A/$B und $HISTORY." >&2
    cat "$OUT/b.err" >&2
    exit 1
fi
