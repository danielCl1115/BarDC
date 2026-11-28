/**
 * Cálculos puros del panel del dueño (sin base de datos): reciben filas y devuelven
 * números. Así se pueden probar solos y la página solo se ocupa de dibujar.
 */
import { TZ, primerDiaMes, sumarDias, ymdEnZona } from "@/lib/tz";

export type CuentaVenta = {
  total: number | string;
  metodo_pago: "efectivo" | "transferencia" | "mixto" | null;
  pago_efectivo: number | string | null;
  pago_transferencia: number | string | null;
  cerrada_en: string;
  cerrada_por?: string | null;
};

const num = (v: unknown) => Number(v ?? 0) || 0;

/** Fecha local (YYYY-MM-DD) -> total vendido ese día. */
export function totalesPorDia(cuentas: CuentaVenta[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of cuentas) {
    const dia = ymdEnZona(c.cerrada_en);
    m.set(dia, (m.get(dia) ?? 0) + num(c.total));
  }
  return m;
}

/** Suma los días entre `desde` y `hasta` (ambos incluidos). */
export function sumaEntre(porDia: Map<string, number>, desde: string, hasta: string): number {
  let s = 0;
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) s += porDia.get(d) ?? 0;
  return s;
}

/** Los últimos `n` días terminando en `hoy` (el más viejo primero). */
export function ultimosDias(hoy: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => sumarDias(hoy, i - (n - 1)));
}

/** Cambio porcentual; null si antes no había nada con qué comparar. */
export function variacion(actual: number, anterior: number): number | null {
  if (!anterior) return null;
  return ((actual - anterior) / anterior) * 100;
}

export type VentasResumen = {
  hoy: number;
  ayer: number;
  sem: number; // últimos 7 días (incluye hoy)
  semAnterior: number; // los 7 días anteriores a esos
  mes: number; // mes en curso hasta hoy
  mesAnterior: number; // mismo tramo del mes pasado (para comparar parejo)
  dias30: number;
  cuentasHoy: number;
  cuentas30: number;
  ticket30: number;
  ultima: string | null;
  serie14: number[];
};

export function resumenVentas(cuentas: CuentaVenta[], hoy: string): VentasResumen {
  const porDia = totalesPorDia(cuentas);
  const inicioMes = primerDiaMes(hoy);
  const finMesAnt = sumarDias(inicioMes, -1);
  const inicioMesAnt = primerDiaMes(finMesAnt);
  const diaDelMes = Number(hoy.slice(8, 10));
  const hastaAnt = sumarDias(inicioMesAnt, diaDelMes - 1);
  const topeAnt = hastaAnt > finMesAnt ? finMesAnt : hastaAnt;
  const desde30 = sumarDias(hoy, -29);

  let cuentasHoy = 0;
  let cuentas30 = 0;
  let ultima: string | null = null;
  for (const c of cuentas) {
    const dia = ymdEnZona(c.cerrada_en);
    if (dia === hoy) cuentasHoy++;
    if (dia >= desde30 && dia <= hoy) cuentas30++;
    if (!ultima || c.cerrada_en > ultima) ultima = c.cerrada_en;
  }
  const dias30 = sumaEntre(porDia, desde30, hoy);

  return {
    hoy: porDia.get(hoy) ?? 0,
    ayer: porDia.get(sumarDias(hoy, -1)) ?? 0,
    sem: sumaEntre(porDia, sumarDias(hoy, -6), hoy),
    semAnterior: sumaEntre(porDia, sumarDias(hoy, -13), sumarDias(hoy, -7)),
    mes: sumaEntre(porDia, inicioMes, hoy),
    mesAnterior: sumaEntre(porDia, inicioMesAnt, topeAnt),
    dias30,
    cuentasHoy,
    cuentas30,
    ticket30: cuentas30 ? dias30 / cuentas30 : 0,
    ultima,
    serie14: ultimosDias(hoy, 14).map((d) => porDia.get(d) ?? 0),
  };
}

/** Cómo se pagó: efectivo / transferencia (lo recibido real, repartiendo los mixtos). */
export function pagoRecibido(cuentas: CuentaVenta[]) {
  let efectivo = 0;
  let transferencia = 0;
  for (const c of cuentas) {
    if (c.metodo_pago === "efectivo") efectivo += num(c.total);
    else if (c.metodo_pago === "transferencia") transferencia += num(c.total);
    else if (c.metodo_pago === "mixto") {
      efectivo += num(c.pago_efectivo);
      transferencia += num(c.pago_transferencia);
    }
  }
  return { efectivo, transferencia, total: efectivo + transferencia };
}

const fmtHora = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: TZ });

/** Hora local (0-23) de un instante. */
export function horaEnZona(iso: string): number {
  return Number(fmtHora.format(new Date(iso))) % 24;
}

/** Día de la semana de una fecha local: 0 = domingo ... 6 = sábado. */
export function diaSemana(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export type PuntoHora = { hora: number; etiqueta: string; cuentas: number; total: number };

/** Ventas por hora del día: cuándo se llena el negocio. */
export function ventasPorHora(cuentas: CuentaVenta[]): PuntoHora[] {
  const base: PuntoHora[] = Array.from({ length: 24 }, (_, h) => ({
    hora: h,
    etiqueta: etiquetaHora(h),
    cuentas: 0,
    total: 0,
  }));
  for (const c of cuentas) {
    const p = base[horaEnZona(c.cerrada_en)];
    p.cuentas += 1;
    p.total += num(c.total);
  }
  return base;
}

/**
 * Rota las 24 horas para que la gráfica empiece en el momento más tranquilo del día:
 * así un bar que vende de noche no queda partido a la medianoche.
 */
export function rotarHoras(horas: PuntoHora[]): PuntoHora[] {
  let mejor = 0;
  let minimo = Infinity;
  for (let i = 0; i < 24; i++) {
    const suma = horas[i].total + horas[(i + 1) % 24].total + horas[(i + 2) % 24].total;
    if (suma < minimo) {
      minimo = suma;
      mejor = i;
    }
  }
  const inicio = (mejor + 1) % 24;
  return [...horas.slice(inicio), ...horas.slice(0, inicio)];
}

export function etiquetaHora(h: number): string {
  const sufijo = h < 12 ? "a. m." : "p. m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${sufijo}`;
}

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export type PuntoSemana = { dia: string; total: number; cuentas: number };

/** Ventas por día de la semana (lunes primero). */
export function ventasPorDiaSemana(cuentas: CuentaVenta[]): PuntoSemana[] {
  const acum = DIAS.map((dia) => ({ dia, total: 0, cuentas: 0 }));
  for (const c of cuentas) {
    const i = diaSemana(ymdEnZona(c.cerrada_en));
    acum[i].total += num(c.total);
    acum[i].cuentas += 1;
  }
  return [...acum.slice(1), acum[0]];
}

export type ItemVenta = {
  bar_id?: string;
  cerrada_en?: string; // cuándo se cobró la cuenta del renglón
  producto_id: string | null;
  nombre_producto: string;
  cantidad: number | string;
  subtotal: number | string;
  costo_unitario: number | string | null;
};

export type TopProducto = { nombre: string; cantidad: number; ingresos: number; ganancia: number };

/** Lo más vendido (por unidades) con su ganancia. El costo es el de la venta; si falta, el actual. */
export function topProductos(
  items: ItemVenta[],
  costoActual: Map<string, number>,
): TopProducto[] {
  const m = new Map<string, TopProducto>();
  for (const it of items) {
    const clave = it.producto_id ?? it.nombre_producto.trim().toLowerCase();
    const cant = num(it.cantidad);
    const ingresos = num(it.subtotal);
    const costo =
      it.costo_unitario != null ? num(it.costo_unitario) : (it.producto_id ? costoActual.get(it.producto_id) ?? 0 : 0);
    const p = m.get(clave) ?? { nombre: it.nombre_producto, cantidad: 0, ingresos: 0, ganancia: 0 };
    p.cantidad += cant;
    p.ingresos += ingresos;
    p.ganancia += ingresos - cant * costo;
    m.set(clave, p);
  }
  return [...m.values()].sort((a, b) => b.cantidad - a.cantidad);
}

export type ProductoInv = {
  id: string;
  nombre: string;
  costo: number | string;
  precio: number | string;
  stock: number | string;
  stock_minimo: number | string;
  activo: boolean;
  categoria?: string | null;
};

export type ResumenInventario = {
  activos: number;
  inactivos: number;
  valorCosto: number;
  valorVenta: number;
  agotados: ProductoInv[];
  stockBajo: ProductoInv[];
  negativos: ProductoInv[];
  sinCosto: number;
  sinCategoria: number;
  conCategoria: number;
};

export function resumenInventario(productos: ProductoInv[]): ResumenInventario {
  const activos = productos.filter((p) => p.activo);
  const r: ResumenInventario = {
    activos: activos.length,
    inactivos: productos.length - activos.length,
    valorCosto: 0,
    valorVenta: 0,
    agotados: [],
    stockBajo: [],
    negativos: [],
    sinCosto: 0,
    sinCategoria: 0,
    conCategoria: 0,
  };
  for (const p of activos) {
    const stock = num(p.stock);
    const min = num(p.stock_minimo);
    if (stock > 0) {
      r.valorCosto += stock * num(p.costo);
      r.valorVenta += stock * num(p.precio);
    }
    if (stock < 0) r.negativos.push(p);
    else if (stock === 0) r.agotados.push(p);
    else if (min > 0 && stock <= min) r.stockBajo.push(p);
    if (num(p.costo) === 0) r.sinCosto++;
    if ((p.categoria ?? "").trim()) r.conCategoria++;
    else r.sinCategoria++;
  }
  return r;
}

/** Productos con stock que no se vendieron en el periodo: plata quieta en la bodega. */
export function productosDormidos(productos: ProductoInv[], vendidos: Set<string>) {
  return productos
    .filter((p) => p.activo && num(p.stock) > 0 && !vendidos.has(p.id))
    .map((p) => ({ ...p, inmovilizado: num(p.stock) * num(p.costo) }))
    .sort((a, b) => b.inmovilizado - a.inmovilizado);
}

// ---------------------------------------------------------------------------
// Alertas
// ---------------------------------------------------------------------------
export type Alerta = {
  negocioId: string;
  negocio: string;
  nivel: "crit" | "warn" | "info";
  texto: string;
};

export type DatosAlerta = {
  id: string;
  nombre: string;
  activo: boolean;
  creado: string;
  ultimaVenta: string | null;
  abiertasViejas: number;
  agotados: number;
  negativos: number;
  sinCosto: number;
  usuarios: number;
  ultimaActividad: string | null; // última acción de su equipo en los últimos 14 días (null = ninguna)
  hoy: string; // YYYY-MM-DD
  ahoraMs: number;
};

const DIA_MS = 86_400_000;

export function generarAlertas(negocios: DatosAlerta[]): Alerta[] {
  const out: Alerta[] = [];
  for (const n of negocios) {
    if (!n.activo) continue;
    const base = { negocioId: n.id, negocio: n.nombre };
    const diasDesdeCreado = (n.ahoraMs - new Date(n.creado).getTime()) / DIA_MS;

    if (n.ultimaVenta) {
      const dias = Math.floor((n.ahoraMs - new Date(n.ultimaVenta).getTime()) / DIA_MS);
      if (dias >= 7) out.push({ ...base, nivel: "crit", texto: `Lleva ${dias} días sin registrar ventas` });
      else if (dias >= 3) out.push({ ...base, nivel: "warn", texto: `Lleva ${dias} días sin registrar ventas` });
    } else if (diasDesdeCreado >= 3) {
      out.push({ ...base, nivel: "warn", texto: "Todavía no ha registrado ninguna venta" });
    }

    if (n.usuarios > 0 && diasDesdeCreado >= 14 && !n.ultimaActividad) {
      out.push({ ...base, nivel: "warn", texto: "Su equipo no ha hecho nada en la app en 14 días o más" });
    }
    if (n.abiertasViejas > 0)
      out.push({
        ...base,
        nivel: "warn",
        texto: `${n.abiertasViejas} cuenta${n.abiertasViejas === 1 ? "" : "s"} abierta${n.abiertasViejas === 1 ? "" : "s"} hace más de 12 horas (posible olvido)`,
      });
    if (n.negativos > 0)
      out.push({
        ...base,
        nivel: "crit",
        texto: `${n.negativos} producto${n.negativos === 1 ? "" : "s"} con stock negativo (el inventario no cuadra)`,
      });
    if (n.agotados >= 5)
      out.push({ ...base, nivel: "info", texto: `${n.agotados} productos agotados` });
    if (n.sinCosto > 0)
      out.push({
        ...base,
        nivel: "info",
        texto: `${n.sinCosto} producto${n.sinCosto === 1 ? "" : "s"} sin costo: la ganancia sale inflada`,
      });
  }
  const orden = { crit: 0, warn: 1, info: 2 } as const;
  return out.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
}

// ---------------------------------------------------------------------------
// Consumo estimado de la base de datos (plan gratis de Supabase: 500 MB)
// ---------------------------------------------------------------------------
/** Bytes aproximados por fila, contando índices. Es una estimación, no una medición. */
export const BYTES_POR_FILA: Record<string, number> = {
  cuentas: 260,
  cuenta_items: 300,
  historial: 450,
  movimientos_inventario: 300,
  productos: 320,
  compras: 220,
  compra_items: 160,
  cierres: 650,
};

export const LIMITE_GRATIS_MB = 500;

export function estimarMB(filas: Record<string, number>): number {
  let b = 0;
  for (const [t, n] of Object.entries(filas)) b += n * (BYTES_POR_FILA[t] ?? 250);
  return b / (1024 * 1024);
}

/** "hace 3 h" desde una fecha, con un `ahora` explícito (para no depender del reloj en pruebas). */
export function haceTexto(iso: string | null, ahoraMs: number): string {
  if (!iso) return "—";
  const min = Math.max(0, Math.round((ahoraMs - new Date(iso).getTime()) / 60000));
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "hace 1 día" : `hace ${d} días`;
}

// ---------------------------------------------------------------------------
// Ventas + ganancia de un periodo
// ---------------------------------------------------------------------------
export type Metricas = {
  ventas: number;
  cuentas: number;
  ticket: number;
  costo: number;
  ganancia: number;
  margen: number | null; // % de lo vendido que queda de ganancia
};

/** Costo de un renglón: el congelado al vender; si no lo tiene, el costo actual del producto. */
export function costoDeItem(it: ItemVenta, costoActual: Map<string, number>): number {
  const unit =
    it.costo_unitario != null ? num(it.costo_unitario) : it.producto_id ? (costoActual.get(it.producto_id) ?? 0) : 0;
  return num(it.cantidad) * unit;
}

export function metricas(
  cuentas: CuentaVenta[],
  items: ItemVenta[],
  costoActual: Map<string, number>,
): Metricas {
  const ventas = cuentas.reduce((s, c) => s + num(c.total), 0);
  let ingresos = 0;
  let costo = 0;
  for (const it of items) {
    ingresos += num(it.subtotal);
    costo += costoDeItem(it, costoActual);
  }
  const ganancia = ingresos - costo;
  return {
    ventas,
    cuentas: cuentas.length,
    ticket: cuentas.length ? ventas / cuentas.length : 0,
    costo,
    ganancia,
    margen: ingresos > 0 ? (ganancia / ingresos) * 100 : null,
  };
}

export type BucketSerie = "dia" | "mes";

/** Por día hasta ~2 meses; después por mes (las barras no se vuelven ilegibles). */
export function bucketPara(desde: string, hasta: string): BucketSerie {
  const dias = Math.round((Date.UTC(+hasta.slice(0, 4), +hasta.slice(5, 7) - 1, +hasta.slice(8, 10)) - Date.UTC(+desde.slice(0, 4), +desde.slice(5, 7) - 1, +desde.slice(8, 10))) / 86_400_000) + 1;
  return dias <= 62 ? "dia" : "mes";
}

export const claveDe = (ymd: string, b: BucketSerie) => (b === "dia" ? ymd : ymd.slice(0, 7));

/** Todas las claves (días o meses) del rango, para que los huecos salgan en cero. */
export function clavesEntre(desde: string, hasta: string, b: BucketSerie): string[] {
  const out: string[] = [];
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) {
    const k = claveDe(d, b);
    if (out[out.length - 1] !== k) out.push(k);
  }
  return out;
}

export type PuntoSerie = { clave: string; ventas: number; costo: number; ganancia: number; margen: number | null; cuentas: number };

/** Serie ventas / costo / ganancia por día o mes (para las gráficas de tendencia). */
export function serieVentas(
  cuentas: CuentaVenta[],
  items: ItemVenta[],
  costoActual: Map<string, number>,
  desde: string,
  hasta: string,
): { bucket: BucketSerie; puntos: PuntoSerie[] } {
  const bucket = bucketPara(desde, hasta);
  const m = new Map<string, PuntoSerie & { ingresos: number }>(
    clavesEntre(desde, hasta, bucket).map((k) => [k, { clave: k, ventas: 0, costo: 0, ganancia: 0, margen: null, cuentas: 0, ingresos: 0 }]),
  );
  for (const c of cuentas) {
    const p = m.get(claveDe(ymdEnZona(c.cerrada_en), bucket));
    if (p) {
      p.ventas += num(c.total);
      p.cuentas += 1;
    }
  }
  for (const it of items) {
    if (!it.cerrada_en) continue;
    const p = m.get(claveDe(ymdEnZona(it.cerrada_en), bucket));
    if (!p) continue;
    p.ingresos += num(it.subtotal);
    p.costo += costoDeItem(it, costoActual);
  }
  const puntos = [...m.values()].map(({ ingresos, ...p }) => ({
    ...p,
    ganancia: ingresos - p.costo,
    margen: ingresos > 0 ? ((ingresos - p.costo) / ingresos) * 100 : null,
  }));
  return { bucket, puntos };
}

/** Rango de comparación: los mismos días, justo antes del periodo actual. */
export function periodoAnterior(desde: string, hasta: string): { desde: string; hasta: string } {
  const dias =
    Math.round((Date.UTC(+hasta.slice(0, 4), +hasta.slice(5, 7) - 1, +hasta.slice(8, 10)) - Date.UTC(+desde.slice(0, 4), +desde.slice(5, 7) - 1, +desde.slice(8, 10))) / 86_400_000) + 1;
  return { desde: sumarDias(desde, -dias), hasta: sumarDias(desde, -1) };
}

/** ¿La fecha local del instante cae dentro del rango (ambos extremos incluidos)? */
export function enRango(iso: string, desde: string, hasta: string): boolean {
  const d = ymdEnZona(iso);
  return d >= desde && d <= hasta;
}
