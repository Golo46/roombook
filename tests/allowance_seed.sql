\set ON_ERROR_STOP on
begin;
set local search_path = expenseflow, extensions, public;

-- Ausschließlich im isolierten CI-Stack ausführen. Alle Fixtures werden zurückgerollt.
\ir ../supabase/seeds/20261207_domestic_allowance_rates.sql
do $$
begin
    assert (select count(*) from allowance_rates) = 2, 'Grundbestand auf leerer Datenbank';
end
$$;

insert into allowance_rates (valid_from, partial_cents, full_cents) values
    ('2025-01-01', 1400, 2800),
    ('2026-04-12', 2000, 5000), ('2026-07-01', 2500, 5500),
    ('2026-08-01', 2500, 5500), ('2026-12-16', 200, 4300);
\ir ../supabase/seeds/20261207_domestic_allowance_rates.sql
\ir ../supabase/seeds/20261207_domestic_allowance_rates.sql

do $$
declare
    v_case record;
    v_trip claims;
    v_days jsonb;
    v_cents jsonb;
begin
    assert (select count(*) from allowance_rates) = 7, 'Stichtage erhalten, keine Duplikate';
    assert (select count(*) from allowance_rates
        where valid_from >= date '2020-01-01' and (partial_cents, full_cents) = (1400, 2800)) = 6;
    assert (select (partial_cents, full_cents) = (1200, 2400) from allowance_rates
        where valid_from = date '2014-01-01');
    assert not exists (
        select from generate_series(timestamp '2014-01-01', timestamp '2027-12-31', interval '1 day') d(day)
        left join lateral (
            select partial_cents, full_cents from allowance_rates where valid_from <= d.day::date
            order by valid_from desc limit 1
        ) r on true
        where (r.partial_cents, r.full_cents) is distinct from
              (case when d.day < timestamp '2020-01-01' then 1200 else 1400 end,
               case when d.day < timestamp '2020-01-01' then 2400 else 2800 end)
    ), 'Amtliche Tagessätze für den gesamten Zeitraum';

    for v_case in select * from (values
        ('Januar 2026', '2026-01-15 08:00+01', '2026-01-15 17:00+01', false, '{}', '[1400]'),
        ('Juni 2026', '2026-06-15 08:00+02', '2026-06-15 17:00+02', false, '{}', '[1400]'),
        ('Dezember 2026', '2026-12-20 08:00+01', '2026-12-20 17:00+01', false, '{}', '[1400]'),
        ('Historische Reise', '2018-06-12 08:00+02', '2018-06-12 17:00+02', false, '{}', '[1200]'),
        ('Teilweise fehlender Satz', '2013-12-31 16:00+01', '2014-01-01 10:00+01', true, '{}', '[null,1200]'),
        ('Genau acht Stunden ohne Satz', '2013-12-29 08:00+01', '2013-12-29 16:00+01', false, '{}', '[]'),
        ('Mehr als acht Stunden', '2026-06-15 08:00+02', '2026-06-15 16:01+02', false, '{}', '[1400]'),
        ('Mehrtägig mit Mahlzeiten', '2026-06-14 08:00+02', '2026-06-16 12:00+02', true,
         '{"2026-06-14":{"breakfast":true},"2026-06-15":{"lunch":true,"dinner":true}}', '[840,560,1400]'),
        ('Wechsel des amtlichen Satzes', '2019-12-30 08:00+01', '2020-01-02 12:00+01',
         true, '{}', '[1200,2400,2800,1400]'),
        ('Jahreswechsel 2026/27', '2026-12-31 08:00+01', '2027-01-02 12:00+01', true, '{}', '[1400,2800,1400]'),
        ('7 Stunden und 59 Minuten', '2026-10-20 09:00+02', '2026-10-20 16:59+02', false, '{}', '[]'),
        ('Genau 8 Stunden', '2026-10-21 09:00+02', '2026-10-21 17:00+02', false, '{}', '[]'),
        ('8 Stunden und 1 Minute', '2026-10-22 09:00+02', '2026-10-22 17:01+02', false, '{}', '[1400]'),
        ('Winterzeit genau acht Stunden', '2026-10-25 02:30+01', '2026-10-25 10:30+01', false, '{}', '[]'),
        ('Winterzeit neun Stunden', '2026-10-25 02:30+02', '2026-10-25 10:30+01', false, '{}', '[1400]')
    ) as cases(label, start_at, end_at, overnight, meals, expected)
    loop
        v_trip.start_at := v_case.start_at::timestamptz;
        v_trip.end_at := v_case.end_at::timestamptz;
        v_trip.overnight := v_case.overnight;
        v_trip.meals := v_case.meals::jsonb;
        v_days := allowances(v_trip);
        select coalesce(jsonb_agg(day.value->'cents' order by day.pos), '[]') into v_cents
        from jsonb_array_elements(v_days) with ordinality as day(value, pos);
        assert v_cents = v_case.expected::jsonb, v_case.label;
        if v_case.label = 'Teilweise fehlender Satz' then
            assert v_days->0->>'day' = '2013-12-31'
                and (v_days->0->>'missing_rate')::boolean
                and not (v_days->1->>'missing_rate')::boolean;
        end if;
    end loop;
end
$$;

rollback;
