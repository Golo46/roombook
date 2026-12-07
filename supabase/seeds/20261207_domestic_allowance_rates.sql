-- Inlandssätze nach § 9 Abs. 4a EStG. Manuell ausführen, unabhängig von Migrationen.
-- Die vier bekannten abweichenden Sätze der Abnahme vom 07.12.2026 sind unten dokumentiert.
-- Dieser einzelne DO-Block läuft atomar. Gleichzeitige Stammdatenänderungen warten.
do $seed$
begin
    lock table expenseflow.allowance_rates in share row exclusive mode;

    insert into expenseflow.allowance_rates (valid_from, partial_cents, full_cents)
    values (date '2014-01-01', 1200, 2400),
           (date '2020-01-01', 1400, 2800)
    on conflict (valid_from) do nothing;

    update expenseflow.allowance_rates as rate
       set partial_cents = 1400, full_cents = 2800
      from (values (date '2026-04-12', 2000, 5000),
                   (date '2026-07-01', 2500, 5500),
                   (date '2026-08-01', 2500, 5500),
                   (date '2026-12-16',  200, 4300)
           ) as captured(valid_from, partial_cents, full_cents)
     where (rate.valid_from, rate.partial_cents, rate.full_cents) =
           (captured.valid_from, captured.partial_cents, captured.full_cents);

    if exists (
        select 1
        from expenseflow.allowance_rates
        where valid_from between date '2014-01-01' and date '2027-12-31'
          and (partial_cents, full_cents) <>
              (case when valid_from < date '2020-01-01' then 1200 else 1400 end,
               case when valid_from < date '2020-01-01' then 2400 else 2800 end)
    ) then
        raise exception 'Abweichender Pauschalensatz im Prüfzeitraum. Stammdaten erneut prüfen.';
    end if;
end;
$seed$;
