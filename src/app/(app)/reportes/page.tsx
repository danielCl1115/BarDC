import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getBarActual, requireModulo } from "@/lib/modulos";
import { Card, Empty, PageHeader, StatTile, Badge, Field, inputClass, buttonVariants } from "@/components/ui";
import { Icon } from "@/components/icons";
import { PagoPorDiaChart } from "@/components/charts";
import { fmtMoney, fmtDiaYMD, fmtFecha } from "@/lib/format";
import { metodoLabel, metodoTone } from "@/lib/metodo-pago";
import { hoyYMD, diasEntre } from "@/lib/tz";
import {
  PERIODOS,
  MAX_DIAS_EXPORTAR,
  type Periodo,
  type Bucket,
  type FilaBucket,
  calcularRango,
  bucketAuto,
  cargarCuentasCerradas,
  agregarReporte,
  rangoInstantes,
  rangoIncluyeAhora,
} from "@/lib/reportes";
import {
  type FilaCierre,
  cargarCierres,
  cargarEnCurso,
  filasPorCierre,
  sumarResumenes,
} from "@/lib/cierres";
import type { MetodoPago } from "@/lib/types";

function qs(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `?${s}` : "";
}

const pill = (activo: boolean) =>
  `rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
    activo
      ? "border-brand-500 bg-brand-500 text-white"
      : "border-ink/15 bg-surface text-ink-2 hover:bg-plane"
  }`;

type AgruparPor = Bucket | "cierre" | "rango";

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{
    periodo?: string;
    desde?: string;
    hasta?: string;
    hdesde?: string;
    hhasta?: string;
    agrupar?: string;
  }>;
}) {
  await requireAdmin();
  await requireModulo("reportes");
  const { modulos } = await getBarActual();
  const conCierres = modulos.includes("cierres");
  const sp = await searchParams;

  const periodo: Periodo = PERIODOS.some((p) => p.valor === sp.periodo)
    ? (sp.periodo as Periodo)
    : "30d";
  const hoy = hoyYMD();
  const { desde, hasta } = calcularRango(periodo, hoy, sp.desde, sp.hasta);
  // Rango por horas (solo en "Personalizado"): ej. del 26 a las 19:00 al 27 a las 06:00
  const rango =
    periodo === "personalizado" ? rangoInstantes(desde, hasta, sp.hdesde, sp.hhasta) : rangoInstantes(desde, hasta);
  const porHoras = rango.porHoras;
  const porCierre = conCierres && sp.agrupar === "cierre";
  const bucket: Bucket =
    sp.agrupar === "dia" || sp.agrupar === "mes" || sp.agrupar === "anio"
      ? sp.agrupar
      : bucketAuto(desde, hasta);
  const agruparActual: AgruparPor = porCierre ? "cierre" : porHoras ? "rango" : bucket;

  let porMetodo: Record<MetodoPago, { cuentas: number; total: number }>;
  let filas: FilaBucket[];
  let totalPeriodo: number;
  let mixtoDetalle: { enEfectivo: number; enTransferencia: number };
  let hayCuentas: boolean;
  let filasCierre: FilaCierre[] = [];

  if (porCierre) {
    // Una fila por cierre del día (los que se cerraron dentro del periodo), más lo que sigue sin cerrar
    const [lista, enCurso] = await Promise.all([
      cargarCierres({
        desdeISO: rango.inicio.toISOString(),
        hastaISO: rango.fin.toISOString(),
        limite: 400,
      }),
      rangoIncluyeAhora(rango) ? cargarEnCurso() : Promise.resolve(null),
    ]);
    filasCierre = filasPorCierre(lista, enCurso);
    const suma = sumarResumenes([...lista, ...(enCurso && enCurso.cuentas > 0 ? [enCurso] : [])]);
    porMetodo = {
      efectivo: { cuentas: suma.efectivo.cuentas, total: suma.efectivo.total },
      transferencia: { cuentas: suma.transferencia.cuentas, total: suma.transferencia.total },
      mixto: { cuentas: suma.mixto.cuentas, total: suma.mixto.total },
    };
    totalPeriodo = suma.total;
    mixtoDetalle = { enEfectivo: suma.mixto.enEfectivo, enTransferencia: suma.mixto.enTransferencia };
    filas = filasCierre.map((f) => ({
      clave: f.clave,
      etiqueta: f.etiqueta,
      cuentas: f.cuentas,
      efectivo: f.efectivo,
      transferencia: f.transferencia,
      mixto: f.mixto,
    }));
    hayCuentas = suma.cuentas > 0;
  } else {
    const cuentas = await cargarCuentasCerradas(desde, hasta, rango);
    const r = agregarReporte(cuentas, bucket, porHoras ? "Rango" : undefined);
    porMetodo = r.porMetodo;
    filas = r.filas;
    totalPeriodo = r.totalPeriodo;
    mixtoDetalle = r.mixtoDetalle;
    hayCuentas = cuentas.length > 0;
  }

  const dias = diasEntre(desde, hasta);
  const puedeExportar = dias <= MAX_DIAS_EXPORTAR;
  const rangoHorasTexto = `${fmtFecha(rango.inicio.toISOString())} – ${fmtFecha(
    new Date(rango.fin.getTime() - 60_000).toISOString(),
  )}`;
  const rangoTexto = porHoras
    ? rangoHorasTexto
    : desde === hasta
      ? fmtDiaYMD(desde)
      : `${fmtDiaYMD(desde)} – ${fmtDiaYMD(hasta)}`;
  // Lo que viaja en los enlaces cuando el periodo es personalizado (fechas y, si hay, horas)
  const paramsPersonalizado: Record<string, string | undefined> =
    periodo === "personalizado"
      ? {
          desde,
          hasta,
          hdesde: porHoras ? rango.horaDesde : undefined,
          hhasta: porHoras ? rango.horaHasta : undefined,
        }
      : {};
  const nombreBucket =
    agruparActual === "cierre"
      ? "Cierre"
      : agruparActual === "rango"
        ? "Rango"
        : agruparActual === "dia"
        ? "Día"
        : agruparActual === "mes"
          ? "Mes"
          : "Año";
  const opcionesAgrupar: AgruparPor[] = porHoras
    ? conCierres
      ? ["rango", "cierre"]
      : ["rango"]
    : conCierres
      ? ["dia", "mes", "anio", "cierre"]
      : ["dia", "mes", "anio"];
  const etiquetaAgrupar = (b: AgruparPor) =>
    b === "dia" ? "Día" : b === "mes" ? "Mes" : b === "anio" ? "Año" : b === "rango" ? "Rango" : "Cierre";

  return (
    <>
      <PageHeader title="Reportes" description={`Ventas del periodo: ${rangoTexto}`} />

      <Card title="Filtros">
        <div className="flex flex-wrap gap-2">
          {PERIODOS.map((p) => (
            <Link
              key={p.valor}
              href={`/reportes${qs({ periodo: p.valor, agrupar: porCierre ? "cierre" : undefined })}`}
              className={pill(periodo === p.valor)}
            >
              {p.etiqueta}
            </Link>
          ))}
        </div>

        {periodo === "personalizado" ? (
          <form method="get" className="mt-4 flex flex-wrap items-end gap-3 border-t border-ink/8 pt-4">
            <input type="hidden" name="periodo" value="personalizado" />
            {porCierre ? <input type="hidden" name="agrupar" value="cierre" /> : null}
            <Field label="Desde (día)">
              <input type="date" name="desde" defaultValue={desde} className={inputClass} />
            </Field>
            <Field label="Hora">
              <input type="time" name="hdesde" defaultValue={rango.horaDesde} className={inputClass} />
            </Field>
            <Field label="Hasta (día)">
              <input type="date" name="hasta" defaultValue={hasta} className={inputClass} />
            </Field>
            <Field label="Hora">
              <input type="time" name="hhasta" defaultValue={rango.horaHasta} className={inputClass} />
            </Field>
            <button
              type="submit"
              className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium ${buttonVariants.primary}`}
            >
              Aplicar
            </button>
            <p className="w-full text-xs text-ink-3">
              Para un turno de noche: desde el día 26 a las 19:00 hasta el día 27 a las 06:00. Con 00:00 y 23:59
              se ven los días completos.
            </p>
          </form>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink/8 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-3">Agrupar por:</span>
            {opcionesAgrupar.map((b) => (
              <Link
                key={b}
                href={`/reportes${qs({ periodo, ...paramsPersonalizado, agrupar: b })}`}
                className={pill(agruparActual === b)}
              >
                {etiquetaAgrupar(b)}
              </Link>
            ))}
          </div>

          {puedeExportar ? (
            <a
              href={`/reportes/exportar${qs({ periodo, desde, hasta, hdesde: porHoras ? rango.horaDesde : undefined, hhasta: porHoras ? rango.horaHasta : undefined, agrupar: agruparActual })}`}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${buttonVariants.secondary}`}
            >
              <Icon name="download" size={16} />
              Exportar a Excel
            </a>
          ) : (
            <span className="text-xs text-ink-3">
              Para exportar, elige un periodo de máximo {MAX_DIAS_EXPORTAR} días.
            </span>
          )}
        </div>

        {porCierre ? (
          <p className="mt-4 border-t border-ink/8 pt-4 text-xs text-ink-3">
            Cada fila es un cierre del día (se cuenta en el periodo según cuándo se cerró). «En curso» es lo
            cobrado desde el último cierre que aún no se ha cerrado.
          </p>
        ) : null}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Total del periodo" value={fmtMoney(totalPeriodo)} />
        <StatTile label="Efectivo" value={fmtMoney(porMetodo.efectivo.total)} />
        <StatTile label="Transferencia" value={fmtMoney(porMetodo.transferencia.total)} />
        <StatTile label="Mixto" value={fmtMoney(porMetodo.mixto.total)} />
      </div>

      <Card title="Ventas por método de pago" description={`Agrupado por ${nombreBucket.toLowerCase()}`}>
        {filas.length === 0 ? (
          <Empty>
            {porCierre ? "No hay cierres en este periodo." : "No hay cuentas cerradas en este periodo."}
          </Empty>
        ) : (
          <PagoPorDiaChart data={filas} />
        )}
      </Card>

      <Card
        title="Cuentas por método de pago"
        description="Cada cuenta cuenta una sola vez, en su método real"
      >
        {!hayCuentas ? (
          <Empty>
            {porCierre ? "No hay cierres en este periodo." : "No hay cuentas cerradas en este periodo."}
          </Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {(["efectivo", "transferencia", "mixto"] as MetodoPago[]).map((m) => (
              <div key={m} className="rounded-lg border border-ink/8 bg-plane p-4">
                <Badge tone={metodoTone(m)}>{metodoLabel(m)}</Badge>
                <div className="mt-2 text-xl font-bold text-ink">{fmtMoney(porMetodo[m].total)}</div>
                <div className="text-xs text-ink-3">
                  {porMetodo[m].cuentas} cuenta{porMetodo[m].cuentas === 1 ? "" : "s"}
                </div>
                {m === "mixto" && porMetodo.mixto.cuentas > 0 ? (
                  <dl className="mt-3 space-y-1 border-t border-ink/8 pt-3 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-ink-3">De eso, en efectivo</dt>
                      <dd className="font-medium text-ink">{fmtMoney(mixtoDetalle.enEfectivo)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-ink-3">De eso, en transferencia</dt>
                      <dd className="font-medium text-ink">{fmtMoney(mixtoDetalle.enTransferencia)}</dd>
                    </div>
                  </dl>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title={`Detalle por ${nombreBucket.toLowerCase()}`}>
        {filas.length === 0 ? (
          <Empty>
            {porCierre ? "No hay cierres en este periodo." : "No hay cuentas cerradas en este periodo."}
          </Empty>
        ) : porCierre ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-ink-3">
                  <th className="pb-2 pr-4 font-medium">Cierre</th>
                  <th className="pb-2 pr-4 text-right font-medium">Cuentas</th>
                  <th className="pb-2 pr-4 text-right font-medium">Efectivo</th>
                  <th className="pb-2 pr-4 text-right font-medium">Transferencia</th>
                  <th className="pb-2 pr-4 text-right font-medium">Mixto</th>
                  <th className="pb-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {[...filasCierre].reverse().map((f) => (
                  <tr key={f.clave} className="border-t border-ink/6">
                    <td className="py-3 pr-4">
                      {f.id ? (
                        <Link href={`/cierres/${f.id}`} className="font-medium text-brand-700 hover:underline">
                          {f.etiqueta}
                        </Link>
                      ) : (
                        <Link href="/cierres" className="font-medium text-warn hover:underline">
                          {f.etiqueta}
                        </Link>
                      )}
                      <div className="text-xs text-ink-3">{f.rango}</div>
                    </td>
                    <td className="py-3 pr-4 text-right">{f.cuentas}</td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(f.efectivo)}</td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(f.transferencia)}</td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(f.mixto)}</td>
                    <td className="py-3 text-right font-medium text-ink">{fmtMoney(f.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-sm">
              <colgroup>
                <col />
                <col className="w-24" />
                <col className="w-32" />
                <col className="w-32" />
                <col className="w-28" />
                <col className="w-32" />
              </colgroup>
              <thead>
                <tr className="text-left text-ink-3">
                  <th className="pb-2 pr-4 font-medium">{nombreBucket}</th>
                  <th className="pb-2 pr-4 text-right font-medium">Cuentas</th>
                  <th className="pb-2 pr-4 text-right font-medium">Efectivo</th>
                  <th className="pb-2 pr-4 text-right font-medium">Transferencia</th>
                  <th className="pb-2 pr-4 text-right font-medium">Mixto</th>
                  <th className="pb-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {[...filas].reverse().map((f) => (
                  <tr key={f.clave} className="border-t border-ink/6">
                    <td className="py-3 pr-4">{porHoras ? rangoHorasTexto : f.etiqueta}</td>
                    <td className="py-3 pr-4 text-right">{f.cuentas}</td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(f.efectivo)}</td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(f.transferencia)}</td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(f.mixto)}</td>
                    <td className="py-3 text-right font-medium text-ink">
                      {fmtMoney(f.efectivo + f.transferencia + f.mixto)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
