\set ON_ERROR_STOP on
begin;
set local search_path = expenseflow, extensions, public;

-- A fresh local Supabase project is required. Everything is rolled back.
do $$
declare
    v_root uuid;
    v_manager uuid;
    v_accounting uuid;
    v_employee uuid;
    v_claim uuid;
    v_claim2 uuid;
    v_rate_draft uuid;
    v_missing_rate_claim uuid;
    v_expired_claim uuid;
    v_export uuid := gen_random_uuid();
    v_payload jsonb;
    v_result jsonb;
    v_lock timestamptz;
    v_revision bigint;
    v_allowance_claim claims;
    v_day date := berlin_date(now())-5;
    v_setup jsonb := '{"name":"Synthetic","cost_center":"TEST","active":true,"password":"Synthetic account password 0"}';
    v_password text := 'Synthetic account password 0';
begin
    if has_function_privilege('anon','public.ef_claim_transition(text,jsonb)','execute') or
       has_function_privilege('authenticated','public.ef_identity(text,text,jsonb)','execute') then
        raise exception 'Unexpected client-side RPC permission';
    end if;
    assert not has_schema_privilege('anon', 'expenseflow', 'USAGE');
    assert not has_schema_privilege('authenticated', 'expenseflow', 'USAGE');
    assert not (select public from storage.buckets where id = 'expenseflow-receipts');
    -- Seit B-001 (#40): jede öffentliche Operation ef_* nur für service_role, der alte Dispatcher ist entfernt.
    assert not exists (select from pg_proc where proname in ('ef_claims','ef_admin'));
    assert (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'ef\_claim\_%') = 10;
    assert (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'ef\_admin\_%') = 10;
    assert not exists (
        select from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname like 'ef\_%'
          and (has_function_privilege('anon', p.oid, 'execute')
            or has_function_privilege('authenticated', p.oid, 'execute')
            or not has_function_privilege('service_role', p.oid, 'execute'))
    );
    v_root := (public.ef_identity('bootstrap',null,v_setup ||
        '{"email":"root@example.test","personnel_no":"T000","cost_center_name":"Test"}')->>'id')::uuid;
    assert (public.ef_identity('login','root',jsonb_build_object('email','root@example.test','password',v_password))
        ->>'must_change')::boolean;
    begin
        perform public.ef_admin_accounts('root');
        raise exception 'Initial password bypassed';
    exception when raise_exception then
        if sqlerrm not like '401|%' then raise; end if;
    end;
    perform public.ef_identity('change_password','root',jsonb_build_object(
        'current_password',v_password,'password','Synthetic replacement password'));
    v_manager := (public.ef_admin_create_account('root',v_setup || jsonb_build_object(
        'email','manager@example.test','personnel_no','T001','manager_id',v_root,'role','supervisor'))->>'id')::uuid;
    v_employee := (public.ef_admin_create_account('root',v_setup || jsonb_build_object(
        'email','employee@example.test','personnel_no','T002','manager_id',v_manager,'role','employee'))->>'id')::uuid;
    v_accounting := (public.ef_admin_create_account('root',v_setup || jsonb_build_object(
        'email','accounting@example.test','personnel_no','T003','manager_id',v_root,'role','accounting'))->>'id')::uuid;
    for v_payload in select j from (values (
        '{"email":"employee@example.test","personnel_no":"T010"}'::jsonb
    ),('{"email":"new@example.test","personnel_no":"T002"}')) t(j)
    loop
        begin
            perform public.ef_admin_create_account('root',v_setup || v_payload ||
                jsonb_build_object('manager_id',v_manager,'role','employee'));
            raise exception 'Duplicate account accepted';
        exception when unique_violation then null;
        end;
    end loop;
    begin
        perform public.ef_admin_edit_account('root',v_setup || jsonb_build_object(
            'id',v_root,'email','root@example.test','personnel_no','T000','role','admin','active',false));
        raise exception 'Last active admin disabled';
    exception when raise_exception then
        if sqlerrm not like '409|%' then raise; end if;
    end;
    begin
        perform public.ef_admin_edit_account('root',v_setup || jsonb_build_object(
          'id',v_manager,'email','manager@example.test','personnel_no','T001','manager_id',v_employee,'role','supervisor'));
        raise exception 'Organization cycle accepted';
    exception when raise_exception then
        if sqlerrm not like '409|%' then raise; end if;
    end;
    for i in 1..5 loop
        assert not (public.ef_identity('login','employee',jsonb_build_object(
            'email','employee@example.test','password','wrong'))->>'signed_in')::boolean;
    end loop;
    select locked_until into v_lock from passwords where account_id = v_employee;
    assert (select failed_attempts from passwords where account_id = v_employee) = 5;
    assert v_lock > clock_timestamp() + interval '14 minutes';
    assert exists (
        select from jsonb_array_elements(public.ef_admin_accounts('root')) a
        where a->>'id' = v_employee::text and (a->>'locked_until')::timestamptz = v_lock
    );
    assert not (public.ef_identity('login','employee',jsonb_build_object(
        'email','employee@example.test','password',v_password))->>'signed_in')::boolean;
    assert (select locked_until from passwords where account_id = v_employee) = v_lock;
    update passwords set locked_until=now()-interval '1 second' where account_id=v_employee;

    for v_payload in select j from (values (
        '{"email":"employee@example.test","token":"employee"}'::jsonb
    ),('{"email":"manager@example.test","token":"manager"}'),('{"email":"accounting@example.test","token":"accountant"}')) t(j)
    loop
        perform public.ef_identity('login',v_payload->>'token',
            jsonb_build_object('email',v_payload->>'email','password',v_password));
        perform public.ef_identity('change_password',v_payload->>'token',
            jsonb_build_object('current_password',v_password,'password','Synthetic replacement password'));
    end loop;
    assert (select failed_attempts = 0 and locked_until is null from passwords where account_id = v_employee);
    perform public.ef_admin_create_center('root','{"code":"NEW","name":"Neue Kostenstelle"}');
    assert (select name from cost_centers where code = 'NEW') = 'Neue Kostenstelle';
    begin
        perform public.ef_admin_create_center('root','{"code":"NEW","name":"Doppelte Kostenstelle"}');
        raise exception 'Duplicate center creation overwrote the existing cost center';
    exception when raise_exception then
        if sqlerrm not like '409|%' then raise; end if;
    end;

    perform public.ef_admin_retention('root','{"years":8}');

    v_payload := jsonb_build_object(
        'start_at',((v_day-2)+time '08:00') at time zone 'Europe/Berlin',
        'end_at',((v_day-2)+time '17:00') at time zone 'Europe/Berlin',
        'destination','Fehlender Satz','purpose','Synthetische Fahrt','cost_center','TEST','overnight',false,
        'meals','{}'::jsonb);
    v_result := public.ef_claim_create('employee',v_payload);
    v_missing_rate_claim := (v_result->>'id')::uuid;
    assert (v_result->'allowances'->0->>'missing_rate')::boolean;
    begin
        perform public.ef_claim_transition('employee',jsonb_build_object('id',v_missing_rate_claim,'status','submitted'));
        raise exception 'Missing allowance rate accepted';
    exception when raise_exception then
        if sqlerrm not like '409|%Pauschal%' then raise; end if;
    end;
    assert (select status from claims where id=v_missing_rate_claim) = 'draft';

    v_expired_claim := (public.ef_claim_create('employee',v_payload || jsonb_build_object(
        'start_at',((v_day-200)+time '08:00') at time zone 'Europe/Berlin',
        'end_at',((v_day-200)+time '17:00') at time zone 'Europe/Berlin',
        'destination','Abgelaufene Einreichungsfrist'))->>'id')::uuid;
    begin
        perform public.ef_claim_transition('employee',jsonb_build_object('id',v_expired_claim,'status','submitted'));
        raise exception 'Expired claim accepted';
    exception when raise_exception then
        if sqlerrm not like '422|%Einreichungsfrist%abgelaufen%' then raise; end if;
    end;

    perform public.ef_admin_add_rate('accountant',jsonb_build_object('valid_from',v_day-1,
        'partial_cents',1400,'full_cents',2800));
    v_allowance_claim.start_at := (v_day+time '09:00') at time zone 'Europe/Berlin';
    v_allowance_claim.end_at := (v_day+time '17:00') at time zone 'Europe/Berlin';
    v_allowance_claim.overnight := false;
    v_allowance_claim.meals := '{}';
    assert allowances(v_allowance_claim) = '[]';
    v_allowance_claim.start_at := (v_day+time '20:00') at time zone 'Europe/Berlin';
    v_allowance_claim.end_at := (v_day+1+time '06:00') at time zone 'Europe/Berlin';
    assert allowances(v_allowance_claim)->0->>'day' = (v_day+1)::text;
    assert (allowances(v_allowance_claim)->0->>'cents')::int = 1400;
    v_allowance_claim.overnight := true;
    v_allowance_claim.end_at := (v_day+2+time '06:00') at time zone 'Europe/Berlin';
    perform public.ef_admin_add_rate('accountant',jsonb_build_object('valid_from',v_day+1,
        'partial_cents',1500,'full_cents',3000));
    v_allowance_claim.meals := jsonb_build_object(v_day::text,jsonb_build_object('lunch',true,'dinner',true));
    v_result := allowances(v_allowance_claim);
    assert jsonb_array_length(v_result) = 3;
    assert (v_result->0->>'cents')::int = 0;
    assert (v_result->1->>'cents')::int = 3000;
    assert (v_result->2->>'cents')::int = 1500;
    v_allowance_claim.end_at := (v_day+2)::timestamp at time zone 'Europe/Berlin';
    v_result := allowances(v_allowance_claim);
    assert jsonb_array_length(v_result) = 2, 'No allowance on a day with zero absence';
    assert v_result->1->>'tier' = 'full';
    assert (v_result->1->>'cents')::int = 3000;
    perform assert_receipt_date(v_allowance_claim, v_day, false);
    begin
        perform assert_receipt_date(v_allowance_claim, v_day - 1, false);
        raise exception 'Ordinary receipt accepted before the trip';
    exception when raise_exception then
        if sqlerrm not like '422|%' then raise; end if;
    end;
    begin
        perform assert_receipt_date(v_allowance_claim, v_day - 91, true);
        raise exception 'Transport ticket accepted before the 90-day boundary';
    exception when raise_exception then
        if sqlerrm not like '422|%' then raise; end if;
    end;
    v_payload := jsonb_build_object(
        'start_at',(v_day+time '08:00') at time zone 'Europe/Berlin',
        'end_at',(v_day+time '17:00') at time zone 'Europe/Berlin',
        'destination','Testziel','purpose','Testfahrt','cost_center','TEST','overnight',false,
        'meals',jsonb_build_object(v_day::text,jsonb_build_object('breakfast',true)));
    v_result := public.ef_claim_create('employee',v_payload);
    v_claim := (v_result->>'id')::uuid;
    v_revision := (v_result->>'revision')::bigint;
    assert v_revision = 0;
    assert jsonb_array_length(public.ef_claim_list('employee','{"search":"testziel","status_filter":"draft"}')) = 1;
    assert jsonb_array_length(public.ef_claim_list('employee','{"search":"Anderes Ziel"}')) = 0;
    assert jsonb_array_length(public.ef_claim_list('accountant','{"search":"testziel","inbox":true}')) = 0;
    v_result := public.ef_claim_edit('employee',v_payload ||
        jsonb_build_object('id',v_claim,'revision',v_revision,'purpose','Aktualisierter Reiseanlass'));
    assert (v_result->>'revision')::bigint = v_revision + 1;
    begin
        perform public.ef_claim_transition('employee',jsonb_build_object(
            'id',v_claim,'revision',v_revision,'status','submitted'));
        raise exception 'Stale version accepted';
    exception when raise_exception then
        if sqlerrm not like '409|%' then raise; end if;
    end;
    assert (select status from claims where id=v_claim) = 'draft';
    assert v_result->>'status' = 'draft';
    assert (v_result->'allowances'->0->>'cents')::int = 840;
    begin
        perform public.ef_claim_create('employee',v_payload);
        raise exception 'Overlapping trip accepted';
    exception when exclusion_violation then null;
    end;
    v_rate_draft := (public.ef_claim_create('accountant',v_payload)->>'id')::uuid;
    v_claim2 := (public.ef_claim_create('root',v_payload)->>'id')::uuid;
    perform public.ef_claim_transition('root',jsonb_build_object('id',v_claim2,'status','submitted'));
    assert public.ef_claim_transition('accountant',jsonb_build_object('id',v_claim2,'status','approved'))
        ->>'status' = 'approved';

    perform public.ef_claim_reserve_file('employee',jsonb_build_object('id',v_claim,'object_path','synthetic/file'));
    v_result := public.ef_claim_add_receipt('employee',jsonb_build_object(
        'id',v_claim,'object_path','synthetic/file','filename','synthetic.pdf','media_type','application/pdf',
        'receipt_date',v_day-90,'is_ticket',true,'category','transport','gross_cents',135,'vat_rate',19));
    assert v_result->'receipts'->0->>'net_cents' = '113';
    assert v_result->'receipts'->0->>'vat_cents' = '22';

    perform public.ef_claim_transition('employee',jsonb_build_object('id',v_claim,'status','submitted'));
    perform public.ef_admin_add_rate('accountant',jsonb_build_object('valid_from',v_day,
        'partial_cents',1600,'full_cents',3200));
    assert public.ef_claim_detail('accountant',jsonb_build_object('id',v_rate_draft))
        ->'allowances'->0->>'cents' = '960', 'Draft preview follows the new rates';
    assert public.ef_claim_detail('employee',jsonb_build_object('id',v_claim))
        ->'allowances'->0->>'cents' = '840', 'Submitted snapshot is stable';
    assert public.ef_claim_detail('root',jsonb_build_object('id',v_claim2))
        ->'allowances'->0->>'cents' = '840', 'Approved snapshot is stable';
    perform public.ef_admin_add_rate('accountant',jsonb_build_object('valid_from',v_day,
        'partial_cents',1400,'full_cents',2800));
    assert jsonb_array_length(public.ef_claim_list('accountant','{"search":"testziel","inbox":true,"status_filter":"submitted"}')) = 0;
    assert jsonb_array_length(public.ef_claim_list('manager','{"search":"testziel","inbox":true,"status_filter":"submitted"}')) = 1;
    begin
        perform public.ef_claim_transition('employee',jsonb_build_object('id',v_claim,'status','approved'));
        raise exception 'Self-approval accepted';
    exception when raise_exception then
        if sqlerrm not like '403|%' then raise; end if;
    end;
    begin
        perform public.ef_claim_transition('manager',jsonb_build_object('id',v_claim,'status','rejected'));
        raise exception 'Rejection without reason accepted';
    exception when raise_exception then
        if sqlerrm not like '422|%' then raise; end if;
    end;
    perform public.ef_claim_transition('manager',jsonb_build_object('id',v_claim,'status','rejected','reason','Beleg prüfen'));
    perform public.ef_claim_transition('employee',jsonb_build_object('id',v_claim,'status','submitted'));
    perform public.ef_admin_edit_account('root',v_setup || jsonb_build_object(
        'id',v_manager,'email','manager@example.test','personnel_no','T001','manager_id',v_root,
        'role','supervisor','active',false));
    assert (select approver_id from claims where id=v_claim) = v_root;
    perform public.ef_claim_transition('root',jsonb_build_object('id',v_claim,'status','approved'));
    perform public.ef_claim_transition('accountant',jsonb_build_object('id',v_claim,'status','released'));
    perform public.ef_admin_delete_account('root',jsonb_build_object('id',v_manager));
    assert exists (
        select from jsonb_array_elements(public.ef_claim_detail('employee',jsonb_build_object('id',v_claim))
            ->'history') h where h->>'actor_name' = 'Synthetic' and h->>'reason' = 'Beleg prüfen'
    ), 'The recorded actor name must survive account deletion';
    perform public.ef_reports('create_export','accountant',jsonb_build_object('id',v_export));
    perform public.ef_reports('create_export','accountant',jsonb_build_object('id',v_export));
    assert (select count(*) from export_entries where claim_id=v_claim) = 1;
    perform public.ef_admin_add_rate('accountant',jsonb_build_object('valid_from',v_day,
        'partial_cents',1600,'full_cents',3200));
    assert public.ef_claim_detail('employee',jsonb_build_object('id',v_claim))
        ->'allowances'->0->>'cents' = '840', 'Released snapshot is stable';
    assert (select total_cents from export_entries where claim_id=v_claim) = 975;
    begin
        perform public.ef_reports('create_export','accountant',jsonb_build_object('id',gen_random_uuid()));
        raise exception 'Same claim exported into two batches';
    exception when raise_exception then
        if sqlerrm not like '409|%' then raise; end if;
    end;
    assert jsonb_array_length(public.ef_reports('overview','accountant',jsonb_build_object(
        'since',berlin_date(now()),'until',berlin_date(now())))) = 2;
    assert public.ef_reports('privacy','employee')->'account'->>'email' = 'employee@example.test';

    begin
        perform public.ef_admin_delete_account('root',jsonb_build_object('id',v_employee));
        raise exception 'Retention hold not enforced';
    exception when raise_exception then
        if sqlerrm not like '409|%' then raise; end if;
    end;
    update sessions set last_active=now()-interval '30 minutes' where account_id=v_employee;
    begin
        perform public.ef_identity('current','employee');
        raise exception 'Idle session not expired';
    exception when raise_exception then
        if sqlerrm not like '401|%' then raise; end if;
    end;
    update claims set released_at=now()-interval '10 years' where id=v_claim;
    assert public.ef_retention('due') @> '["synthetic/file"]';
    assert not exists (select from claims where id=v_claim);
    assert not exists (select from export_entries where claim_id=v_claim);
    perform public.ef_retention('ack_files','{"paths":["synthetic/file"]}');
    assert not exists (select from receipt_files where object_path='synthetic/file');
end $$;
set local role authenticated;
do $$
begin
    begin
        perform id from expenseflow.claims limit 1;
        raise exception 'Direct access to private claims was allowed for authenticated';
    exception when insufficient_privilege then null;
    end;
    begin
        perform public.ef_identity('current', null);
        raise exception 'Direct application RPC access was allowed for authenticated';
    exception when insufficient_privilege then null;
    end;
    begin
        perform public.ef_claim_list(null);
        raise exception 'Direct application RPC access was allowed for authenticated';
    exception when insufficient_privilege then null;
    end;
    begin
        perform public.ef_admin_centers(null);
        raise exception 'Direct application RPC access was allowed for authenticated';
    exception when insufficient_privilege then null;
    end;
    begin
        perform public.ef_reports('privacy', null);
        raise exception 'Direct application RPC access was allowed for authenticated';
    exception when insufficient_privilege then null;
    end;
    begin
        perform public.ef_retention('due');
        raise exception 'Direct application RPC access was allowed for authenticated';
    exception when insufficient_privilege then null;
    end;
end $$;
reset role;
rollback;

\ir allowance_seed.sql
