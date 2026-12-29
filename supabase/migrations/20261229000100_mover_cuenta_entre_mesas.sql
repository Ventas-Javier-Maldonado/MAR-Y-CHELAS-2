-- MAR Y CHELAS 2: mover una cuenta abierta entre mesas de forma atómica.
-- No aplicar hasta revisar y autorizar el despliegue de esta rama.
create or replace function public.bd_mover_cuenta_mesa(
  p_cuenta_id uuid,
  p_mesa_destino_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_cuenta public.bd_cuentas%rowtype;
  v_mesa_origen uuid;
  v_sucursal_destino uuid;
begin
  if auth.uid() is null then
    raise exception 'Autenticación requerida';
  end if;

  if not (
    private.has_permission('cuentas.gestionar')
    or private.has_permission('mesas.gestionar')
  ) then
    raise exception 'Sin permiso para cambiar cuentas de mesa';
  end if;

  if p_cuenta_id is null or p_mesa_destino_id is null then
    raise exception 'Selecciona la cuenta y la mesa de destino';
  end if;

  select * into v_cuenta
  from public.bd_cuentas
  where id = p_cuenta_id
  for update;

  if not found or v_cuenta.estado <> 'abierta' then
    raise exception 'La cuenta no existe o ya está cerrada';
  end if;

  v_mesa_origen := v_cuenta.mesa_id;

  if v_mesa_origen = p_mesa_destino_id then
    raise exception 'La cuenta ya está en esa mesa';
  end if;

  select sucursal_id into v_sucursal_destino
  from public.bd_mesas
  where id = p_mesa_destino_id and activa = true
  for update;

  if not found then
    raise exception 'La mesa de destino no existe o está inactiva';
  end if;

  if v_sucursal_destino is distinct from v_cuenta.sucursal_id then
    raise exception 'La cuenta solo puede moverse a otra mesa de la misma sucursal';
  end if;

  if exists (
    select 1 from public.bd_mesas
    where id = p_mesa_destino_id and estado <> 'disponible'
  ) then
    raise exception 'La mesa de destino no está disponible';
  end if;

  if exists (
    select 1
    from public.bd_cuentas
    where mesa_id = p_mesa_destino_id
      and estado = 'abierta'
      and id <> p_cuenta_id
  ) then
    raise exception 'La mesa de destino ya tiene una cuenta abierta';
  end if;

  update public.bd_cuentas
  set mesa_id = p_mesa_destino_id
  where id = p_cuenta_id;

  if v_mesa_origen is not null and not exists (
    select 1
    from public.bd_cuentas
    where mesa_id = v_mesa_origen
      and estado = 'abierta'
      and id <> p_cuenta_id
  ) then
    update public.bd_mesas
    set estado = 'disponible'
    where id = v_mesa_origen;
  end if;

  update public.bd_mesas
  set estado = 'ocupada'
  where id = p_mesa_destino_id;

  return true;
end;
$function$;

revoke all on function public.bd_mover_cuenta_mesa(uuid,uuid) from public;
grant execute on function public.bd_mover_cuenta_mesa(uuid,uuid) to authenticated;
