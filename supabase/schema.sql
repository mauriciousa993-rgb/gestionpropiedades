-- =====================================================================
-- Gestión de Propiedades — esquema completo de la base de datos
-- =====================================================================
-- Estado objetivo del proyecto Supabase. Ejecutar este fichero sobre una
-- base de datos vacía la deja lista para la app (tablas, RLS, políticas,
-- índices y el bucket de recibos).
--
-- Cada fila pertenece a un usuario a través de `owner_id`, que se rellena
-- solo con `default auth.uid()`. Por eso el cliente nunca lo envía en los
-- insert (ver src/data/api.ts). El RLS impide leer o tocar filas ajenas.
--
-- Regenerar tras cambiar el esquema en Supabase.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PROPIEDADES
-- ---------------------------------------------------------------------
create table if not exists public.properties (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null,
  address      text,
  rental_type  text not null default 'completa'
               check (rental_type in ('completa', 'habitaciones')),
  bedrooms     integer not null default 0,
  bathrooms    integer not null default 0,
  monthly_rent numeric(10, 2),
  notes        text,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- HABITACIONES (solo para propiedades de tipo 'habitaciones')
-- ---------------------------------------------------------------------
create table if not exists public.rooms (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  property_id  uuid not null references public.properties (id) on delete cascade,
  name         text not null,
  area_m2      numeric(6, 2),
  monthly_rent numeric(10, 2),
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- INQUILINOS
-- ---------------------------------------------------------------------
create table if not exists public.tenants (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  full_name       text not null,
  phone           text,
  email           text,
  move_in_date    date,
  id_document_url text,
  notes           text,
  -- Un inquilino ocupa un piso entero (property_id) o una habitación (room_id).
  property_id     uuid references public.properties (id) on delete set null,
  room_id         uuid references public.rooms (id) on delete set null,
  status          text not null default 'activo'
                  check (status in ('activo', 'inactivo')),
  -- Día del mes en que le toca pagar; alimenta el calendario de cobros.
  payment_day     smallint not null default 1
                  check (payment_day between 1 and 31),
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- PAGOS (cobros de alquiler, admite pagos parciales)
-- ---------------------------------------------------------------------
create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tenant_id   uuid references public.tenants (id) on delete set null,
  property_id uuid references public.properties (id) on delete set null,
  room_id     uuid references public.rooms (id) on delete set null,
  period      text,                        -- 'AAAA-MM'
  due_date    date,
  amount_due  numeric(10, 2) not null default 0,
  amount_paid numeric(10, 2) not null default 0,
  paid_date   date,
  status      text not null default 'pendiente'
              check (status in ('pendiente', 'parcial', 'pagado')),
  receipt_url text,                        -- ruta dentro del bucket 'recibos'
  notes       text,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- SERVICIOS: recibo de agua/luz/… y su reparto entre inquilinos
-- ---------------------------------------------------------------------
create table if not exists public.utility_bills (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  property_id  uuid not null references public.properties (id) on delete cascade,
  kind         text not null default 'luz'
               check (kind in ('agua', 'luz', 'gas', 'internet', 'comunidad', 'otro')),
  period       text,                       -- 'AAAA-MM'
  total_amount numeric(10, 2) not null default 0,
  receipt_url  text,
  notes        text,
  created_at   timestamptz not null default now()
);

-- Parte del recibo que le toca a cada inquilino.
create table if not exists public.utility_shares (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bill_id    uuid not null references public.utility_bills (id) on delete cascade,
  tenant_id  uuid references public.tenants (id) on delete set null,
  amount     numeric(10, 2) not null default 0,
  paid       boolean not null default false,
  paid_date  date,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- GASTOS por propiedad
-- ---------------------------------------------------------------------
create table if not exists public.expenses (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  property_id  uuid references public.properties (id) on delete set null,
  category     text not null default 'otro'
               check (category in ('reparacion', 'suministros', 'impuestos', 'seguro',
                                   'comunidad', 'limpieza', 'hipoteca', 'otro')),
  period       text,                       -- 'AAAA-MM' en que se paga
  expense_date date,
  -- 'anual' = se paga una vez al año y cubre el rango covers_from..covers_to.
  recurrence   text not null default 'unico'
               check (recurrence in ('unico', 'anual')),
  covers_from  date,
  covers_to    date,
  amount       numeric(10, 2) not null default 0,
  description  text,
  receipt_url  text,
  created_at   timestamptz not null default now(),
  constraint expenses_cobertura_valida check (
    recurrence <> 'anual'
    or (covers_from is not null and covers_to is not null and covers_to >= covers_from)
  )
);

-- =====================================================================
-- ÍNDICES
-- =====================================================================
-- owner_id: toda consulta lo filtra a través del RLS.
create index if not exists idx_properties_owner     on public.properties     (owner_id);
create index if not exists idx_rooms_owner          on public.rooms          (owner_id);
create index if not exists idx_tenants_owner        on public.tenants        (owner_id);
create index if not exists idx_payments_owner       on public.payments       (owner_id);
create index if not exists idx_utility_bills_owner  on public.utility_bills  (owner_id);
create index if not exists idx_utility_shares_owner on public.utility_shares (owner_id);
create index if not exists idx_expenses_owner       on public.expenses       (owner_id);

-- Claves foráneas y columnas por las que filtra u ordena la app.
create index if not exists idx_rooms_property          on public.rooms          (property_id);
create index if not exists idx_tenants_property        on public.tenants        (property_id);
create index if not exists idx_tenants_room            on public.tenants        (room_id);
create index if not exists idx_payments_tenant         on public.payments       (tenant_id);
create index if not exists idx_payments_property       on public.payments       (property_id);
create index if not exists idx_payments_room           on public.payments       (room_id);
create index if not exists idx_payments_period         on public.payments       (period);
create index if not exists idx_payments_due            on public.payments       (due_date);
create index if not exists idx_utility_bills_property  on public.utility_bills  (property_id);
create index if not exists idx_utility_bills_period    on public.utility_bills  (period);
create index if not exists idx_utility_shares_bill     on public.utility_shares (bill_id);
create index if not exists idx_utility_shares_tenant   on public.utility_shares (tenant_id);
create index if not exists idx_expenses_property       on public.expenses       (property_id);
create index if not exists idx_expenses_period         on public.expenses       (period);

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
-- Una sola política por tabla: el dueño puede hacer todo con sus filas y
-- nada con las ajenas. `with check` impide además crear filas a nombre de
-- otro usuario.
--
-- auth.uid() va envuelto en (select ...) para que Postgres lo evalúe una
-- vez por consulta y no una vez por fila.
alter table public.properties     enable row level security;
alter table public.rooms          enable row level security;
alter table public.tenants        enable row level security;
alter table public.payments       enable row level security;
alter table public.utility_bills  enable row level security;
alter table public.utility_shares enable row level security;
alter table public.expenses       enable row level security;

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

-- =====================================================================
-- ALMACENAMIENTO: fotos de recibos
-- =====================================================================
-- Bucket privado. Cada usuario sube a su carpeta {auth.uid()}/… y solo ve
-- esa carpeta; la app genera URLs firmadas temporales para mostrarlas.
insert into storage.buckets (id, name, public)
values ('recibos', 'recibos', false)
on conflict (id) do nothing;

drop policy if exists recibos_select_propio on storage.objects;
create policy recibos_select_propio on storage.objects
  for select to authenticated
  using (bucket_id = 'recibos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists recibos_insert_propio on storage.objects;
create policy recibos_insert_propio on storage.objects
  for insert to authenticated
  with check (bucket_id = 'recibos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists recibos_update_propio on storage.objects;
create policy recibos_update_propio on storage.objects
  for update to authenticated
  using (bucket_id = 'recibos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists recibos_delete_propio on storage.objects;
create policy recibos_delete_propio on storage.objects
  for delete to authenticated
  using (bucket_id = 'recibos' and (storage.foldername(name))[1] = (select auth.uid())::text);
