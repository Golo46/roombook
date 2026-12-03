set search_path = expenseflow, extensions, pg_catalog;

create or replace function expenseflow.allowances(p_claim claims) returns jsonb
language sql stable set search_path = expenseflow, pg_catalog as $$
    with bounds as (
        select berlin_date(p_claim.start_at) as first_day,
               berlin_date(p_claim.end_at) -
                   case when (p_claim.end_at at time zone 'Europe/Berlin')::time = time '00:00'
                        then 1 else 0 end as last_day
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
                when p_claim.overnight
                     and p_claim.start_at <= (day::timestamp at time zone 'Europe/Berlin')
                     and p_claim.end_at >= ((day + 1)::timestamp at time zone 'Europe/Berlin') then 'full'
                when p_claim.overnight then 'partial'
                when not p_claim.overnight and portion_rank = 1
                     and p_claim.end_at - p_claim.start_at > interval '8 hours' then 'partial'
            end as tier,
            case when not p_claim.overnight then coalesce((
                select count(*) filter (where (value->>'breakfast')::boolean)::int * 20
                    + count(*) filter (where (value->>'lunch')::boolean)::int * 40
                    + count(*) filter (where (value->>'dinner')::boolean)::int * 40
                  from jsonb_each(p_claim.meals) meal
                 where meal.key::date between first_day and last_day), 0)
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

alter table expenseflow.claim_history add column actor_name text;

update expenseflow.claim_history h set actor_name = a.name
from expenseflow.accounts a where a.id = h.actor_id;

create function expenseflow.capture_claim_history_actor() returns trigger
language plpgsql set search_path = expenseflow, pg_catalog as $$
begin
    select name into new.actor_name from accounts where id = new.actor_id;
    return new;
end $$;

create trigger claim_history_actor_snapshot before insert on expenseflow.claim_history
for each row execute function expenseflow.capture_claim_history_actor();

create or replace function expenseflow.claim_json(p_claim claims) returns jsonb
language sql stable set search_path = expenseflow, pg_catalog as $$
    select to_jsonb(p_claim) || jsonb_build_object(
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

