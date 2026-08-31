-- Gastos que se pagan una vez al año (IBI, seguro, comunidad anual...).
-- Se guarda UN solo registro con el importe y la fecha reales de pago, y el
-- periodo que cubre. Los informes deciden si lo muestran en el mes que se
-- pagó (caja) o repartido entre los meses que cubre (prorrateado).
alter table public.expenses
  add column if not exists recurrence text not null default 'unico'
  check (recurrence in ('unico', 'anual'));

alter table public.expenses
  add column if not exists covers_from date;

alter table public.expenses
  add column if not exists covers_to date;

-- Un gasto anual tiene que decir qué periodo cubre, y en orden.
alter table public.expenses
  drop constraint if exists expenses_cobertura_valida;

alter table public.expenses
  add constraint expenses_cobertura_valida check (
    recurrence <> 'anual'
    or (covers_from is not null and covers_to is not null and covers_to >= covers_from)
  );

-- Para buscar rápido los gastos anuales que tocan un mes concreto.
create index if not exists idx_expenses_cobertura
  on public.expenses (owner_id, covers_from, covers_to)
  where recurrence = 'anual';
