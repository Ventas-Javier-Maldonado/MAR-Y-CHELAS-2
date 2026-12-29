-- Permitir a la cajera de Mar y Chelas gestionar solicitudes y chat de reparto.
-- Se concede solo el permiso ya existente; no se crean cuentas ni datos de operación.
insert into public.bd_rol_permisos (rol_id, permiso_id)
select r.id, p.id
from public.bd_roles r
join public.bd_permisos p on p.codigo = 'domicilios.gestionar'
where r.codigo = 'cajera'
on conflict do nothing;
