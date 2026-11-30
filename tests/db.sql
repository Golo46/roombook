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
    v_export uuid := gen_random_uuid();
    v_payload jsonb;
    v_result jsonb;
    v_allowance_claim claims;
    v_day date := berlin_date(now())-5;
    v_setup jsonb := '{"name":"Synthetic","cost_center":"TEST","active":true,"password":"Synthetic account password 0"}';
    v_password text := 'Synthetic account password 0';
begin
    if has_function_privilege('anon','public.ef_claims(text,text,jsonb)','execute') or
       has_function_privilege('authenticated','public.ef_identity(text,text,jsonb)','execute') then
        raise exception 'Unexpected client-side RPC permission';
    end if;
    v_root := (public.ef_identity('bootstrap',null,v_setup ||
        '{"email":"root@example.test","personnel_no":"T000","cost_center_name":"Test"}')->>'id')::uuid;
    assert (public.ef_identity('login','root',jsonb_build_object('email','root@example.test','password',v_password))
        ->>'must_change')::boolean;
    begin
        perform public.ef_admin('accounts','root');
        raise exception 'Initial password bypassed';
    exception when raise_exception then
        if sqlerrm not like '401|%' then raise; end if;
    end;
    perform public.ef_identity('change_password','root',jsonb_build_object(
        'current_password',v_password,'password','Synthetic replacement password'));
    v_manager := (public.ef_admin('create_account','root',v_setup || jsonb_build_object(
        'email','manager@example.test','personnel_no','T001','manager_id',v_root,'role','supervisor'))->>'id')::uuid;
    v_employee := (public.ef_admin('create_account','root',v_setup || jsonb_build_object(
        'email','employee@example.test','personnel_no','T002','manager_id',v_manager,'role','employee'))->>'id')::uuid;
    v_accounting := (public.ef_admin('create_account','root',v_setup || jsonb_build_object(
        'email','accounting@example.test','personnel_no','T003','manager_id',v_root,'role','accounting'))->>'id')::uuid;
    begin
        perform public.ef_admin('edit_account','root',v_setup || jsonb_build_object(
          'id',v_manager,'email','manager@example.test','personnel_no','T001','manager_id',v_employee,'role','supervisor'));
        raise exception 'Organization cycle accepted';
    exception when raise_exception then
        if sqlerrm not like '409|%' then raise; end if;
    end;
    for i in 1..5 loop
        assert not (public.ef_identity('login','employee',jsonb_build_object(
            'email','employee@example.test','password','wrong'))->>'signed_in')::boolean;
    end loop;
    assert not (public.ef_identity('login','employee',jsonb_build_object(
        'email','employee@example.test','password',v_password))->>'signed_in')::boolean;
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

    perform public.ef_admin('retention','root','{"years":8}');
    perform public.ef_admin('add_rate','accountant',jsonb_build_object('valid_from',v_day-1,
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
    perform public.ef_admin('add_rate','accountant',jsonb_build_object('valid_from',v_day+1,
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
    v_payload := jsonb_build_object(
        'start_at',(v_day+time '08:00') at time zone 'Europe/Berlin',
        'end_at',(v_day+time '17:00') at time zone 'Europe/Berlin',
        'destination','Testziel','purpose','Testfahrt','cost_center','TEST','overnight',false,
        'meals',jsonb_build_object(v_day::text,jsonb_build_object('breakfast',true)));
    v_result := public.ef_claims('create','employee',v_payload);
    v_claim := (v_result->>'id')::uuid;
    assert v_result->>'status' = 'draft';
    assert (v_result->'allowances'->0->>'cents')::int = 840;
    begin
        perform public.ef_claims('create','employee',v_payload);
        raise exception 'Overlapping trip accepted';
    exception when exclusion_violation then null;
    end;
    v_claim2 := (public.ef_claims('create','root',v_payload)->>'id')::uuid;
    perform public.ef_claims('transition','root',jsonb_build_object('id',v_claim2,'status','submitted'));
    assert public.ef_claims('transition','accountant',jsonb_build_object('id',v_claim2,'status','approved'))
        ->>'status' = 'approved';

    perform public.ef_claims('reserve_file','employee',jsonb_build_object('id',v_claim,'object_path','synthetic/file'));
    v_result := public.ef_claims('add_receipt','employee',jsonb_build_object(
        'id',v_claim,'object_path','synthetic/file','filename','synthetic.pdf','media_type','application/pdf',
        'receipt_date',v_day-90,'is_ticket',true,'category','transport','gross_cents',135,'vat_rate',19));
    assert v_result->'receipts'->0->>'net_cents' = '113';
    assert v_result->'receipts'->0->>'vat_cents' = '22';

    perform public.ef_claims('transition','employee',jsonb_build_object('id',v_claim,'status','submitted'));
    begin
        perform public.ef_claims('transition','employee',jsonb_build_object('id',v_claim,'status','approved'));
        raise exception 'Self-approval accepted';
    exception when raise_exception then
        if sqlerrm not like '403|%' then raise; end if;
    end;
    begin
        perform public.ef_claims('transition','manager',jsonb_build_object('id',v_claim,'status','rejected'));
        raise exception 'Rejection without reason accepted';
    exception when raise_exception then
        if sqlerrm not like '422|%' then raise; end if;
    end;
    perform public.ef_claims('transition','manager',jsonb_build_object('id',v_claim,'status','rejected','reason','Beleg prüfen'));
    perform public.ef_claims('transition','employee',jsonb_build_object('id',v_claim,'status','submitted'));
    perform public.ef_admin('edit_account','root',v_setup || jsonb_build_object(
        'id',v_manager,'email','manager@example.test','personnel_no','T001','manager_id',v_root,
        'role','supervisor','active',false));
    assert (select approver_id from claims where id=v_claim) = v_root;
    perform public.ef_claims('transition','root',jsonb_build_object('id',v_claim,'status','approved'));
    perform public.ef_claims('transition','accountant',jsonb_build_object('id',v_claim,'status','released'));
    perform public.ef_admin('delete_account','root',jsonb_build_object('id',v_manager));
    assert exists (
        select from jsonb_array_elements(public.ef_claims('detail','employee',jsonb_build_object('id',v_claim))
            ->'history') h where h->>'actor_name' = 'Synthetic' and h->>'reason' = 'Beleg prüfen'
    ), 'The recorded actor name must survive account deletion';
    perform public.ef_reports('create_export','accountant',jsonb_build_object('id',v_export));
    perform public.ef_reports('create_export','accountant',jsonb_build_object('id',v_export));
    assert (select count(*) from export_entries where claim_id=v_claim) = 1;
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
        perform public.ef_admin('delete_account','root',jsonb_build_object('id',v_employee));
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
rollback;
