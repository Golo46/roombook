set search_path = expenseflow, extensions, pg_catalog;

alter table expenseflow.claims add column revision bigint not null default 0 check (revision >= 0);

create function expenseflow.bump_claim_revision() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
    new.revision := old.revision + 1;
    return new;
end $$;

create trigger bump_claim_revision before update on expenseflow.claims
for each row execute function expenseflow.bump_claim_revision();

create or replace function expenseflow.claim_json(p_claim claims) returns jsonb
language sql stable set search_path = expenseflow, pg_catalog as $$
    select to_jsonb(p_claim) || jsonb_build_object(
        'submission_deadline_local', to_char(
            (p_claim.end_at at time zone 'Europe/Berlin') + interval '6 months', 'YYYY-MM-DD"T"HH24:MI:SS.US'
        ),
        'employee_name', (select name from accounts where id = p_claim.employee_id),
        'receipts', coalesce((select jsonb_agg(receipt_json(r) order by r.receipt_date,r.id)
                              from receipts r where r.claim_id = p_claim.id), '[]'),
        'allowances', coalesce(p_claim.allowance_snapshot, allowances(p_claim)),
        'history', coalesce((
            select jsonb_agg(to_jsonb(h) || jsonb_build_object('actor_name', coalesce(h.actor_name, a.name)) order by h.id)
            from claim_history h left join accounts a on a.id = h.actor_id where h.claim_id = p_claim.id
        ), '[]')
    );
$$;

create or replace function public.ef_claims(p_action text, p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts;
    v_claim claims;
    v_receipt receipts;
    v_id uuid := (p_data->>'id')::uuid;
    v_receipt_id uuid := (p_data->>'receipt_id')::uuid;
    v_inbox boolean := coalesce((p_data->>'inbox')::boolean, false);
    v_limit int := least(100, greatest(1, coalesce((p_data->>'limit')::int, 30)));
    v_offset int := greatest(0, coalesce((p_data->>'offset')::int, 0));
    v_search text := nullif(btrim(p_data->>'search'), '');
    v_filter_status claim_status := (p_data->>'status_filter')::claim_status;
    v_since date := (p_data->>'since')::date;
    v_until date := (p_data->>'until')::date;
    v_revision bigint := (p_data->>'revision')::bigint;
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
                where ((not v_inbox and c.employee_id = v_actor.id)
                   or (v_inbox and c.employee_id <> v_actor.id and (
                      (c.status = 'submitted' and
                         (c.approver_id = v_actor.id or
                           (c.approver_id is null and v_actor.role = 'accounting')))
                      or (v_actor.role = 'accounting' and c.status in ('approved','released'))
                   )))
                  and (v_search is null or strpos(lower(c.destination), lower(v_search)) > 0)
                  and (v_filter_status is null or c.status = v_filter_status)
                  and (v_since is null or c.end_at > (v_since::timestamp at time zone 'Europe/Berlin'))
                  and (v_until is null or c.start_at < ((v_until + 1)::timestamp at time zone 'Europe/Berlin'))
                order by c.start_at desc, c.id desc limit v_limit offset v_offset
            ) row_data
        ), '[]');
    end if;

    if p_action = 'create' then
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

    if v_revision is not null and v_revision <> v_claim.revision then
        perform fail(409, 'Die Abrechnung wurde inzwischen geändert. Lade sie erneut und prüfe den aktuellen Stand.');
    end if;
    if p_action = 'transition' then
        v_status := (p_data->>'status')::claim_status;
        v_allowances := v_claim.allowance_snapshot;
        v_approver := v_claim.approver_id;
        if v_status = 'submitted' and v_claim.status in ('draft','rejected') then
            perform assert_editable(v_actor, v_claim);
            if clock_timestamp() < v_claim.end_at then
                perform fail(422, 'Die Abrechnung kann erst nach dem Reiseende eingereicht werden.');
            elsif (clock_timestamp() at time zone 'Europe/Berlin') >
                  (v_claim.end_at at time zone 'Europe/Berlin') + interval '6 months' then
                perform fail(422, 'Die Einreichungsfrist für diese Reise ist bereits abgelaufen.');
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
        if p_data->>'cost_center' is distinct from v_claim.cost_center
           and not exists (select from cost_centers where code = p_data->>'cost_center' and active) then
            perform fail(422, 'Wähle eine aktive Kostenstelle.');
        end if;
        update claims set start_at=(p_data->>'start_at')::timestamptz,end_at=(p_data->>'end_at')::timestamptz,
            destination=p_data->>'destination',purpose=p_data->>'purpose',cost_center=p_data->>'cost_center',
            overnight=(p_data->>'overnight')::boolean,meals=p_data->'meals'
        where id=v_claim.id returning * into v_claim;
        perform assert_receipt_date(v_claim,r.receipt_date,r.is_ticket) from receipts r where r.claim_id=v_claim.id;
    elsif p_action = 'reserve_file' then
        insert into receipt_files(object_path,owner_id,claim_id) values (v_path,v_actor.id,v_claim.id);
        return 'null'::jsonb;
    elsif p_action in ('add_receipt','edit_receipt') then
        perform assert_receipt_date(v_claim,v_receipt_date,v_ticket);
        if v_path is not null then
            perform 1 from receipt_files where object_path=v_path and owner_id=v_actor.id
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
    if p_action in ('add_receipt','edit_receipt','delete_receipt') then
        update claims set revision = revision + 1 where id = v_claim.id returning * into v_claim;
    end if;
    return claim_json(v_claim);
end $$;

create or replace function public.ef_admin(p_action text, p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts;
    v_target accounts;
    v_id uuid := (p_data->>'id')::uuid;
    v_manager uuid := (p_data->>'manager_id')::uuid;
    v_active boolean := coalesce((p_data->>'active')::boolean, true);
    v_code text := p_data->>'cost_center';
    v_target_role account_role;
begin
    if p_action in ('create_account','edit_account','delete_account') then
        perform pg_advisory_xact_lock(8032001);
    end if;
    v_actor := actor(p_token);
    if p_action = 'centers' then
        return coalesce((select jsonb_agg(to_jsonb(c) order by c.code) from cost_centers c
                           where c.active or v_actor.role='admin'), '[]');
    end if;
    if p_action in ('rates','add_rate') then
        perform check_role(v_actor,'accounting');
        if p_action = 'add_rate' then
            insert into allowance_rates(valid_from,partial_cents,full_cents)
            values ((p_data->>'valid_from')::date,(p_data->>'partial_cents')::int,(p_data->>'full_cents')::int)
            on conflict (valid_from) do update set partial_cents=excluded.partial_cents,full_cents=excluded.full_cents;
        end if;
        return coalesce((select jsonb_agg(to_jsonb(r) order by r.valid_from desc) from allowance_rates r), '[]');
    end if;
    perform check_role(v_actor,'admin');
    if p_action = 'accounts' then
        return coalesce((
            select jsonb_agg(account_json(a) || jsonb_build_object(
                'locked_until', case when p.locked_until > statement_timestamp() then p.locked_until end
            ) order by a.name,a.id)
            from accounts a join passwords p on p.account_id = a.id
        ), '[]');
    elsif p_action = 'create_center' then
        insert into cost_centers(code,name,active) values (p_data->>'code',p_data->>'name',v_active)
        on conflict (code) do nothing;
        if not found then perform fail(409, 'Diese Kostenstellennummer ist bereits vergeben.'); end if;
        return 'null'::jsonb;
    elsif p_action = 'save_center' then
        insert into cost_centers(code,name,active) values (p_data->>'code',p_data->>'name',v_active)
        on conflict (code) do update set name=excluded.name,active=excluded.active;
        return 'null'::jsonb;
    elsif p_action = 'retention' then
        if p_data ? 'years' then
            update settings set retention_years=(p_data->>'years')::int where singleton;
        end if;
        return (select to_jsonb(s) - 'singleton' from settings s);
    end if;
    if p_action in ('edit_account','delete_account') then
        select * into v_target from accounts where id = v_id for update;
        if not found then perform fail(404, 'Das Konto wurde nicht gefunden.'); end if;
    end if;
    if p_action = 'delete_account' then
        if v_target.executive then
            perform fail(409, 'Das Geschäftsführungskonto bleibt als Wurzel der Organisation bestehen.');
        end if;
        if exists (select from claims where employee_id=v_target.id and status='released') then
            perform fail(409, 'Für dieses Konto bestehen noch aufbewahrte Abrechnungen. Es kann gesperrt werden.');
        end if;
        update accounts set manager_id=v_target.manager_id where manager_id=v_target.id;
        delete from claims where employee_id=v_target.id;
        update claims set approver_id=current_approver(employee_id)
         where status='submitted' and approver_id=v_target.id;
        delete from accounts where id=v_target.id;
        perform check_organization();
        return 'null'::jsonb;
    end if;
    if p_action not in ('create_account','edit_account') then
        perform fail(404, 'Unbekannte Aktion.');
    end if;
    v_target_role := (p_data->>'role')::account_role;
    if not exists (select from cost_centers where code=v_code and (active or code=v_target.cost_center)) then
        perform fail(422, 'Wähle eine aktive Kostenstelle.');
    end if;
    if p_action = 'create_account' or not v_target.executive then
        if v_manager is null or not exists (select from accounts where id=v_manager and active) then
            if p_action = 'create_account' or v_manager is distinct from v_target.manager_id then
                perform fail(422, 'Ordne eine aktive vorgesetzte Person zu.');
            end if;
        end if;
    elsif v_manager is not null then
        perform fail(422, 'Das Geschäftsführungskonto hat keine vorgesetzte Person.');
    end if;

    if p_action = 'create_account' then
        insert into accounts(email,name,personnel_no,cost_center,role,manager_id,active)
        values (lower(p_data->>'email'),p_data->>'name',p_data->>'personnel_no',v_code,v_target_role,v_manager,v_active)
        returning * into v_target;
        insert into passwords(account_id,password_hash) values (v_target.id,hash_password(p_data->>'password'));
    else
        update accounts set email=lower(p_data->>'email'),name=p_data->>'name',
            personnel_no=p_data->>'personnel_no',cost_center=v_code,role=v_target_role,
            manager_id=v_manager,active=v_active
        where id=v_id returning * into v_target;
        if not v_active then
            delete from sessions where account_id=v_target.id;
        end if;
    end if;
    perform check_organization();
    -- Keep submitted claims in the correct inbox after an organizational change.
    if p_action = 'edit_account' then
        update claims c set approver_id=current_approver(c.employee_id)
         where c.status='submitted'
           and c.approver_id is distinct from current_approver(c.employee_id);
    end if;
    return account_json(v_target);
end $$;
