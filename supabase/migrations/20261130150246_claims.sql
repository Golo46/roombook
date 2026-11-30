set search_path = expenseflow, extensions, public;

create type claim_status as enum ('draft','submitted','approved','released','rejected');
create type expense_category as enum ('transport','lodging','other');

create table claims (
    id uuid primary key default gen_random_uuid(),
    employee_id uuid not null references accounts on delete restrict,
    approver_id uuid references accounts on delete set null,
    start_at timestamptz not null,
    end_at timestamptz not null,
    destination text not null check (length(btrim(destination)) between 1 and 200),
    purpose text not null check (length(btrim(purpose)) between 3 and 200),
    cost_center text not null references cost_centers,
    overnight boolean not null default false,
    meals jsonb not null default '{}',
    status claim_status not null default 'draft',
    allowance_snapshot jsonb,
    released_at timestamptz,
    created_at timestamptz not null default now(),
    check (end_at > start_at and end_at <= start_at + interval '720 hours'),
    check (jsonb_typeof(meals) = 'object'),
    check ((status = 'released') = (released_at is not null)),
    exclude using gist (employee_id with =, tstzrange(start_at, end_at, '[)') with &&)
);
create index claims_employee_order on claims (employee_id, start_at desc, id desc);
create index claims_approver_order on claims (approver_id, start_at desc, id desc) where status = 'submitted';
create index claims_accounting_order on claims (start_at desc, id desc) where status in ('approved','released');
create index claims_release on claims (released_at, id) where status = 'released';

create table claim_history (
    id bigint generated always as identity primary key,
    claim_id uuid not null references claims on delete cascade,
    actor_id uuid references accounts on delete set null,
    from_status claim_status,
    to_status claim_status not null,
    changed_at timestamptz not null default clock_timestamp(),
    reason text
);
create index history_claim on claim_history (claim_id, id);
create index history_actor on claim_history (actor_id);

create table receipt_files (
    object_path text primary key,
    owner_id uuid references accounts on delete set null,
    claim_id uuid references claims on delete set null,
    available_after timestamptz not null default now() + interval '1 hour'
);
create index receipt_files_due on receipt_files (available_after);
create index receipt_files_claim on receipt_files (claim_id);

create table receipts (
    id uuid primary key default gen_random_uuid(),
    claim_id uuid not null references claims on delete cascade,
    receipt_date date not null,
    category expense_category not null,
    gross_cents bigint not null check (gross_cents between 1 and 9999999999),
    vat_rate int not null check (vat_rate in (0,7,19)),
    net_cents bigint generated always as (round(gross_cents::numeric * 100 / (100 + vat_rate))::bigint) stored,
    vat_cents bigint generated always as (gross_cents - round(gross_cents::numeric * 100 / (100 + vat_rate))::bigint) stored,
    is_ticket boolean not null default false check (not is_ticket or category = 'transport'),
    object_path text not null unique references receipt_files,
    filename text not null check (length(filename) between 1 and 160),
    media_type text not null check (media_type in ('application/pdf','image/jpeg','image/png'))
);
create index receipts_claim on receipts (claim_id);

create table allowance_rates (
    valid_from date primary key,
    partial_cents int not null check (partial_cents between 0 and 1000000),
    full_cents int not null check (full_cents between partial_cents and 1000000)
);

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('expenseflow-receipts','expenseflow-receipts',false,5000000,array['application/pdf','image/jpeg','image/png']);

create function berlin_date(p_time timestamptz) returns date
language sql immutable set search_path = pg_catalog as $$
    select (p_time at time zone 'Europe/Berlin')::date;
$$;

create function assert_receipt_date(p_claim claims, p_date date, p_ticket boolean) returns void
language plpgsql immutable set search_path = expenseflow, pg_catalog as $$
declare
    v_first_allowed date := berlin_date(p_claim.start_at) - case when p_ticket then 90 else 0 end;
begin
    if p_date > berlin_date(p_claim.end_at)
       or p_date < v_first_allowed then
        perform fail(422, 'Das Belegdatum liegt außerhalb des zulässigen Zeitraums.');
    end if;
end $$;

create function allowances(p_claim claims) returns jsonb
language sql stable set search_path = expenseflow, pg_catalog as $$
    with bounds as (
        select berlin_date(p_claim.start_at) as first_day, berlin_date(p_claim.end_at) as last_day
    ), calendar as (
        select first_day + i as day, first_day, last_day
          from bounds cross join lateral generate_series(0, last_day - first_day) as series(i)
    ), portions as (
        select *, greatest(interval '0 seconds',
            least(p_claim.end_at, ((day + 1)::timestamp at time zone 'Europe/Berlin'))
              - greatest(p_claim.start_at, (day::timestamp at time zone 'Europe/Berlin'))) as elapsed
          from calendar
    ), ranked as (
        select *, row_number() over (order by elapsed desc, day) as portion_rank from portions
    ), eligible as (
        select day,
            case
                when p_claim.overnight and day > first_day and day < last_day then 'full'
                when p_claim.overnight and first_day <> last_day then 'partial'
                when not p_claim.overnight and portion_rank = 1
                     and p_claim.end_at - p_claim.start_at > interval '8 hours' then 'partial'
            end as tier,
            case when not p_claim.overnight then coalesce((
                select count(*) filter (where (value->>'breakfast')::boolean)::int * 20
                    + count(*) filter (where (value->>'lunch')::boolean)::int * 40
                    + count(*) filter (where (value->>'dinner')::boolean)::int * 40
                  from jsonb_each(p_claim.meals)), 0)
            else (case when (p_claim.meals->to_char(day, 'YYYY-MM-DD')->>'breakfast')::boolean then 20 else 0 end
               + case when (p_claim.meals->to_char(day, 'YYYY-MM-DD')->>'lunch')::boolean then 40 else 0 end
               + case when (p_claim.meals->to_char(day, 'YYYY-MM-DD')->>'dinner')::boolean then 40 else 0 end)
            end as cut_percent
          from ranked
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'day', e.day, 'tier', e.tier, 'missing_rate', r.valid_from is null,
        'rate_from', r.valid_from,
        'cents', case when r.valid_from is not null then greatest(0,
            case e.tier when 'full' then r.full_cents else r.partial_cents end
            - round(r.full_cents::numeric * e.cut_percent / 100)::int) end
    ) order by e.day), '[]')
    from eligible e
    left join lateral (select * from allowance_rates where valid_from <= e.day order by valid_from desc limit 1) r on true
    where e.tier is not null;
$$;

create function current_approver(p_employee uuid) returns uuid
language sql stable set search_path = expenseflow, pg_catalog as $$
    with recursive chain(id, manager_id, active, depth) as (
        select m.id, m.manager_id, m.active, 1
          from accounts a join accounts m on m.id = a.manager_id where a.id = p_employee
        union all
        select m.id, m.manager_id, m.active, c.depth + 1
          from chain c join accounts m on m.id = c.manager_id where not c.active
    )
    select id from chain where active order by depth limit 1;
$$;

create function may_approve(p_actor accounts, p_claim claims) returns boolean
language sql stable set search_path = expenseflow, pg_catalog as $$
    select p_actor.id <> p_claim.employee_id and
        case when p_claim.approver_id is not null then p_actor.id = p_claim.approver_id
             else p_actor.role = 'accounting' end;
$$;

create function may_read(p_actor accounts, p_claim claims) returns boolean
language sql stable set search_path = expenseflow, pg_catalog as $$
    select p_claim.employee_id = p_actor.id
        or (p_claim.status = 'submitted' and may_approve(p_actor, p_claim))
        or (p_actor.role = 'accounting' and p_claim.status in ('approved','released'));
$$;

create function assert_editable(p_actor accounts, p_claim claims) returns void
language plpgsql immutable set search_path = expenseflow, pg_catalog as $$
begin
    if p_claim.employee_id <> p_actor.id then
        perform fail(403, 'Nur die reisende Person kann die Abrechnung bearbeiten.');
    end if;
    if p_claim.status not in ('draft','rejected') then
        perform fail(409, 'Nur Entwürfe und zurückgewiesene Abrechnungen sind änderbar.');
    end if;
end $$;

create function receipt_json(p_receipt receipts) returns jsonb
language sql immutable set search_path = pg_catalog as $$
    select to_jsonb(p_receipt) - 'object_path';
$$;

create function claim_json(p_claim claims) returns jsonb
language sql stable set search_path = expenseflow, pg_catalog as $$
    select to_jsonb(p_claim) || jsonb_build_object(
        'employee_name', (select name from accounts where id = p_claim.employee_id),
        'receipts', coalesce((select jsonb_agg(receipt_json(r) order by r.receipt_date,r.id)
                              from receipts r where r.claim_id = p_claim.id), '[]'),
        'allowances', coalesce(p_claim.allowance_snapshot, allowances(p_claim)),
        'history', coalesce((
            select jsonb_agg(to_jsonb(h) || jsonb_build_object('actor_name', a.name) order by h.id)
            from claim_history h left join accounts a on a.id = h.actor_id where h.claim_id = p_claim.id
        ), '[]')
    );
$$;

create function defer_file_deletion() returns trigger
language plpgsql set search_path = expenseflow, pg_catalog as $$
begin
    if tg_op = 'DELETE' then
        update receipt_files set available_after = now() where object_path = old.object_path;
        return old;
    elsif new.object_path <> old.object_path then
        update receipt_files set available_after = now() where object_path = old.object_path;
    end if;
    return new;
end $$;
create trigger receipt_file_removed after delete or update of object_path on receipts
for each row execute function defer_file_deletion();

create function public.ef_claims(p_action text, p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts;
    v_claim claims;
    v_receipt receipts;
    v_file receipt_files;
    v_id uuid := (p_data->>'id')::uuid;
    v_receipt_id uuid := (p_data->>'receipt_id')::uuid;
    v_inbox boolean := coalesce((p_data->>'inbox')::boolean, false);
    v_limit int := least(100, greatest(1, coalesce((p_data->>'limit')::int, 30)));
    v_offset int := greatest(0, coalesce((p_data->>'offset')::int, 0));
    v_reason text := nullif(btrim(p_data->>'reason'), '');
    v_status claim_status;
    v_allowances jsonb;
    v_approver uuid;
    v_receipt_date date := (p_data->>'receipt_date')::date;
    v_ticket boolean := coalesce((p_data->>'is_ticket')::boolean, false);
    v_path text := p_data->>'object_path';
begin
    if p_action = 'transition' then
        perform pg_advisory_xact_lock_shared(8032001);
    end if;
    v_actor := actor(p_token);
    if p_action = 'list' then
        return coalesce((
            select jsonb_agg(to_jsonb(row_data)) from (
                select c.id,c.destination,c.start_at,c.end_at,c.status,c.cost_center,c.employee_id,
                       a.name as employee_name
                from claims c join accounts a on a.id = c.employee_id
                where (not v_inbox and c.employee_id = v_actor.id)
                   or (v_inbox and c.employee_id <> v_actor.id and (
                      (c.status = 'submitted' and
                         (c.approver_id = v_actor.id or
                           (c.approver_id is null and v_actor.role = 'accounting')))
                      or (v_actor.role = 'accounting' and c.status in ('approved','released'))
                   ))
                order by c.start_at desc, c.id desc limit v_limit offset v_offset
            ) row_data
        ), '[]');
    end if;

    if p_action in ('create','edit') then
        if not exists (select from cost_centers where code = p_data->>'cost_center' and active) then
            perform fail(422, 'Wähle eine aktive Kostenstelle.');
        end if;
    end if;
    if p_action = 'create' then
        insert into claims(employee_id,start_at,end_at,destination,purpose,cost_center,overnight,meals)
        values (v_actor.id,(p_data->>'start_at')::timestamptz,(p_data->>'end_at')::timestamptz,
                p_data->>'destination',p_data->>'purpose',p_data->>'cost_center',
                (p_data->>'overnight')::boolean,p_data->'meals')
        returning * into v_claim;
        insert into claim_history(claim_id,actor_id,to_status) values (v_claim.id,v_actor.id,'draft');
        return claim_json(v_claim);
    end if;

    if p_action in ('detail','download') then
        select * into v_claim from claims where id = v_id;
    else
        select * into v_claim from claims where id = v_id for update;
    end if;
    if not found or not may_read(v_actor, v_claim) then
        perform fail(404, 'Die Abrechnung wurde nicht gefunden.');
    end if;
    if p_action = 'detail' then
        return claim_json(v_claim);
    end if;
    if p_action = 'download' then
        select * into v_receipt from receipts where id = v_receipt_id and claim_id = v_claim.id;
        if not found then perform fail(404, 'Der Beleg wurde nicht gefunden.'); end if;
        return to_jsonb(v_receipt);
    end if;

    if p_action = 'transition' then
        v_status := (p_data->>'status')::claim_status;
        v_allowances := v_claim.allowance_snapshot;
        v_approver := v_claim.approver_id;
        if v_status = 'submitted' and v_claim.status in ('draft','rejected') then
            perform assert_editable(v_actor, v_claim);
            if clock_timestamp() < v_claim.end_at or
                (clock_timestamp() at time zone 'Europe/Berlin') >
                (v_claim.end_at at time zone 'Europe/Berlin') + interval '6 months' then
                perform fail(422, 'Die Einreichung ist vom Reiseende bis sechs Monate danach möglich.');
            end if;
            v_allowances := allowances(v_claim);
            if exists (select from jsonb_array_elements(v_allowances) x where (x->>'missing_rate')::boolean) then
                perform fail(409, 'Für mindestens einen Reisetag fehlt ein gültiger Pauschalensatz.');
            end if;
            v_approver := current_approver(v_claim.employee_id);
        elsif v_claim.status = 'submitted' and v_status in ('approved','rejected') then
            if not may_approve(v_actor,v_claim) then
                perform fail(403, 'Nur die zuständige Person darf über die Einreichung entscheiden.');
            end if;
        elsif v_claim.status = 'approved' and v_status in ('released','rejected') then
            perform check_role(v_actor,'accounting');
            if v_actor.id = v_claim.employee_id then
                perform fail(403, 'Eine eigene Abrechnung darf nicht freigegeben oder geprüft werden.');
            end if;
        else
            perform fail(409, 'Dieser Statuswechsel ist nicht zulässig.');
        end if;
        if v_status = 'rejected' and v_reason is null then
            perform fail(422, 'Gib einen Grund für die Zurückweisung an.');
        end if;
        insert into claim_history(claim_id,actor_id,from_status,to_status,reason)
        values (v_claim.id,v_actor.id,v_claim.status,v_status,case when v_status = 'rejected' then v_reason end);
        update claims set status = v_status, approver_id = v_approver,
            allowance_snapshot = case when v_status <> 'rejected' then v_allowances end,
            released_at = case when v_status = 'released' then clock_timestamp() end
         where id = v_claim.id returning * into v_claim;
        return claim_json(v_claim);
    end if;

    perform assert_editable(v_actor,v_claim);
    if p_action = 'edit' then
        update claims set start_at=(p_data->>'start_at')::timestamptz,end_at=(p_data->>'end_at')::timestamptz,
            destination=p_data->>'destination',purpose=p_data->>'purpose',cost_center=p_data->>'cost_center',
            overnight=(p_data->>'overnight')::boolean,meals=p_data->'meals'
        where id=v_claim.id returning * into v_claim;
        perform assert_receipt_date(v_claim,r.receipt_date,r.is_ticket) from receipts r where r.claim_id=v_claim.id;
    elsif p_action = 'reserve_file' then
        insert into receipt_files(object_path,owner_id,claim_id) values (v_path,v_actor.id,v_claim.id);
        return 'null';
    elsif p_action in ('add_receipt','edit_receipt') then
        perform assert_receipt_date(v_claim,v_receipt_date,v_ticket);
        if v_path is not null then
            select * into v_file from receipt_files where object_path=v_path and owner_id=v_actor.id
                and claim_id=v_claim.id and available_after > clock_timestamp() for update;
            if not found then perform fail(409, 'Der Dateiupload ist abgelaufen.'); end if;
        end if;
        if p_action = 'add_receipt' then
            insert into receipts(claim_id,receipt_date,category,gross_cents,vat_rate,is_ticket,object_path,filename,media_type)
            values (v_claim.id,v_receipt_date,(p_data->>'category')::expense_category,(p_data->>'gross_cents')::bigint,
                (p_data->>'vat_rate')::int,v_ticket,v_path,p_data->>'filename',p_data->>'media_type');
        else
            update receipts set receipt_date=v_receipt_date,category=(p_data->>'category')::expense_category,
                gross_cents=(p_data->>'gross_cents')::bigint,vat_rate=(p_data->>'vat_rate')::int,is_ticket=v_ticket,
                object_path=coalesce(v_path,object_path),filename=coalesce(p_data->>'filename',filename),
                media_type=coalesce(p_data->>'media_type',media_type)
            where id=v_receipt_id and claim_id=v_claim.id;
            if not found then perform fail(404, 'Der Beleg wurde nicht gefunden.'); end if;
        end if;
        if v_path is not null then
            update receipt_files set available_after = 'infinity' where object_path=v_path;
        end if;
    elsif p_action = 'delete_receipt' then
        delete from receipts where id=v_receipt_id and claim_id=v_claim.id;
        if not found then perform fail(404, 'Der Beleg wurde nicht gefunden.'); end if;
    else
        perform fail(404,'Unbekannte Aktion.');
    end if;
    return claim_json(v_claim);
end $$;

alter table claims enable row level security;
alter table receipts enable row level security;
alter table receipt_files enable row level security;
alter table claim_history enable row level security;
alter table allowance_rates enable row level security;
revoke all on function public.ef_claims(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.ef_claims(text, text, jsonb) to service_role;
