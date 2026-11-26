import { createClient } from "@/lib/supabase/server";
import { fmtDiaYMD, fmtMesAnio } from "@/lib/format";
import { sumarDias, diasEntre, inicioDiaUTC, instanteLocalUTC, ymdEnZona } from "@/lib/tz";
import type { Cuenta, MetodoPago } from "@/lib/types";

export type { Periodo } from "@/lib/periodos";
export { PERIODOS, FECHA_RE, MAX_DIAS_EXPORTAR, calcularRango } from "@/lib/periodos";

export type Bucket = "dia" | "mes" | "anio";

export function bucketAuto(desde: string, hasta: string): Bucket {
  const dias = diasEntre(desde, hasta);
  if (dias <= 62) return "dia";
  if (dias <= 731) return "mes";
  return "anio";
}

export function claveBucket(fechaISO: string, bucket: Bucket): string {
  const ymd = ymdEnZona(fechaISO);
  return bucket === "dia" ? ymd : bucket === "mes" ? ymd.slice(0, 7) : ymd.slice(0, 4);
}

export function etiquetaBucket(clave: string, bucket: Bucket): string {
  if (bucket === "dia") return fmtDiaYMD(clave);
  if (bucket === "mes") return fmtMesAnio(clave);
  return clave;
}

export type CuentaReporte = Pick<
  Cuenta,
  "nombre_cliente" | "metodo_pago" | "total" | "pago_efectivo" | "pago_transferencia" | "cerrada_en"
>;

export type FilaBucket = {
  clave: string;
  etiqueta: string;
  cuentas: number;
  efectivo: number;
  transferencia: number;
  mixto: number;
};

// ----------------------------------------------------------------------------
// Rango por horas: "del 26 a las 19:00 al 27 a las 06:00" (un turno de noche)
// ----------------------------------------------------------------------------
export const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const HORA_INICIO_DIA = "00:00";
export const HORA_FIN_DIA = "23:59";

export type RangoInstantes = {
  inicio: Date; // desde (incluido)
  fin: Date; // hasta (excluido); el minuto final elegido SÍ se incluye
  porHoras: boolean; // false = días completos (como siempre)
  horaDesde: string;
  horaHasta: string;
};

/**
 * Convierte fechas + horas locales en el rango exacto a consultar. Si las horas
 * son las de siempre (00:00 a 23:59) o no vienen, son días completos.
 */
export function rangoInstantes(
  desde: string,
  hasta: string,
  horaDesde?: string | null,
  horaHasta?: string | null,
): RangoInstantes {
  const hd = horaDesde && HORA_RE.test(horaDesde) ? horaDesde : HORA_INICIO_DIA;
  const hh = horaHasta && HORA_RE.test(horaHasta) ? horaHasta : HORA_FIN_DIA;
  const porHoras = hd !== HORA_INICIO_DIA || hh !== HORA_FIN_DIA;

  if (!porHoras) {
    return {
      inicio: inicioDiaUTC(desde),
      fin: inicioDiaUTC(sumarDias(hasta, 1)),
      porHoras: false,
      horaDesde: hd,
      horaHasta: hh,
    };
  }

  let inicio = instanteLocalUTC(desde, hd);
  let fin = new Date(instanteLocalUTC(hasta, hh).getTime() + 60_000);
  if (fin.getTime() <= inicio.getTime()) {
    // Si las pusieron al revés, se ordenan (igual que con las fechas)
    const a = instanteLocalUTC(hasta, hh);
    const b = new Date(instanteLocalUTC(desde, hd).getTime() + 60_000);
    inicio = a;
    fin = b;
  }
  return { inicio, fin, porHoras: true, horaDesde: hd, horaHasta: hh };
}

/** true si el rango llega hasta "ahora" o más allá (incluye lo que sigue sin cerrar). */
export function rangoIncluyeAhora(rango: { fin: Date }): boolean {
  return rango.fin.getTime() > Date.now();
}

export async function cargarCuentasCerradas(
  desde: string,
  hasta: string,
  rango?: { inicio: Date; fin: Date },
): Promise<CuentaReporte[]> {
  const inicio = rango?.inicio ?? inicioDiaUTC(desde);
  const fin = rango?.fin ?? inicioDiaUTC(sumarDias(hasta, 1));
  const supabase = await createClient();
  const { data } = await supabase
    .from("cuentas")
    .select("nombre_cliente, metodo_pago, total, pago_efectivo, pago_transferencia, cerrada_en")
    .eq("estado", "cerrada")
    .gte("cerrada_en", inicio.toISOString())
    .lt("cerrada_en", fin.toISOString())
    .order("cerrada_en", { ascending: true })
    .limit(5000);
  return (data ?? []) as CuentaReporte[];
}

/**
 * Junta las cuentas por forma de pago y por día/mes/año. Con `etiquetaUnica`
 * todo va en UNA sola fila con ese nombre (reporte por rango de horas).
 */
export function agregarReporte(cuentas: CuentaReporte[], bucket: Bucket, etiquetaUnica?: string) {
  const porMetodo: Record<MetodoPago, { cuentas: number; total: number }> = {
    efectivo: { cuentas: 0, total: 0 },
    transferencia: { cuentas: 0, total: 0 },
    mixto: { cuentas: 0, total: 0 },
  };
  const porBucket = new Map<string, FilaBucket>();
  // De los pagos mixtos: cuánto fue en efectivo y cuánto por transferencia
  const mixtoDetalle = { enEfectivo: 0, enTransferencia: 0 };

  for (const c of cuentas) {
    if (!c.metodo_pago || !c.cerrada_en) continue;
    porMetodo[c.metodo_pago].cuentas += 1;
    porMetodo[c.metodo_pago].total += Number(c.total);
    if (c.metodo_pago === "mixto") {
      mixtoDetalle.enEfectivo += Number(c.pago_efectivo ?? 0);
      mixtoDetalle.enTransferencia += Number(c.pago_transferencia ?? 0);
    }

    const clave = etiquetaUnica ? "rango" : claveBucket(c.cerrada_en, bucket);
    const fila =
      porBucket.get(clave) ??
      {
        clave,
        etiqueta: etiquetaUnica ?? etiquetaBucket(clave, bucket),
        cuentas: 0,
        efectivo: 0,
        transferencia: 0,
        mixto: 0,
      };
    fila.cuentas += 1;
    fila[c.metodo_pago] += Number(c.total);
    porBucket.set(clave, fila);
  }

  const filas = [...porBucket.values()].sort((a, b) => a.clave.localeCompare(b.clave));
  const totalPeriodo = porMetodo.efectivo.total + porMetodo.transferencia.total + porMetodo.mixto.total;
  return { porMetodo, filas, totalPeriodo, mixtoDetalle };
}
