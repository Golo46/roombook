-- Reengineering B-001 (#40) und B-007 (#46), KI-unterstützt: Claude.
-- Der Dispatcher public.ef_claims (10 Aktionen über p_action, CCN 37) wird durch eine Funktion je
-- Operation ersetzt (Command-Prinzip auf SQL-Ebene). Fachregeln, Sperren und Meldungstexte bleiben
-- unverändert; gemeinsame Schritte liegen in kleinen Hilfsfunktionen im Schema expenseflow.
-- B-007: Wer einen Vorgang zu entscheiden hatte und ihn nach dem Warten auf die Zeilensperre nicht mehr
-- lesen darf (weil eine parallele Anfrage ihn bereits bearbeitet hat), erhält 409 statt 404.
set search_path = expenseflow, extensions, pg_catalog;

-- Gemeinsame Schritte ---------------------------------------------------------------------------------

create function expenseflow.claim_for_read(p_actor accounts, p_id uuid) returns claims
language plpgsql stable set search_path = expenseflow, pg_catalog as $$
declare
    v_claim claims;
begin
    select * into v_claim from claims where id = p_id;
    if not found or not may_read(p_actor, v_claim) then
        perform fail(404, 'Die Abrechnung wurde nicht gefunden.');
    end if;
    return v_claim;
end $$;

create function expenseflow.claim_for_change(p_actor accounts, p_id uuid, p_revision bigint) returns claims
language plpgsql set search_path = expenseflow, pg_catalog as $$
declare
    v_claim claims;
begin
    select * into v_claim from claims where id = p_id for update;
    if not found then
        perform fail(404, 'Die Abrechnung wurde nicht gefunden.');
    end if;
    if not may_read(p_actor, v_claim) then
        -- B-007: Die zuständige Person kannte den Vorgang; er wurde inzwischen weiterbearbeitet.
        if v_claim.approver_id = p_actor.id then
            perform fail(409, 'Die Abrechnung wurde inzwischen bereits bearbeitet. Lade die Übersicht neu.');
        end if;
        perform fail(404, 'Die Abrechnung wurde nicht gefunden.');
    end if;
    if p_revision is not null and p_revision <> v_claim.revision then
        perform fail(409, 'Die Abrechnung wurde inzwischen geändert. Lade sie erneut und prüfe den aktuellen Stand.');
    end if;
    return v_claim;
end $$;

create function expenseflow.assert_active_center(p_code text) returns void
language plpgsql stable set search_path = expenseflow, pg_catalog as $$
begin
    if not exists (select from cost_centers where code = p_code and active) then
        perform fail(422, 'Wähle eine aktive Kostenstelle.');
    end if;
end $$;

-- Prüfungen der Statuswechsel (je Übergangsart eine Funktion) ----------------------------------------

create function expenseflow.submission_allowances(p_actor accounts, p_claim claims) returns jsonb
language plpgsql set search_path = expenseflow, pg_catalog as $$
declare
    v_allowances jsonb;
begin
    perform assert_editable(p_actor, p_claim);
    if clock_timestamp() < p_claim.end_at then
        perform fail(422, 'Die Abrechnung kann erst nach dem Reiseende eingereicht werden.');
    elsif (clock_timestamp() at time zone 'Europe/Berlin') >
          (p_claim.end_at at time zone 'Europe/Berlin') + interval '6 months' then
        perform fail(422, 'Die Einreichungsfrist für diese Reise ist bereits abgelaufen.');
    end if;
    v_allowances := allowances(p_claim);
    if exists (select from jsonb_array_elements(v_allowances) x where (x->>'missing_rate')::boolean) then
        perform fail(409, 'Für mindestens einen Reisetag fehlt ein gültiger Pauschalensatz.');
    end if;
    return v_allowances;
end $$;

create function expenseflow.assert_may_decide(p_actor accounts, p_claim claims) returns void
language plpgsql stable set search_path = expenseflow, pg_catalog as $$
begin
    if not may_approve(p_actor, p_claim) then
        perform fail(403, 'Nur die zuständige Person darf über die Einreichung entscheiden.');
    end if;
end $$;

create function expenseflow.assert_may_release(p_actor accounts, p_claim claims) returns void
language plpgsql stable set search_path = expenseflow, pg_catalog as $$
begin
    perform check_role(p_actor, 'accounting');
    if p_actor.id = p_claim.employee_id then
        perform fail(403, 'Eine eigene Abrechnung darf nicht freigegeben oder geprüft werden.');
    end if;
end $$;

-- Gemeinsame Schritte der Belegoperationen ------------------------------------------------------------

create function expenseflow.prepare_receipt(p_actor accounts, p_claim claims, p_data jsonb) returns void
language plpgsql set search_path = expenseflow, pg_catalog as $$
declare
    v_path text := p_data->>'object_path';
begin
    perform assert_receipt_date(p_claim, (p_data->>'receipt_date')::date,
                                coalesce((p_data->>'is_ticket')::boolean, false));
    if v_path is not null then
        perform 1 from receipt_files where object_path = v_path and owner_id = p_actor.id
            and claim_id = p_claim.id and available_after > clock_timestamp() for update;
        if not found then perform fail(409, 'Der Dateiupload ist abgelaufen.'); end if;
    end if;
end $$;

create function expenseflow.finish_receipt_change(p_claim claims, p_path text) returns jsonb
language plpgsql set search_path = expenseflow, pg_catalog as $$
declare
    v_claim claims;
begin
    if p_path is not null then
        update receipt_files set available_after = 'infinity' where object_path = p_path;
    end if;
    update claims set revision = revision + 1 where id = p_claim.id returning * into v_claim;
    return claim_json(v_claim);
end $$;

-- Operationen (öffentlich, nur service_role) ----------------------------------------------------------

create function public.ef_claim_list(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts := actor(p_token);
    v_inbox boolean := coalesce((p_data->>'inbox')::boolean, false);
    v_limit int := least(100, greatest(1, coalesce((p_data->>'limit')::int, 30)));
    v_offset int := greatest(0, coalesce((p_data->>'offset')::int, 0));
    v_search text := nullif(btrim(p_data->>'search'), '');
    v_filter_status claim_status := (p_data->>'status_filter')::claim_status;
    v_since date := (p_data->>'since')::date;
    v_until date := (p_data->>'until')::date;
begin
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
end $$;

create function public.ef_claim_create(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts := actor(p_token);
    v_claim claims;
begin
    perform assert_active_center(p_data->>'cost_center');
    insert into claims(employee_id,start_at,end_at,destination,purpose,cost_center,overnight,meals)
    values (v_actor.id,(p_data->>'start_at')::timestamptz,(p_data->>'end_at')::timestamptz,
            p_data->>'destination',p_data->>'purpose',p_data->>'cost_center',
            (p_data->>'overnight')::boolean,p_data->'meals')
    returning * into v_claim;
    insert into claim_history(claim_id,actor_id,to_status) values (v_claim.id,v_actor.id,'draft');
    return claim_json(v_claim);
end $$;

create function public.ef_claim_detail(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
begin
    return claim_json(claim_for_read(actor(p_token), (p_data->>'id')::uuid));
end $$;

create function public.ef_claim_download(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_claim claims := claim_for_read(actor(p_token), (p_data->>'id')::uuid);
    v_receipt receipts;
begin
    select * into v_receipt from receipts where id = (p_data->>'receipt_id')::uuid and claim_id = v_claim.id;
    if not found then perform fail(404, 'Der Beleg wurde nicht gefunden.'); end if;
    return to_jsonb(v_receipt);
end $$;

create function public.ef_claim_transition(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts;
    v_claim claims;
    v_status claim_status := (p_data->>'status')::claim_status;
    v_reason text := nullif(btrim(p_data->>'reason'), '');
    v_allowances jsonb;
    v_approver uuid;
begin
    -- Statuswechsel und Organisationsänderungen schließen sich gegenseitig aus (wie bisher).
    perform pg_advisory_xact_lock_shared(8032001);
    v_actor := actor(p_token);
    v_claim := claim_for_change(v_actor, (p_data->>'id')::uuid, (p_data->>'revision')::bigint);
    v_allowances := v_claim.allowance_snapshot;
    v_approver := v_claim.approver_id;
    if v_status = 'submitted' and v_claim.status in ('draft','rejected') then
        v_allowances := submission_allowances(v_actor, v_claim);
        v_approver := current_approver(v_claim.employee_id);
    elsif v_claim.status = 'submitted' and v_status in ('approved','rejected') then
        perform assert_may_decide(v_actor, v_claim);
    elsif v_claim.status = 'approved' and v_status in ('released','rejected') then
        perform assert_may_release(v_actor, v_claim);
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
end $$;

create function public.ef_claim_edit(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts := actor(p_token);
    v_claim claims := claim_for_change(v_actor, (p_data->>'id')::uuid, (p_data->>'revision')::bigint);
begin
    perform assert_editable(v_actor, v_claim);
    if p_data->>'cost_center' is distinct from v_claim.cost_center then
        perform assert_active_center(p_data->>'cost_center');
    end if;
    update claims set start_at=(p_data->>'start_at')::timestamptz,end_at=(p_data->>'end_at')::timestamptz,
        destination=p_data->>'destination',purpose=p_data->>'purpose',cost_center=p_data->>'cost_center',
        overnight=(p_data->>'overnight')::boolean,meals=p_data->'meals'
    where id=v_claim.id returning * into v_claim;
    perform assert_receipt_date(v_claim,r.receipt_date,r.is_ticket) from receipts r where r.claim_id=v_claim.id;
    return claim_json(v_claim);
end $$;

create function public.ef_claim_reserve_file(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts := actor(p_token);
    v_claim claims := claim_for_change(v_actor, (p_data->>'id')::uuid, (p_data->>'revision')::bigint);
begin
    perform assert_editable(v_actor, v_claim);
    insert into receipt_files(object_path,owner_id,claim_id) values (p_data->>'object_path',v_actor.id,v_claim.id);
    return 'null'::jsonb;
end $$;

create function public.ef_claim_add_receipt(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts := actor(p_token);
    v_claim claims := claim_for_change(v_actor, (p_data->>'id')::uuid, (p_data->>'revision')::bigint);
begin
    perform assert_editable(v_actor, v_claim);
    perform prepare_receipt(v_actor, v_claim, p_data);
    insert into receipts(claim_id,receipt_date,category,gross_cents,vat_rate,is_ticket,object_path,filename,media_type)
    values (v_claim.id,(p_data->>'receipt_date')::date,(p_data->>'category')::expense_category,
        (p_data->>'gross_cents')::bigint,(p_data->>'vat_rate')::int,coalesce((p_data->>'is_ticket')::boolean, false),
        p_data->>'object_path',p_data->>'filename',p_data->>'media_type');
    return finish_receipt_change(v_claim, p_data->>'object_path');
end $$;

create function public.ef_claim_edit_receipt(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts := actor(p_token);
    v_claim claims := claim_for_change(v_actor, (p_data->>'id')::uuid, (p_data->>'revision')::bigint);
begin
    perform assert_editable(v_actor, v_claim);
    perform prepare_receipt(v_actor, v_claim, p_data);
    update receipts set receipt_date=(p_data->>'receipt_date')::date,category=(p_data->>'category')::expense_category,
        gross_cents=(p_data->>'gross_cents')::bigint,vat_rate=(p_data->>'vat_rate')::int,
        is_ticket=coalesce((p_data->>'is_ticket')::boolean, false),
        object_path=coalesce(p_data->>'object_path',object_path),filename=coalesce(p_data->>'filename',filename),
        media_type=coalesce(p_data->>'media_type',media_type)
    where id=(p_data->>'receipt_id')::uuid and claim_id=v_claim.id;
    if not found then perform fail(404, 'Der Beleg wurde nicht gefunden.'); end if;
    return finish_receipt_change(v_claim, p_data->>'object_path');
end $$;

create function public.ef_claim_delete_receipt(p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_actor accounts := actor(p_token);
    v_claim claims := claim_for_change(v_actor, (p_data->>'id')::uuid, (p_data->>'revision')::bigint);
begin
    perform assert_editable(v_actor, v_claim);
    delete from receipts where id=(p_data->>'receipt_id')::uuid and claim_id=v_claim.id;
    if not found then perform fail(404, 'Der Beleg wurde nicht gefunden.'); end if;
    return finish_receipt_change(v_claim, null);
end $$;

-- Der alte Dispatcher entfällt; seine Definitionen bleiben in den früheren Migrationen als Historie.
drop function public.ef_claims(text, text, jsonb);

do $$
declare
    v_name text;
begin
    foreach v_name in array array['list','create','detail','download','transition','edit','reserve_file',
                                  'add_receipt','edit_receipt','delete_receipt'] loop
        execute format('revoke all on function public.ef_claim_%s(text, jsonb) from public, anon, authenticated', v_name);
        execute format('grant execute on function public.ef_claim_%s(text, jsonb) to service_role', v_name);
    end loop;
end $$;
