\set ON_ERROR_STOP on
-- Apply the exact pending files to a populated copy of the previous schema.
begin;
set local search_path = expenseflow, extensions, public;

insert into cost_centers(code, name) values ('UPGRADE', 'Synthetische Migration');
insert into accounts(id, email, name, personnel_no, cost_center, role, executive)
values ('2ad71a56-d5e8-4547-84a4-e63408340700', 'upgrade@example.test', 'Migrationstest', 'U01', 'UPGRADE', 'admin', true);
insert into passwords(account_id, password_hash, must_change)
select id, hash_password('Synthetic upgrade fixture'), false from accounts where email = 'upgrade@example.test';
do $$
begin
    perform public.ef_identity('login', 'upgrade-test',
        '{"email":"upgrade@example.test","password":"Synthetic upgrade fixture"}');
end $$;
insert into claims(id, employee_id, start_at, end_at, destination, purpose, cost_center)
values ('cbccaa00-871c-42d2-8e92-a7b1f4215c66', '2ad71a56-d5e8-4547-84a4-e63408340700',
        now() - interval '1 day 2 hours', now() - interval '1 day', 'Altbestand', 'Vor der Migration', 'UPGRADE');
insert into claim_history(claim_id, actor_id, to_status)
values ('cbccaa00-871c-42d2-8e92-a7b1f4215c66', '2ad71a56-d5e8-4547-84a4-e63408340700', 'draft');

\ir ../supabase/migrations/20261203150632_allowance_days_and_history.sql
\ir ../supabase/migrations/20261203150727_claim_revision_and_organization_status.sql
\ir ../supabase/migrations/20261217120000_claim_operations.sql
\ir ../supabase/migrations/20261217130000_admin_operations.sql

do $$
declare
    details jsonb;
begin
    details := public.ef_claim_detail('upgrade-test', '{"id":"cbccaa00-871c-42d2-8e92-a7b1f4215c66"}');
    assert details->>'destination' = 'Altbestand';
    assert (details->>'revision')::int = 0;
    assert details->'history'->0->>'actor_name' = 'Migrationstest';
    assert jsonb_array_length(public.ef_admin_accounts('upgrade-test')) = 1;
    details := public.ef_claim_transition('upgrade-test',
        '{"id":"cbccaa00-871c-42d2-8e92-a7b1f4215c66","status":"submitted"}');
    assert details->>'status' = 'submitted';
    assert (details->>'revision')::int = 1;
end $$;
rollback;
