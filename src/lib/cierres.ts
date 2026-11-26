import { createClient } from "@/lib/supabase/server";
import { fmtFecha } from "@/lib/format";

const num = (v: unknown) => Number(v ?? 0);

/** UUID válido (para no mandarle basura a la base desde la URL). */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Cómo se pagó lo vendido en un cierre (o en lo que va sin cerrar).
 * - efectivo / transferencia: cuentas pagadas COMPLETAS de esa forma.
 * - mixto: cuentas pagadas mitad y mitad; se separa cuánto fue en cada forma.
 * - efectivoRecibido / transferenciaRecibida: la plata real de cada tipo
 *   (cuentas puras + la parte de los mixtos). Es lo que debe haber en caja
 *   y en el banco; juntas suman el total vendido.
 */
export type ResumenPagos = {
  cuentas: number;
  total: number;
  efectivo: { cuentas: number; total: number };
  transferencia: { cuentas: number; total: number };
  mixto: { cuentas: number; total: number; enEfectivo: number; enTransferencia: number };
  efectivoRecibido: number;
  transferenciaRecibida: number;
  costo: number;
};

export type Pendiente = { nombre: string; total: number };

export type Cierre = ResumenPagos & {
  id: string;
  numero: number;
  desde: string; // primera venta del cierre
  hasta: string; // cuándo se cerró
  cerradoPor: string;
  pendientes: Pendiente[];
};

export type EnCurso = ResumenPagos & {
  desde: string | null; // primera venta sin cerrar
  abiertas: number; // cuentas que siguen abiertas ahora
};

type FilaResumen = {
  n_cuentas?: unknown;
  total?: unknown;
  n_efectivo?: unknown;
  total_efectivo?: unknown;
  n_transferencia?: unknown;
  total_transferencia?: unknown;
  n_mixto?: unknown;
  total_mixto?: unknown;
  mixto_efectivo?: unknown;
  mixto_transferencia?: unknown;
  costo?: unknown;
};

export function resumenVacio(): ResumenPagos {
  return {
    cuentas: 0,
    total: 0,
    efectivo: { cuentas: 0, total: 0 },
    transferencia: { cuentas: 0, total: 0 },
    mixto: { cuentas: 0, total: 0, enEfectivo: 0, enTransferencia: 0 },
    efectivoRecibido: 0,
    transferenciaRecibida: 0,
    costo: 0,
  };
}

/** Arma el resumen a partir de una fila de la base (cierres o cierre_en_curso). */
export function resumenDeFila(f: FilaResumen): ResumenPagos {
  const efectivo = { cuentas: num(f.n_efectivo), total: num(f.total_efectivo) };
  const transferencia = { cuentas: num(f.n_transferencia), total: num(f.total_transferencia) };
  const mixto = {
    cuentas: num(f.n_mixto),
    total: num(f.total_mixto),
    enEfectivo: num(f.mixto_efectivo),
    enTransferencia: num(f.mixto_transferencia),
  };
  return {
    cuentas: num(f.n_cuentas),
    total: num(f.total),
    efectivo,
    transferencia,
    mixto,
    efectivoRecibido: efectivo.total + mixto.enEfectivo,
    transferenciaRecibida: transferencia.total + mixto.enTransferencia,
    costo: num(f.costo),
  };
}

/** Suma varios resúmenes (por ejemplo, todos los cierres de un periodo). */
export function sumarResumenes(lista: ResumenPagos[]): ResumenPagos {
  const t = resumenVacio();
  for (const r of lista) {
    t.cuentas += r.cuentas;
    t.total += r.total;
    t.efectivo.cuentas += r.efectivo.cuentas;
    t.efectivo.total += r.efectivo.total;
    t.transferencia.cuentas += r.transferencia.cuentas;
    t.transferencia.total += r.transferencia.total;
    t.mixto.cuentas += r.mixto.cuentas;
    t.mixto.total += r.mixto.total;
    t.mixto.enEfectivo += r.mixto.enEfectivo;
    t.mixto.enTransferencia += r.mixto.enTransferencia;
    t.efectivoRecibido += r.efectivoRecibido;
    t.transferenciaRecibida += r.transferenciaRecibida;
    t.costo += r.costo;
  }
  return t;
}

function pendientesDe(v: unknown): Pendiente[] {
  if (!Array.isArray(v)) return [];
  return v.map((p) => ({
    nombre: String((p as { nombre?: unknown }).nombre ?? ""),
    total: num((p as { total?: unknown }).total),
  }));
}

type FilaCierreDB = FilaResumen & {
  id: string;
  numero: number;
  desde: string;
  hasta: string;
  cerrado_por_nombre: string | null;
  pendientes: unknown;
};

function cierreDeFila(f: FilaCierreDB): Cierre {
  return {
    ...resumenDeFila(f),
    id: f.id,
    numero: f.numero,
    desde: f.desde,
    hasta: f.hasta,
    cerradoPor: f.cerrado_por_nombre ?? "—",
    pendientes: pendientesDe(f.pendientes),
  };
}

/** Cierres más recientes primero. Con `desde`/`hasta` (instantes ISO) filtra por cuándo se cerraron. */
export async function cargarCierres(
  opts: { desdeISO?: string; hastaISO?: string; limite?: number } = {},
): Promise<Cierre[]> {
  const supabase = await createClient();
  let q = supabase.from("cierres").select("*").order("numero", { ascending: false });
  if (opts.desdeISO) q = q.gte("hasta", opts.desdeISO);
  if (opts.hastaISO) q = q.lt("hasta", opts.hastaISO);
  const { data, error } = await q.limit(opts.limite ?? 200);
  if (error) throw new Error(error.message);
  return ((data ?? []) as FilaCierreDB[]).map(cierreDeFila);
}

export async function cargarCierre(id: string): Promise<Cierre | null> {
  if (!UUID_RE.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("cierres").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? cierreDeFila(data as FilaCierreDB) : null;
}

/** Lo cobrado desde el último cierre (lo que entraría si se cierra ahora). */
export async function cargarEnCurso(): Promise<EnCurso> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cierre_en_curso");
  if (error) throw new Error(error.message);
  const f = ((data ?? []) as (FilaResumen & { desde: string | null; n_abiertas: unknown })[])[0];
  return {
    ...resumenDeFila(f ?? {}),
    desde: f?.desde ?? null,
    abiertas: num(f?.n_abiertas),
  };
}

/** Número del último cierre, o 0 si todavía no hay ninguno. */
export async function ultimoNumeroCierre(): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cierres")
    .select("numero")
    .order("numero", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return num((data as { numero?: number } | null)?.numero);
}

// ----------------------------------------------------------------------------
// Para Reportes: una fila por cierre (más una "En curso" con lo que falta cerrar)
// ----------------------------------------------------------------------------

export type FilaCierre = {
  clave: string;
  etiqueta: string;
  rango: string;
  id: string | null; // null = en curso (todavía sin cerrar)
  cuentas: number;
  efectivo: number;
  transferencia: number;
  mixto: number;
  total: number;
  efectivoRecibido: number;
  transferenciaRecibida: number;
};

/** Del más viejo al más nuevo; lo que lleva sin cerrar queda de último. */
export function filasPorCierre(cierres: Cierre[], enCurso: EnCurso | null): FilaCierre[] {
  const filas: FilaCierre[] = [...cierres]
    .sort((a, b) => a.numero - b.numero)
    .map((c) => ({
      clave: `c${c.numero}`,
      etiqueta: `Cierre ${c.numero}`,
      rango: `${fmtFecha(c.desde)} → ${fmtFecha(c.hasta)}`,
      id: c.id,
      cuentas: c.cuentas,
      efectivo: c.efectivo.total,
      transferencia: c.transferencia.total,
      mixto: c.mixto.total,
      total: c.total,
      efectivoRecibido: c.efectivoRecibido,
      transferenciaRecibida: c.transferenciaRecibida,
    }));
  if (enCurso && enCurso.cuentas > 0) {
    filas.push({
      clave: "en-curso",
      etiqueta: "En curso",
      rango: enCurso.desde ? `sin cerrar, desde ${fmtFecha(enCurso.desde)}` : "sin cerrar",
      id: null,
      cuentas: enCurso.cuentas,
      efectivo: enCurso.efectivo.total,
      transferencia: enCurso.transferencia.total,
      mixto: enCurso.mixto.total,
      total: enCurso.total,
      efectivoRecibido: enCurso.efectivoRecibido,
      transferenciaRecibida: enCurso.transferenciaRecibida,
    });
  }
  return filas;
}

// ----------------------------------------------------------------------------
// Detalle de un cierre: cada cuenta y los productos vendidos
// ----------------------------------------------------------------------------

export type RenglonCierre = {
  producto: string;
  cantidad: number;
  precio: number;
  costo: number;
};

export type VentaCierre = {
  id: string;
  cliente: string;
  metodo: "efectivo" | "transferencia" | "mixto" | null;
  total: number;
  efectivo: number;
  transferencia: number;
  cerradaEn: string | null;
  renglones: RenglonCierre[];
};

export const MAX_CUENTAS_CIERRE = 5000;
const PAGINA = 1000; // tope de filas por consulta de la API

export async function cargarVentasCierre(
  cierreId: string,
): Promise<{ ventas: VentaCierre[]; truncado: boolean }> {
  const supabase = await createClient();
  const ventas: VentaCierre[] = [];
  let truncado = false;

  for (let desdeFila = 0; ; desdeFila += PAGINA) {
    if (desdeFila >= MAX_CUENTAS_CIERRE) {
      truncado = true;
      break;
    }
    const { data, error } = await supabase
      .from("cuentas")
      .select(
        "id, nombre_cliente, metodo_pago, total, pago_efectivo, pago_transferencia, cerrada_en, cuenta_items(nombre_producto, cantidad, precio_unitario, costo_unitario)",
      )
      .eq("cierre_id", cierreId)
      .order("cerrada_en", { ascending: true })
      .order("id", { ascending: true })
      .range(desdeFila, desdeFila + PAGINA - 1);
    if (error) throw new Error(error.message);

    const filas = (data ?? []) as unknown as {
      id: string;
      nombre_cliente: string;
      metodo_pago: VentaCierre["metodo"];
      total: unknown;
      pago_efectivo: unknown;
      pago_transferencia: unknown;
      cerrada_en: string | null;
      cuenta_items: {
        nombre_producto: string;
        cantidad: unknown;
        precio_unitario: unknown;
        costo_unitario: unknown;
      }[];
    }[];

    for (const c of filas) {
      ventas.push({
        id: c.id,
        cliente: c.nombre_cliente,
        metodo: c.metodo_pago,
        total: num(c.total),
        efectivo: num(c.pago_efectivo),
        transferencia: num(c.pago_transferencia),
        cerradaEn: c.cerrada_en,
        renglones: (c.cuenta_items ?? []).map((it) => ({
          producto: it.nombre_producto,
          cantidad: num(it.cantidad),
          precio: num(it.precio_unitario),
          costo: num(it.costo_unitario),
        })),
      });
    }
    if (filas.length < PAGINA) break;
  }
  return { ventas, truncado };
}

export type ProductoVendido = { producto: string; cantidad: number; ventas: number; costo: number };

/** Une los renglones de todas las cuentas por producto: cuánto se vendió de cada uno. */
export function productosVendidos(ventas: VentaCierre[]): ProductoVendido[] {
  const porProducto = new Map<string, ProductoVendido>();
  for (const v of ventas) {
    for (const r of v.renglones) {
      const fila = porProducto.get(r.producto) ?? { producto: r.producto, cantidad: 0, ventas: 0, costo: 0 };
      fila.cantidad += r.cantidad;
      fila.ventas += r.cantidad * r.precio;
      fila.costo += r.cantidad * r.costo;
      porProducto.set(r.producto, fila);
    }
  }
  return [...porProducto.values()].sort((a, b) => b.ventas - a.ventas);
}

/** Cuánto entró en efectivo y por transferencia en una cuenta (las puras y las mixtas). */
export function pagoDeVenta(v: VentaCierre): { efectivo: number; transferencia: number } {
  if (v.metodo === "efectivo") return { efectivo: v.total, transferencia: 0 };
  if (v.metodo === "transferencia") return { efectivo: 0, transferencia: v.total };
  return { efectivo: v.efectivo, transferencia: v.transferencia };
}
