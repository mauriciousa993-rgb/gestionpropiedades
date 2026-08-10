-- Índices sobre owner_id: todas las consultas de la app filtran por esa
-- columna a través del RLS y ninguna tabla la tenía indexada.
create index if not exists idx_properties_owner     on public.properties     (owner_id);
create index if not exists idx_rooms_owner          on public.rooms          (owner_id);
create index if not exists idx_tenants_owner        on public.tenants        (owner_id);
create index if not exists idx_payments_owner       on public.payments       (owner_id);
create index if not exists idx_utility_bills_owner  on public.utility_bills  (owner_id);
create index if not exists idx_utility_shares_owner on public.utility_shares (owner_id);
create index if not exists idx_expenses_owner       on public.expenses       (owner_id);

-- Claves foráneas de payments que no tenían índice de cobertura.
create index if not exists idx_payments_property on public.payments (property_id);
create index if not exists idx_payments_room     on public.payments (room_id);
