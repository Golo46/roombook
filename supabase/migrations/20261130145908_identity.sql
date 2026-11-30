create schema expenseflow;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists btree_gist with schema extensions;
set search_path = expenseflow, extensions, public;

create type account_role as enum ('employee', 'supervisor', 'accounting', 'admin');

create table cost_centers (
    code text primary key check (code ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,23}$'),
    name text not null check (length(btrim(name)) between 1 and 100),
    active boolean not null default true
);

create table accounts (
    id uuid primary key default gen_random_uuid(),
    email text not null unique check (email = lower(btrim(email))),
    name text not null check (length(btrim(name)) between 1 and 120),
    personnel_no text not null unique check (length(btrim(personnel_no)) between 1 and 30),
    cost_center text not null references cost_centers,
    role account_role not null,
    manager_id uuid references accounts on delete restrict,
    executive boolean not null default false,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    check ((manager_id is null) = executive),
    check (manager_id is distinct from id)
);
create unique index only_one_executive on accounts (executive) where executive;
create index account_manager on accounts (manager_id);

create table passwords (
    account_id uuid primary key references accounts on delete cascade,
    password_hash text not null,
    must_change boolean not null default true,
    failed_attempts integer not null default 0 check (failed_attempts between 0 and 5),
    locked_until timestamptz
);

create table sessions (
    token_hash bytea primary key,
    account_id uuid not null references accounts on delete cascade,
    last_active timestamptz not null default clock_timestamp()
);
create index session_account on sessions (account_id);
create index session_activity on sessions (last_active);

create table settings (
    singleton boolean primary key default true check (singleton),
    retention_years integer check (retention_years between 1 and 99)
);
insert into settings (singleton) values (true);

create function fail(code int, explanation text) returns void
language plpgsql set search_path = pg_catalog as $$
begin
    raise exception '%|%', code, explanation;
end $$;

create function hash_password(p_password text) returns text
language plpgsql set search_path = expenseflow, extensions, pg_catalog as $$
begin
    if p_password is null or length(p_password) < 12 or octet_length(p_password) > 72 then
        perform fail(422, 'Das Passwort benötigt mindestens 12 Zeichen und darf höchstens 72 UTF-8-Bytes haben.');
    end if;
    return crypt(p_password, gen_salt('bf', 11));
end $$;

create function actor(p_token text, p_allow_initial boolean default false) returns accounts
language plpgsql set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_account accounts;
    v_hash bytea := digest(coalesce(p_token, ''), 'sha256');
begin
    update sessions s
       set last_active = clock_timestamp()
      from accounts a, passwords p
     where s.token_hash = v_hash and a.id = s.account_id and p.account_id = a.id
       and a.active and s.last_active > clock_timestamp() - interval '30 minutes'
       and (p_allow_initial or not p.must_change)
    returning a.* into v_account;
    if not found then
        perform fail(401, 'Bitte melde dich erneut an und ändere gegebenenfalls dein Initialpasswort.');
    end if;
    return v_account;
end $$;

create function account_json(p_account accounts) returns jsonb
language sql immutable set search_path = pg_catalog as $$
    select to_jsonb(p_account);
$$;

create function password_state(p_account accounts) returns jsonb
language sql stable set search_path = expenseflow, pg_catalog as $$
    select account_json(p_account) || jsonb_build_object('must_change', p.must_change)
      from passwords p where p.account_id = p_account.id;
$$;

create function check_role(p_actor accounts, p_role account_role) returns void
language plpgsql immutable set search_path = expenseflow, pg_catalog as $$
begin
    if p_actor.role <> p_role then
        perform fail(403, 'Für diese Aktion fehlt die erforderliche Rolle.');
    end if;
end $$;

create function check_organization() returns void
language plpgsql set search_path = expenseflow, pg_catalog as $$
begin
    if not exists (select from accounts where active and role = 'admin') then
        perform fail(409, 'Mindestens ein Administrationskonto muss aktiv bleiben.');
    end if;
    if exists (
        with recursive chain(id, manager_id, visited, cycle) as (
            select id, manager_id, array[id], false from accounts
            union all
            select a.id, a.manager_id, c.visited || a.id, a.id = any(c.visited)
              from chain c join accounts a on a.id = c.manager_id
             where not c.cycle
        )
        select from chain where cycle
    ) then
        perform fail(409, 'Die Zuordnung der vorgesetzten Personen bildet einen Kreis.');
    end if;
end $$;

create function public.ef_identity(p_action text, p_token text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer
set search_path = expenseflow, extensions, pg_catalog as $$
declare
    v_user accounts;
    v_credential passwords;
    v_hash bytea := digest(coalesce(p_token, ''), 'sha256');
    v_password text := p_data->>'password';
    v_count integer;
    v_account_id uuid;
begin
    if p_action = 'bootstrap' then
        perform pg_advisory_xact_lock(8032001);
        if exists (select from accounts) then
            perform fail(409, 'Die Organisation ist bereits eingerichtet.');
        end if;
        insert into cost_centers(code, name)
        values (p_data->>'cost_center', p_data->>'cost_center_name');
        insert into accounts(email, name, personnel_no, cost_center, role, executive)
        values (lower(btrim(p_data->>'email')), btrim(p_data->>'name'), btrim(p_data->>'personnel_no'),
                p_data->>'cost_center', 'admin', true) returning * into v_user;
        insert into passwords(account_id, password_hash) values (v_user.id, hash_password(v_password));
        return account_json(v_user);
    elsif p_action = 'login' then
        select * into v_user from accounts where email = lower(btrim(p_data->>'email')) for share;
        if not found or not v_user.active then
            -- Fixed bcrypt cost even for unknown accounts.
            perform crypt(v_password, '$2a$11$abcdefghijklmnopqrstuu');
            return jsonb_build_object('signed_in', false);
        end if;
        select * into v_credential from passwords where account_id = v_user.id for update;
        if v_credential.locked_until > clock_timestamp() then
            perform crypt(v_password, '$2a$11$abcdefghijklmnopqrstuu');
            return jsonb_build_object('signed_in', false);
        end if;
        if crypt(v_password, v_credential.password_hash) <> v_credential.password_hash then
            v_count := case when v_credential.locked_until is not null then 1
                            else v_credential.failed_attempts + 1 end;
            update passwords set failed_attempts = v_count,
                locked_until = case when v_count = 5 then clock_timestamp() + interval '15 minutes' end
             where account_id = v_user.id;
            return jsonb_build_object('signed_in', false);
        end if;
        update passwords set failed_attempts = 0, locked_until = null where account_id = v_user.id;
        insert into sessions(token_hash, account_id) values (v_hash, v_user.id);
        return password_state(v_user);
    elsif p_action = 'logout' then
        delete from sessions where token_hash = v_hash;
        return 'null'::jsonb;
    end if;

    if p_action = 'change_password' then
        select account_id into v_account_id from sessions where token_hash=v_hash;
        if v_account_id is not null then
            -- Serialize changes for the same account before locking its session.
            perform pg_advisory_xact_lock(hashtextextended(v_account_id::text, 8032003));
        end if;
    end if;
    v_user := actor(p_token, true);
    if p_action = 'current' then
        return password_state(v_user);
    elsif p_action = 'change_password' then
        select * into v_credential from passwords where account_id = v_user.id for update;
        if crypt(p_data->>'current_password', v_credential.password_hash) <> v_credential.password_hash then
            perform fail(422, 'Das bisherige Passwort stimmt nicht.');
        end if;
        if crypt(v_password, v_credential.password_hash) = v_credential.password_hash then
            perform fail(422, 'Wähle ein anderes Passwort als bisher.');
        end if;
        update passwords set password_hash = hash_password(v_password), must_change = false
         where account_id = v_user.id;
        delete from sessions where account_id = v_user.id and token_hash <> v_hash;
        return password_state(v_user);
    end if;
    perform fail(404, 'Unbekannte Aktion.');
    return null;
end $$;

alter table cost_centers enable row level security;
alter table accounts enable row level security;
alter table passwords enable row level security;
alter table sessions enable row level security;
alter table settings enable row level security;
revoke all on schema expenseflow from public, anon, authenticated;
revoke all on function public.ef_identity(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.ef_identity(text, text, jsonb) to service_role;
