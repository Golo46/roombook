set search_path = expenseflow, extensions, public;

create table export_batches (
    id uuid primary key,
    created_at timestamptz not null default clock_timestamp()
);

create table export_entries (
    claim_id uuid primary key references claims on delete cascade,
    batch_id uuid not null references export_batches on delete cascade,
    personnel_no text not null,
    cost_center text not null,
    total_cents bigint not null,
    vat_0_cents bigint not null,
    vat_7_cents bigint not null,
    vat_19_cents bigint not null
);
create index export_entries_batch on export_entries (batch_id);

create function public.ef_reports(p_action text, p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts;
    v_since date := (p_data->>'since')::date;
    v_until date := (p_data->>'until')::date;
    v_batch_id uuid := (p_data->>'id')::uuid;
begin
    if p_action = 'create_export' then
        perform pg_advisory_xact_lock(8032002);
    end if;
    v_actor := actor(p_token);
    if p_action = 'privacy' then
        return jsonb_build_object(
            'account', account_json(v_actor),
            'claims', coalesce((select jsonb_agg(
                to_jsonb(c) - 'allowance_snapshot' || jsonb_build_object(
                    'allowances',coalesce(c.allowance_snapshot,allowances(c)),
                    'receipts',coalesce((select jsonb_agg(receipt_json(r) order by r.receipt_date,r.id)
                                      from receipts r where r.claim_id=c.id),'[]'),
                    'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.id)
                                      from claim_history h where h.claim_id=c.id),'[]')
                ) order by c.start_at,c.id) from claims c where c.employee_id=v_actor.id),'[]'),
            'workflow_actions', coalesce((
                select jsonb_agg(jsonb_build_object('changed_at',h.changed_at,'action',h.to_status) order by h.id)
                from claim_history h join claims c on c.id=h.claim_id
                where h.actor_id=v_actor.id and c.employee_id<>v_actor.id
            ),'[]')
        );
    end if;
    perform check_role(v_actor,'accounting');

    if p_action = 'overview' then
        if v_since is null or v_until is null or v_since > v_until then
            perform fail(422, 'Der Auswertungszeitraum ist ungültig.');
        end if;
        return coalesce((
            with released as (
                select c.id, c.cost_center, c.allowance_snapshot from claims c
                where c.status='released'
                  and c.released_at >= (v_since::timestamp at time zone 'Europe/Berlin')
                  and c.released_at < ((v_until+1)::timestamp at time zone 'Europe/Berlin')
            ), amounts as (
                select c.cost_center, r.category::text, r.gross_cents as cents
                  from released c join receipts r on r.claim_id=c.id
                union all
                select c.cost_center,'allowance',(a->>'cents')::bigint
                  from released c cross join lateral jsonb_array_elements(c.allowance_snapshot) a
            ), totals as (
                select cost_center,category,sum(cents) as total_cents
                  from amounts group by cost_center,category order by cost_center,category
            )
            select jsonb_agg(to_jsonb(totals)) from totals
        ),'[]');
    elsif p_action = 'exports' then
        return coalesce((
            select jsonb_agg(to_jsonb(recent)) from (
                select b.id,b.created_at,count(e.claim_id) as entry_count from export_batches b
                join export_entries e on e.batch_id=b.id group by b.id order by b.created_at desc limit 100
            ) recent
        ),'[]');
    elsif p_action = 'create_export' then
        if not exists (select from export_batches where id=v_batch_id) then
            insert into export_batches(id) values (v_batch_id);
            insert into export_entries(claim_id,batch_id,personnel_no,cost_center,total_cents,vat_0_cents,vat_7_cents,vat_19_cents)
            select c.id,v_batch_id,a.personnel_no,c.cost_center,
                   coalesce(r.gross,0) + coalesce((
                       select sum((d->>'cents')::bigint) from jsonb_array_elements(c.allowance_snapshot) d
                   ),0),coalesce(r.vat_0,0),coalesce(r.vat_7,0),coalesce(r.vat_19,0)
            from claims c join accounts a on a.id=c.employee_id
            left join lateral (select sum(gross_cents) as gross,
                sum(vat_cents) filter (where vat_rate=0) as vat_0,
                sum(vat_cents) filter (where vat_rate=7) as vat_7,
                sum(vat_cents) filter (where vat_rate=19) as vat_19
                from receipts where claim_id=c.id) r on true
            where c.status='released' and not exists (select from export_entries where claim_id=c.id);
            if not found then
                perform fail(409,'Es gibt keine freigegebenen, noch nicht exportierten Abrechnungen.');
            end if;
        end if;
        return jsonb_build_object('id',v_batch_id);
    elsif p_action = 'download_export' then
        if not exists (select from export_entries where batch_id=v_batch_id) then
            perform fail(404,'Dieser Export ist nicht mehr verfügbar.');
        end if;
        return (select jsonb_agg(to_jsonb(e) order by personnel_no,claim_id)
                  from export_entries e where batch_id=v_batch_id);
    end if;
    perform fail(404,'Unbekannte Aktion.');
    return null;
end $$;

create function public.ef_retention(p_action text, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_years int;
    v_cutoff timestamptz;
    v_paths text[];
begin
    if p_action = 'due' then
        select retention_years into v_years from settings;
        if v_years is not null then
            v_cutoff := (date_trunc('year',now() at time zone 'Europe/Berlin') -
                         make_interval(years => v_years)) at time zone 'Europe/Berlin';
            delete from claims where id in (
                select id from claims where status='released' and released_at<v_cutoff
                order by released_at,id limit 200 for update skip locked
            );
        end if;
        delete from sessions where last_active <= now()-interval '30 minutes';
        delete from export_batches b where not exists (select from export_entries e where e.batch_id=b.id);
        return coalesce((
            select jsonb_agg(object_path) from (
                select f.object_path from receipt_files f where f.available_after<=now()
                  and not exists (select from receipts r where r.object_path=f.object_path)
                order by f.available_after limit 100
            ) q
        ),'[]');
    elsif p_action = 'ack_files' then
        v_paths := array(select jsonb_array_elements_text(p_data->'paths'));
        delete from receipt_files where object_path=any(v_paths) and available_after<=now();
        return 'null';
    end if;
    perform fail(404,'Unbekannte Aktion.');
    return null;
end $$;

alter table export_batches enable row level security;
alter table export_entries enable row level security;
revoke all on function public.ef_reports(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.ef_retention(text, jsonb) from public, anon, authenticated;
grant execute on function public.ef_reports(text, text, jsonb) to service_role;
grant execute on function public.ef_retention(text, jsonb) to service_role;
