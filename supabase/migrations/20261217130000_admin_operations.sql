-- Reengineering B-001 (#40), zweiter Teil, KI-unterstützt: Claude.
-- Der Dispatcher public.ef_admin (10 Aktionen über p_action, CCN 26) wird wie ef_claims durch eine
-- Funktion je Operation ersetzt. Regeln, Sperren und Meldungstexte bleiben unverändert.
set search_path = expenseflow, extensions, pg_catalog;

-- Gemeinsame Schritte ---------------------------------------------------------------------------------

create function expenseflow.admin_actor(p_token text) returns accounts
language plpgsql set search_path = expenseflow, pg_catalog as $$
declare
    v_actor accounts := actor(p_token);
begin
    perform check_role(v_actor, 'admin');
    return v_actor;
end $$;

create function expenseflow.allowance_rates_json() returns jsonb
language sql stable set search_path = expenseflow, pg_catalog as $$
    select coalesce((select jsonb_agg(to_jsonb(r) order by r.valid_from desc) from allowance_rates r), '[]');
$$;

-- Prüft Kostenstelle und vorgesetzte Person eines neuen (p_target.id is null) oder geänderten Kontos.
create function expenseflow.assert_account_assignment(p_target accounts, p_data jsonb) returns void
language plpgsql stable set search_path = expenseflow, pg_catalog as $$
declare
    v_manager uuid := (p_data->>'manager_id')::uuid;
    v_create boolean := p_target.id is null;
begin
    if not exists (select from cost_centers where code = p_data->>'cost_center'
                   and (active or code = p_target.cost_center)) then
        perform fail(422, 'Wähle eine aktive Kostenstelle.');
    end if;
    if v_create or not p_target.executive then
        if (v_manager is null or not exists (select from accounts where id = v_manager and active))
           and (v_create or v_manager is distinct from p_target.manager_id) then
            perform fail(422, 'Ordne eine aktive vorgesetzte Person zu.');
        end if;
    elsif v_manager is not null then
        perform fail(422, 'Das Geschäftsführungskonto hat keine vorgesetzte Person.');
    end if;
end $$;

create function expenseflow.account_for_change(p_id uuid) returns accounts
language plpgsql set search_path = expenseflow, pg_catalog as $$
declare
    v_target accounts;
begin
    select * into v_target from accounts where id = p_id for update;
    if not found then perform fail(404, 'Das Konto wurde nicht gefunden.'); end if;
    return v_target;
end $$;

-- Operationen: Stammdaten -----------------------------------------------------------------------------

create function public.ef_admin_centers(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts := actor(p_token);
begin
    return coalesce((select jsonb_agg(to_jsonb(c) order by c.code) from cost_centers c
                       where c.active or v_actor.role = 'admin'), '[]');
end $$;

create function public.ef_admin_create_center(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
begin
    perform admin_actor(p_token);
    insert into cost_centers(code,name,active)
    values (p_data->>'code',p_data->>'name',coalesce((p_data->>'active')::boolean, true))
    on conflict (code) do nothing;
    if not found then perform fail(409, 'Diese Kostenstellennummer ist bereits vergeben.'); end if;
    return 'null'::jsonb;
end $$;

create function public.ef_admin_save_center(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
begin
    perform admin_actor(p_token);
    insert into cost_centers(code,name,active)
    values (p_data->>'code',p_data->>'name',coalesce((p_data->>'active')::boolean, true))
    on conflict (code) do update set name=excluded.name,active=excluded.active;
    return 'null'::jsonb;
end $$;

create function public.ef_admin_rates(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
begin
    perform check_role(actor(p_token), 'accounting');
    return allowance_rates_json();
end $$;

create function public.ef_admin_add_rate(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
begin
    perform check_role(actor(p_token), 'accounting');
    insert into allowance_rates(valid_from,partial_cents,full_cents)
    values ((p_data->>'valid_from')::date,(p_data->>'partial_cents')::int,(p_data->>'full_cents')::int)
    on conflict (valid_from) do update set partial_cents=excluded.partial_cents,full_cents=excluded.full_cents;
    return allowance_rates_json();
end $$;

create function public.ef_admin_retention(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
begin
    perform admin_actor(p_token);
    if p_data ? 'years' then
        update settings set retention_years=(p_data->>'years')::int where singleton;
    end if;
    return (select to_jsonb(s) - 'singleton' from settings s);
end $$;

-- Operationen: Konten ---------------------------------------------------------------------------------

create function public.ef_admin_accounts(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
begin
    perform admin_actor(p_token);
    return coalesce((
        select jsonb_agg(account_json(a) || jsonb_build_object(
            'locked_until', case when p.locked_until > statement_timestamp() then p.locked_until end
        ) order by a.name,a.id)
        from accounts a join passwords p on p.account_id = a.id
    ), '[]');
end $$;

create function public.ef_admin_create_account(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_target accounts;
begin
    -- Organisationsänderungen und Statuswechsel schließen sich gegenseitig aus (wie bisher).
    perform pg_advisory_xact_lock(8032001);
    perform admin_actor(p_token);
    perform assert_account_assignment(v_target, p_data);
    insert into accounts(email,name,personnel_no,cost_center,role,manager_id,active)
    values (lower(p_data->>'email'),p_data->>'name',p_data->>'personnel_no',p_data->>'cost_center',
            (p_data->>'role')::account_role,(p_data->>'manager_id')::uuid,
            coalesce((p_data->>'active')::boolean, true))
    returning * into v_target;
    insert into passwords(account_id,password_hash) values (v_target.id,hash_password(p_data->>'password'));
    perform check_organization();
    return account_json(v_target);
end $$;

create function public.ef_admin_edit_account(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_target accounts;
    v_active boolean := coalesce((p_data->>'active')::boolean, true);
begin
    perform pg_advisory_xact_lock(8032001);
    perform admin_actor(p_token);
    v_target := account_for_change((p_data->>'id')::uuid);
    perform assert_account_assignment(v_target, p_data);
    update accounts set email=lower(p_data->>'email'),name=p_data->>'name',
        personnel_no=p_data->>'personnel_no',cost_center=p_data->>'cost_center',
        role=(p_data->>'role')::account_role,manager_id=(p_data->>'manager_id')::uuid,active=v_active
    where id=v_target.id returning * into v_target;
    if not v_active then
        delete from sessions where account_id=v_target.id;
    end if;
    perform check_organization();
    -- Eingereichte Abrechnungen nach einer Organisationsänderung im richtigen Postfach halten.
    update claims c set approver_id=current_approver(c.employee_id)
     where c.status='submitted'
       and c.approver_id is distinct from current_approver(c.employee_id);
    return account_json(v_target);
end $$;

create function public.ef_admin_delete_account(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_target accounts;
begin
    perform pg_advisory_xact_lock(8032001);
    perform admin_actor(p_token);
    v_target := account_for_change((p_data->>'id')::uuid);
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
end $$;

-- Der alte Dispatcher entfällt; seine Definitionen bleiben in den früheren Migrationen als Historie.
drop function public.ef_admin(text, text, jsonb);

do $$
declare
    v_name text;
begin
    foreach v_name in array array['centers','create_center','save_center','rates','add_rate','retention',
                                  'accounts','create_account','edit_account','delete_account'] loop
        execute format('revoke all on function public.ef_admin_%s(text, jsonb) from public, anon, authenticated', v_name);
        execute format('grant execute on function public.ef_admin_%s(text, jsonb) to service_role', v_name);
    end loop;
end $$;
