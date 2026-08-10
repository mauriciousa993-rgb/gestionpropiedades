-- Mismas reglas de acceso, evaluación más barata: envolver auth.uid() en
-- (select ...) hace que Postgres lo calcule una vez por consulta en lugar
-- de una vez por fila.
drop policy if exists propietario_todo_properties on public.properties;
create policy propietario_todo_properties on public.properties
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists propietario_todo_rooms on public.rooms;
create policy propietario_todo_rooms on public.rooms
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists propietario_todo_tenants on public.tenants;
create policy propietario_todo_tenants on public.tenants
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists propietario_todo_payments on public.payments;
create policy propietario_todo_payments on public.payments
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists propietario_todo_utility_bills on public.utility_bills;
create policy propietario_todo_utility_bills on public.utility_bills
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists propietario_todo_utility_shares on public.utility_shares;
create policy propietario_todo_utility_shares on public.utility_shares
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists propietario_todo_expenses on public.expenses;
create policy propietario_todo_expenses on public.expenses
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
