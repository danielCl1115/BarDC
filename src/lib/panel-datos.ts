import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { esSuperAdmin } from "@/lib/super-admin";
import { inicioDiaUTC, sumarDias } from "@/lib/tz";
import {
  enRango,
  estimarMB,
  metricas,
  periodoAnterior,
  resumenInventario,
  type CuentaVenta,
  type ItemVenta,
  type Metricas,
  type ProductoInv,
} from "@/lib/panel-calculos";

type Admin = ReturnType<typeof createAdminClient>;

const PAGINA = 1000;
const TOPE_FILAS = 60_000; // freno de seguridad: ningún panel debe leer una eternidad

/** Lee TODAS las filas de una consulta, de 1000 en 1000 (Supabase corta en 1000 por pedido). */
async function leerTodo<T>(
  pedir: (desde: number, hasta: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let desde = 0; desde < TOPE_FILAS; desde += PAGINA) {
    const { data, error } = await pedir(desde, desde + PAGINA - 1);
    if (error) throw new Error(error.message);
    const filas = (data ?? []) as T[];
    out.push(...filas);
    if (filas.length < PAGINA) break;
  }
  return out;
}

async function contar(admin: Admin, tabla: string, barId?: string): Promise<number> {
  let q = admin.from(tabla).select("id", { count: "exact", head: true });
  if (barId) q = q.eq("bar_id", barId);
  const { count } = await q;
  return count ?? 0;
}

const TABLAS_CONTEO = [
  "cuentas",
  "cuenta_items",
  "historial",
  "movimientos_inventario",
  "productos",
  "compras",
  "compra_items",
  "cierres",
] as const;

async function contarTodas(admin: Admin, barId?: string): Promise<Record<string, number>> {
  const pares = await Promise.all(TABLAS_CONTEO.map(async (t) => [t, await contar(admin, t, barId)] as const));
  return Object.fromEntries(pares);
}

export type BarFila = {
  id: string;
  nombre: string;
  slug: string;
  activo: boolean;
  created_at: string;
  modulos: string[] | null;
};

type CuentaFila = CuentaVenta & { bar_id: string };
type AbiertaFila = { bar_id: string; abierta_en: string; nombre_cliente: string };
type ProductoFila = ProductoInv & { bar_id: string };
type PerfilFila = { id: string; nombre: string; rol: "admin" | "operador"; activo: boolean; bar_id: string };
type HistFila = { bar_id: string; actor: string | null; accion: string; created_at: string };

async function listarUsuariosAuth(admin: Admin) {
  const out: { id: string; email: string | null }[] = [];
  for (let page = 1; page <= 10; page++) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    const u = data?.users ?? [];
    out.push(...u.map((x) => ({ id: x.id, email: x.email ?? null })));
    if (u.length < 200) break;
  }
  return out;
}

export type BasePanel = {
  bares: BarFila[];
  desde: string;
  hasta: string;
  ant: { desde: string; hasta: string };
  cuentas: CuentaFila[]; // cerradas, de ant.desde a hasta
  items: (ItemVenta & { bar_id: string })[]; // renglones de esas cuentas
  abiertas: AbiertaFila[];
  productos: ProductoFila[];
  perfiles: (PerfilFila & { email: string | null })[];
  historial: HistFila[]; // últimos 14 días
  filas: Record<string, number>; // conteo de filas (todo o del negocio)
  filasPorBar: Record<string, Record<string, number>>;
  ahoraMs: number;
};

/**
 * Carga todo lo que el panel necesita para un rango de fechas (y el rango anterior de
 * la misma duración, para comparar). Con `barId` solo trae ese negocio.
 */
export async function cargarBasePanel(opts: { desde: string; hasta: string; barId?: string }): Promise<BasePanel> {
  const admin = createAdminClient();
  const { desde, hasta, barId } = opts;
  const ant = periodoAnterior(desde, hasta);
  const ini = inicioDiaUTC(ant.desde).toISOString();
  const fin = inicioDiaUTC(sumarDias(hasta, 1)).toISOString();
  const hace14 = new Date(Date.now() - 14 * 86_400_000).toISOString();

  // Los constructores de consultas de Supabase tienen tipos enormes; aquí basta con `any`.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filtroBar = (q: any) => (barId ? q.eq("bar_id", barId) : q);

  const [bares, cuentas, items, abiertas, productos, perfiles, auth, historial, filas] = await Promise.all([
    (async () => {
      let q = admin.from("bares").select("id, nombre, slug, activo, created_at, modulos").order("created_at");
      if (barId) q = q.eq("id", barId);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as BarFila[];
    })(),
    leerTodo<CuentaFila>((a, b) =>
      filtroBar(
        admin
          .from("cuentas")
          .select("bar_id, total, metodo_pago, pago_efectivo, pago_transferencia, cerrada_en, cerrada_por")
          .eq("estado", "cerrada")
          .gte("cerrada_en", ini)
          .lt("cerrada_en", fin),
      )
        .order("cerrada_en", { ascending: true })
        .order("id", { ascending: true })
        .range(a, b),
    ),
    leerTodo<ItemVenta & { bar_id: string }>((a, b) =>
      filtroBar(
        admin
          .from("cuenta_items")
          .select(
            "bar_id, producto_id, nombre_producto, cantidad, subtotal, costo_unitario, cuentas!inner(estado, cerrada_en)",
          )
          .eq("cuentas.estado", "cerrada")
          .gte("cuentas.cerrada_en", ini)
          .lt("cuentas.cerrada_en", fin),
      )
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(a, b),
    ).then((filas) =>
      filas.map((f) => {
        const rel = (f as unknown as { cuentas: { cerrada_en: string } | { cerrada_en: string }[] }).cuentas;
        const cerrada = Array.isArray(rel) ? rel[0]?.cerrada_en : rel?.cerrada_en;
        return { ...f, cerrada_en: cerrada };
      }),
    ),
    leerTodo<AbiertaFila>((a, b) =>
      filtroBar(admin.from("cuentas").select("bar_id, abierta_en, nombre_cliente").eq("estado", "abierta"))
        .order("abierta_en", { ascending: true })
        .order("id", { ascending: true })
        .range(a, b),
    ),
    leerTodo<ProductoFila>((a, b) =>
      filtroBar(admin.from("productos").select("id, bar_id, nombre, costo, precio, stock, stock_minimo, activo, categoria"))
        .order("nombre", { ascending: true })
        .order("id", { ascending: true })
        .range(a, b),
    ),
    (async () => {
      const { data } = await filtroBar(admin.from("profiles").select("id, nombre, rol, activo, bar_id"));
      return (data ?? []) as PerfilFila[];
    })(),
    listarUsuariosAuth(admin),
    leerTodo<HistFila>((a, b) =>
      filtroBar(admin.from("historial").select("bar_id, actor, accion, created_at").gte("created_at", hace14))
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(a, b),
    ),
    contarTodas(admin, barId),
  ]);

  const emails = new Map(auth.map((u) => [u.id, u.email]));
  // El dueño de la plataforma nunca aparece en el equipo de un negocio.
  const equipo = perfiles
    .filter((p) => !esSuperAdmin(emails.get(p.id)))
    .map((p) => ({ ...p, email: emails.get(p.id) ?? null }));

  const filasPorBar: Record<string, Record<string, number>> = {};
  if (!barId) {
    await Promise.all(
      bares.map(async (b) => {
        filasPorBar[b.id] = await contarTodas(admin, b.id);
      }),
    );
  } else {
    filasPorBar[barId] = filas;
  }

  return {
    bares,
    desde,
    hasta,
    ant,
    cuentas,
    items,
    abiertas,
    productos,
    perfiles: equipo,
    historial,
    filas,
    filasPorBar,
    ahoraMs: Date.now(),
  };
}

// ---------------------------------------------------------------------------
// Resumen por negocio (para el tablero general y las tarjetas)
// ---------------------------------------------------------------------------
export type NegocioPanel = {
  bar: BarFila;
  actual: Metricas;
  anterior: Metricas;
  cuentas: CuentaFila[]; // del periodo actual
  items: (ItemVenta & { bar_id: string })[]; // del periodo actual
  costoActual: Map<string, number>;
  efectivo: number;
  transferencia: number;
  ultimaVenta: string | null;
  ultimaActividad: string | null; // del equipo, últimos 14 días
  usuariosActivos7d: number;
  acciones7d: number;
  equipo: (PerfilFila & { email: string | null })[];
  abiertas: number;
  abiertasViejas: number;
  inv: ReturnType<typeof resumenInventario>;
  productos: ProductoFila[];
  filas: Record<string, number>;
  mb: number;
};

export function armarNegocios(base: BasePanel): NegocioPanel[] {
  const { desde, hasta, ant } = base;
  const hace7 = base.ahoraMs - 7 * 86_400_000;
  const hace12h = base.ahoraMs - 12 * 3_600_000;

  return base.bares.map((bar) => {
    const cuentasBar = base.cuentas.filter((c) => c.bar_id === bar.id);
    const itemsBar = base.items.filter((i) => i.bar_id === bar.id);
    const productos = base.productos.filter((p) => p.bar_id === bar.id);
    const costoActual = new Map(productos.map((p) => [p.id, Number(p.costo ?? 0)]));

    const cuentasAct = cuentasBar.filter((c) => enRango(c.cerrada_en, desde, hasta));
    const itemsAct = itemsBar.filter((i) => i.cerrada_en && enRango(i.cerrada_en, desde, hasta));
    const cuentasAnt = cuentasBar.filter((c) => enRango(c.cerrada_en, ant.desde, ant.hasta));
    const itemsAnt = itemsBar.filter((i) => i.cerrada_en && enRango(i.cerrada_en, ant.desde, ant.hasta));

    let efectivo = 0;
    let transferencia = 0;
    for (const c of cuentasAct) {
      const t = Number(c.total ?? 0);
      if (c.metodo_pago === "efectivo") efectivo += t;
      else if (c.metodo_pago === "transferencia") transferencia += t;
      else if (c.metodo_pago === "mixto") {
        efectivo += Number(c.pago_efectivo ?? 0);
        transferencia += Number(c.pago_transferencia ?? 0);
      }
    }

    const hist = base.historial.filter((h) => h.bar_id === bar.id);
    const hist7 = hist.filter((h) => new Date(h.created_at).getTime() >= hace7);
    const equipo = base.perfiles.filter((p) => p.bar_id === bar.id);
    const abiertas = base.abiertas.filter((a) => a.bar_id === bar.id);
    const filas = base.filasPorBar[bar.id] ?? {};

    let ultimaVenta: string | null = null;
    for (const c of cuentasBar) if (!ultimaVenta || c.cerrada_en > ultimaVenta) ultimaVenta = c.cerrada_en;

    return {
      bar,
      actual: metricas(cuentasAct, itemsAct, costoActual),
      anterior: metricas(cuentasAnt, itemsAnt, costoActual),
      cuentas: cuentasAct,
      items: itemsAct,
      costoActual,
      efectivo,
      transferencia,
      ultimaVenta,
      ultimaActividad: hist.length ? hist[hist.length - 1].created_at : null,
      usuariosActivos7d: new Set(hist7.map((h) => h.actor).filter(Boolean)).size,
      acciones7d: hist7.length,
      equipo,
      abiertas: abiertas.length,
      abiertasViejas: abiertas.filter((a) => new Date(a.abierta_en).getTime() < hace12h).length,
      inv: resumenInventario(productos),
      productos,
      filas,
      mb: estimarMB(filas),
    };
  });
}

/** La última venta real de cada negocio puede ser anterior a la ventana cargada: se pide aparte. */
export async function ultimasVentas(barIds: string[]): Promise<Map<string, string | null>> {
  const admin = createAdminClient();
  const pares = await Promise.all(
    barIds.map(async (id) => {
      const { data } = await admin
        .from("cuentas")
        .select("cerrada_en")
        .eq("bar_id", id)
        .eq("estado", "cerrada")
        .order("cerrada_en", { ascending: false })
        .limit(1);
      return [id, (data?.[0]?.cerrada_en as string | undefined) ?? null] as const;
    }),
  );
  return new Map(pares);
}


// ---------------------------------------------------------------------------
// Extras de la ficha de un negocio
// ---------------------------------------------------------------------------
export type ActividadFila = {
  id: string;
  actor_nombre: string | null;
  accion: string;
  detalle: Record<string, unknown> | null;
  created_at: string;
};
export type CierreFila = {
  id: string;
  numero: number;
  hasta: string;
  total: number;
  n_cuentas: number;
  cerrado_por_nombre: string;
};
export type CompraFila = { id: string; proveedor: string | null; total: number; created_at: string };

export type ExtraNegocio = {
  actividad: ActividadFila[];
  cierres: CierreFila[];
  totalCierres: number;
  compras: CompraFila[];
  compras30: { cantidad: number; total: number };
};

export async function cargarExtraNegocio(barId: string): Promise<ExtraNegocio> {
  const admin = createAdminClient();
  const hace30 = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const [actividad, cierres, compras, comprasRecientes] = await Promise.all([
    admin
      .from("historial")
      .select("id, actor_nombre, accion, detalle, created_at")
      .eq("bar_id", barId)
      .order("created_at", { ascending: false })
      .limit(15),
    admin
      .from("cierres")
      .select("id, numero, hasta, total, n_cuentas, cerrado_por_nombre", { count: "exact" })
      .eq("bar_id", barId)
      .order("numero", { ascending: false })
      .limit(5),
    admin.from("compras").select("total").eq("bar_id", barId).gte("created_at", hace30).limit(5000),
    admin
      .from("compras")
      .select("id, proveedor, total, created_at")
      .eq("bar_id", barId)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const filasCompras = (compras.data ?? []) as { total: number | string }[];
  return {
    actividad: (actividad.data ?? []) as ActividadFila[],
    cierres: ((cierres.data ?? []) as CierreFila[]).map((c) => ({ ...c, total: Number(c.total) })),
    totalCierres: cierres.count ?? 0,
    compras: ((comprasRecientes.data ?? []) as CompraFila[]).map((c) => ({ ...c, total: Number(c.total) })),
    compras30: {
      cantidad: filasCompras.length,
      total: filasCompras.reduce((t, c) => t + Number(c.total ?? 0), 0),
    },
  };
}
