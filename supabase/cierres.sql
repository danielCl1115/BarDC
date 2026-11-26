-- =============================================================================
--  CIERRE DE DÍA: pega TODO este archivo en Supabase -> SQL Editor -> Run.
--  Es seguro correrlo más de una vez. No borra ni cambia ventas existentes:
--  crea la tabla `cierres`, agrega una columna nueva y vacía a `cuentas`
--  (cierre_id), crea la función cerrar_dia() y reemplaza reabrir_cuenta para
--  que no se pueda reabrir una cuenta que ya quedó dentro de un cierre.
--  Requiere haber corrido antes ganancias.sql (usa cuenta_items.costo_unitario).
-- =============================================================================

-- 14. CIERRE DE DÍA  (módulo "cierres")
--     El administrador toca "Cerrar día" cuando quiere (sin horario fijo: sirve
--     para turnos de noche que cruzan la medianoche). Todo lo cobrado desde el
--     cierre anterior queda dentro de ESTE cierre, que guarda sus totales y
--     genera el reporte en Excel. Lo que se cobre después va al siguiente.
-- =============================================================================
create table if not exists public.cierres (
  id                   uuid primary key default gen_random_uuid(),
  bar_id               uuid not null references public.bares (id),
  numero               integer not null,
  desde                timestamptz not null,           -- primera venta del cierre
  hasta                timestamptz not null,           -- instante en que se cerró
  cerrado_por          uuid references public.profiles (id),
  cerrado_por_nombre   text not null default 'sistema',
  -- Foto de los totales (queda fija aunque después cambien otras cosas)
  n_cuentas            integer       not null default 0,
  total                numeric(14,2) not null default 0,
  n_efectivo           integer       not null default 0,   -- cuentas pagadas 100% en efectivo
  total_efectivo       numeric(14,2) not null default 0,
  n_transferencia      integer       not null default 0,   -- cuentas pagadas 100% por transferencia
  total_transferencia  numeric(14,2) not null default 0,
  n_mixto              integer       not null default 0,   -- cuentas con pago mixto
  total_mixto          numeric(14,2) not null default 0,
  mixto_efectivo       numeric(14,2) not null default 0,   -- de los mixtos: lo pagado en efectivo
  mixto_transferencia  numeric(14,2) not null default 0,   -- de los mixtos: lo pagado por transferencia
  costo                numeric(14,2) not null default 0,   -- costo de lo vendido (para la ganancia)
  pendientes           jsonb         not null default '[]'::jsonb,  -- cuentas abiertas al cerrar
  created_at           timestamptz   not null default now(),
  unique (bar_id, numero)
);

create index if not exists cierres_bar_idx on public.cierres (bar_id, numero desc);

alter table public.cuentas
  add column if not exists cierre_id uuid references public.cierres (id);

create index if not exists cuentas_cierre_idx on public.cuentas (cierre_id);

-- Seguridad: solo el administrador de ese negocio los ve; nadie escribe directo
alter table public.cierres enable row level security;

drop policy if exists cierres_select on public.cierres;
create policy cierres_select on public.cierres
  for select to authenticated
  using (public.es_admin() and bar_id = public.mi_bar_id());

revoke all on public.cierres from anon;
revoke insert, update, delete on public.cierres from authenticated;
grant select on public.cierres to authenticated;

-- 14.1  Cerrar el día (solo administradores) --------------------------------
create or replace function public.cerrar_dia()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bar       uuid := public.mi_bar_id();
  v_hasta     timestamptz := now();
  v_id        uuid := gen_random_uuid();
  v_numero    integer;
  v_nombre    text;
  v_asignadas integer;
  r           record;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cerrar el día';
  end if;

  -- Un cierre a la vez por negocio (por si alguien toca el botón dos veces)
  perform 1 from public.bares where id = v_bar for update;

  select coalesce(max(numero), 0) + 1 into v_numero
  from public.cierres where bar_id = v_bar;

  select nombre into v_nombre from public.profiles where id = auth.uid();

  insert into public.cierres (id, bar_id, numero, desde, hasta, cerrado_por, cerrado_por_nombre)
  values (v_id, v_bar, v_numero, v_hasta, v_hasta, auth.uid(), coalesce(v_nombre, 'sistema'));

  -- Toda cuenta cobrada que aún no está en ningún cierre entra a este
  update public.cuentas
  set cierre_id = v_id
  where bar_id = v_bar
    and estado = 'cerrada'
    and cierre_id is null
    and cerrada_en <= v_hasta;
  get diagnostics v_asignadas = row_count;

  if v_asignadas = 0 then
    raise exception 'No hay ventas nuevas para cerrar';
  end if;

  select
    count(*)::int                                                                   as n,
    min(cerrada_en)                                                                 as desde,
    coalesce(sum(total), 0)                                                         as total,
    count(*) filter (where metodo_pago = 'efectivo')::int                           as n_ef,
    coalesce(sum(total) filter (where metodo_pago = 'efectivo'), 0)                 as t_ef,
    count(*) filter (where metodo_pago = 'transferencia')::int                      as n_tr,
    coalesce(sum(total) filter (where metodo_pago = 'transferencia'), 0)            as t_tr,
    count(*) filter (where metodo_pago = 'mixto')::int                              as n_mx,
    coalesce(sum(total) filter (where metodo_pago = 'mixto'), 0)                    as t_mx,
    coalesce(sum(pago_efectivo) filter (where metodo_pago = 'mixto'), 0)            as mx_ef,
    coalesce(sum(pago_transferencia) filter (where metodo_pago = 'mixto'), 0)       as mx_tr
  into r
  from public.cuentas
  where cierre_id = v_id;

  update public.cierres
  set desde               = r.desde,
      n_cuentas           = r.n,
      total               = r.total,
      n_efectivo          = r.n_ef,
      total_efectivo      = r.t_ef,
      n_transferencia     = r.n_tr,
      total_transferencia = r.t_tr,
      n_mixto             = r.n_mx,
      total_mixto         = r.t_mx,
      mixto_efectivo      = r.mx_ef,
      mixto_transferencia = r.mx_tr,
      costo = (
        select coalesce(sum(ci.cantidad * coalesce(ci.costo_unitario, 0)), 0)
        from public.cuenta_items ci
        join public.cuentas c on c.id = ci.cuenta_id
        where c.cierre_id = v_id
      ),
      pendientes = (
        select coalesce(
          jsonb_agg(jsonb_build_object('nombre', a.nombre_cliente, 'total', a.total) order by a.abierta_en),
          '[]'::jsonb
        )
        from public.cuentas a
        where a.bar_id = v_bar and a.estado = 'abierta'
      )
  where id = v_id;

  perform public.registrar_historial('cerrar_dia', 'cierre', v_id,
    jsonb_build_object('numero', v_numero, 'total', r.total, 'cuentas', r.n));

  return v_id;
end;
$$;

revoke execute on function public.cerrar_dia() from public, anon;
grant execute on function public.cerrar_dia() to authenticated;

-- 14.1b  Lo que lleva vendido desde el último cierre ("en curso") -------------
--        Mismos cálculos que cerrar_dia(), pero solo de lectura: sirve para
--        mostrar qué entraría al cierre antes de tocar el botón.
create or replace function public.cierre_en_curso()
returns table (
  n_cuentas           integer,
  total               numeric,
  n_efectivo          integer,
  total_efectivo      numeric,
  n_transferencia     integer,
  total_transferencia numeric,
  n_mixto             integer,
  total_mixto         numeric,
  mixto_efectivo      numeric,
  mixto_transferencia numeric,
  costo               numeric,
  desde               timestamptz,
  n_abiertas          integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_bar uuid := public.mi_bar_id();
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede ver los cierres';
  end if;

  return query
  select
    count(*)::int,
    coalesce(sum(c.total), 0)::numeric,
    (count(*) filter (where c.metodo_pago = 'efectivo'))::int,
    coalesce(sum(c.total) filter (where c.metodo_pago = 'efectivo'), 0)::numeric,
    (count(*) filter (where c.metodo_pago = 'transferencia'))::int,
    coalesce(sum(c.total) filter (where c.metodo_pago = 'transferencia'), 0)::numeric,
    (count(*) filter (where c.metodo_pago = 'mixto'))::int,
    coalesce(sum(c.total) filter (where c.metodo_pago = 'mixto'), 0)::numeric,
    coalesce(sum(c.pago_efectivo) filter (where c.metodo_pago = 'mixto'), 0)::numeric,
    coalesce(sum(c.pago_transferencia) filter (where c.metodo_pago = 'mixto'), 0)::numeric,
    coalesce((
      select sum(ci.cantidad * coalesce(ci.costo_unitario, 0))
      from public.cuenta_items ci
      join public.cuentas c2 on c2.id = ci.cuenta_id
      where c2.bar_id = v_bar and c2.estado = 'cerrada' and c2.cierre_id is null
    ), 0)::numeric,
    min(c.cerrada_en),
    (select count(*)::int from public.cuentas a where a.bar_id = v_bar and a.estado = 'abierta')
  from public.cuentas c
  where c.bar_id = v_bar and c.estado = 'cerrada' and c.cierre_id is null;
end;
$$;

revoke execute on function public.cierre_en_curso() from public, anon;
grant execute on function public.cierre_en_curso() to authenticated;

-- 14.2  Reabrir una cuenta: igual que antes, pero no si ya está en un cierre ---
create or replace function public.reabrir_cuenta(p_cuenta_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cta   public.cuentas%rowtype;
  v_item  record;
  v_nuevo numeric(12,3);
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede reabrir una cuenta';
  end if;

  select * into v_cta from public.cuentas
  where id = p_cuenta_id and bar_id = public.mi_bar_id() for update;
  if not found then raise exception 'La cuenta no existe'; end if;
  if v_cta.estado <> 'cerrada' then raise exception 'La cuenta no está cerrada'; end if;
  if v_cta.cierre_id is not null then
    raise exception 'Esta cuenta ya quedó dentro de un cierre del día y no se puede reabrir';
  end if;

  for v_item in
    select producto_id, nombre_producto, sum(cantidad) as cantidad
    from public.cuenta_items
    where cuenta_id = p_cuenta_id
    group by producto_id, nombre_producto
  loop
    update public.productos set stock = stock + v_item.cantidad
    where id = v_item.producto_id and bar_id = public.mi_bar_id()
    returning stock into v_nuevo;

    insert into public.movimientos_inventario
      (producto_id, tipo, cantidad, stock_resultante, referencia, nota, creado_por, bar_id)
    values
      (v_item.producto_id, 'ajuste', v_item.cantidad, v_nuevo, p_cuenta_id::text,
       'Reapertura de cuenta ' || v_cta.nombre_cliente, auth.uid(), public.mi_bar_id());
  end loop;

  update public.cuentas
  set estado             = 'abierta',
      metodo_pago        = null,
      pago_efectivo      = 0,
      pago_transferencia = 0,
      cerrada_por        = null,
      cerrada_en         = null
  where id = p_cuenta_id;

  perform public.registrar_historial('reabrir_cuenta', 'cuenta', p_cuenta_id,
    jsonb_build_object('cliente', v_cta.nombre_cliente, 'total', v_cta.total));
end;
$$;

grant execute on function public.reabrir_cuenta(uuid) to authenticated;
