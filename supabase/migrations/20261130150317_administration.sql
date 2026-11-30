set search_path = expenseflow, extensions, public;

create function public.ef_admin(p_action text, p_token text default null, p_data jsonb default '{}')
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
        return coalesce((select jsonb_agg(account_json(a) order by a.name,a.id) from accounts a), '[]');
    elsif p_action = 'save_center' then
        insert into cost_centers(code,name,active) values (p_data->>'code',p_data->>'name',v_active)
        on conflict (code) do update set name=excluded.name,active=excluded.active;
        return 'null';
    elsif p_action = 'retention' then
        if p_data ? 'years' then
            update settings set retention_years=(p_data->>'years')::int;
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
        return 'null';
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

revoke all on function public.ef_admin(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.ef_admin(text, text, jsonb) to service_role;
