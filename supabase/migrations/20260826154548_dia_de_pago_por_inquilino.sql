-- Día del mes en que cada inquilino paga. Sale de su fecha de entrada, que es
-- lo que suele marcar el ciclo de cobro; si no la hay, el día 1.
alter table public.tenants
  add column if not exists payment_day smallint not null default 1
  check (payment_day between 1 and 31);

update public.tenants
   set payment_day = extract(day from move_in_date)::smallint
 where move_in_date is not null;
