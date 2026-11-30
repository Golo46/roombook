\set ON_ERROR_STOP on
begin;
set local search_path = expenseflow, extensions, public;

-- Synthetic data for a fresh local instance. Configure no hosted endpoint for this fixture.
do $$
declare
    h text;
    a uuid;
    m uuid;
    v_employee_ids uuid[];
    v_sample_day date := berlin_date(now())-1;
begin
    if exists (select from accounts) then
        raise exception 'The benchmark requires an empty local ExpenseFlow database.';
    end if;
    h := hash_password('Local synthetic benchmark 2026');
    insert into cost_centers(code,name) values ('TEST','Synthetische Lasttestdaten');
    insert into accounts(email,name,personnel_no,cost_center,role,executive)
    values ('bench-admin@example.test','Testadministration','B000','TEST','admin',true) returning id into a;
    insert into accounts(email,name,personnel_no,cost_center,role,manager_id)
    values ('bench-manager@example.test','Testvorgesetzte Person','B001','TEST','supervisor',a) returning id into m;
    insert into accounts(email,name,personnel_no,cost_center,role,manager_id)
    values ('bench-accounting@example.test','Testbuchhaltung','B002','TEST','accounting',a);
    insert into accounts(email,name,personnel_no,cost_center,role,manager_id)
    select 'bench-'||i||'@example.test','Testperson '||i,'B'||lpad(i::text,3,'0'),'TEST','employee',m
      from generate_series(3,299) i;
    insert into passwords(account_id,password_hash,must_change) select id,h,false from accounts;
    select array_agg(id order by personnel_no) into v_employee_ids from accounts where role='employee';
    insert into claims(employee_id,approver_id,start_at,end_at,destination,purpose,cost_center,status,allowance_snapshot,released_at)
    select v_employee_ids[(i % 297)+1],m,
           (v_sample_day-(i/297)+time '09:00') at time zone 'Europe/Berlin',
           (v_sample_day-(i/297)+time '11:00') at time zone 'Europe/Berlin',
           'Synthetisches Reiseziel '||i,'Synthetische Benchmarkreise','TEST',
           (case i % 4 when 0 then 'released' when 1 then 'approved'
               when 2 then 'submitted' else 'draft' end)::claim_status,
           case when i % 4 <> 3 then jsonb_build_array(jsonb_build_object(
               'day', v_sample_day-(i/297), 'tier', 'partial', 'rate_from', v_sample_day-100,
               'missing_rate', false, 'cents', 1400)) end,
           case when i % 4 = 0 then (v_sample_day-(i/297)+time '14:00') at time zone 'Europe/Berlin' end
      from generate_series(0,9999) i;
end $$;
commit;
