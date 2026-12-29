-- Asignación de cajas a personal operativo.
-- La caja principal y la asignación inicial se administran como datos del proyecto,
-- no se insertan datos de personal al aplicar esta migración.
create table if not exists public.bd_caja_asignaciones (
  id uuid primary key default gen_random_uuid(),
  caja_id uuid not null references public.bd_cajas(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  activa boolean not null default true,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (caja_id, usuario_id)
);

alter table public.bd_caja_asignaciones enable row level security;

drop policy if exists bd_caja_asignaciones_read on public.bd_caja_asignaciones;
create policy bd_caja_asignaciones_read
on public.bd_caja_asignaciones
for select to authenticated
using (
  usuario_id = (select auth.uid())
  or private.has_permission('caja.operar')
);

drop policy if exists bd_caja_asignaciones_manage on public.bd_caja_asignaciones;
create policy bd_caja_asignaciones_manage
on public.bd_caja_asignaciones
for all to authenticated
using (private.has_permission('caja.operar'))
with check (private.has_permission('caja.operar'));

grant select, insert, update, delete
on public.bd_caja_asignaciones to authenticated;
