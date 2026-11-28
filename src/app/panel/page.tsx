import Link from "next/link";
import { requireSuperAdmin } from "@/lib/super-admin";
import { isAdminClientConfigured } from "@/lib/supabase/admin";
import { Card, PageHeader, Badge, Empty } from "@/components/ui";
import { Icon } from "@/components/icons";
import {
  CompararNegociosChart,
  GananciaProductosChart,
  TopProductosChart,
  VentasPorNegocioChart,
} from "@/components/charts";
import { fmtDiaYMD, fmtMesAnio, fmtMoney, fmtCantidad } from "@/lib/format";
import { hoyYMD, ymdEnZona } from "@/lib/tz";
import { PERIODOS, calcularRango, type Periodo } from "@/lib/periodos";
import {
  LIMITE_GRATIS_MB,
  bucketPara,
  claveDe,
  clavesEntre,
  enRango,
  estimarMB,
  generarAlertas,
  haceTexto,
  metricas,
  topProductos,
  type DatosAlerta,
} from "@/lib/panel-calculos";
import { armarNegocios, cargarBasePanel, ultimasVentas, type NegocioPanel } from "@/lib/panel-datos";
import { colorNegocio } from "@/lib/panel-colores";
import { BarActivoControl } from "./bar-activo-control";
import { BarraReparto, Delta, Kpi, PeriodoChips } from "./componentes";

function textoRango(desde: string, hasta: string) {
  return desde === hasta ? fmtDiaYMD(desde) : `${fmtDiaYMD(desde)} – ${fmtDiaYMD(hasta)}`;
}

const pct = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`);

export default async function PanelPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; desde?: string; hasta?: string }>;
}) {
  await requireSuperAdmin();

  if (!isAdminClientConfigured) {
    return (
      <>
        <PageHeader title="Tablero" description="Todos los negocios que usan Stockeo" />
        <Empty icon="store">Falta SUPABASE_SERVICE_ROLE_KEY para poder ver los datos de todos los negocios.</Empty>
      </>
    );
  }

  const sp = await searchParams;
  const periodo: Periodo = PERIODOS.some((p) => p.valor === sp.periodo) ? (sp.periodo as Periodo) : "30d";
  const hoy = hoyYMD();
  const { desde, hasta } = calcularRango(periodo, hoy, sp.desde, sp.hasta);

  const base = await cargarBasePanel({ desde, hasta });
  const negocios = armarNegocios(base);
  const ultimas = await ultimasVentas(negocios.map((n) => n.bar.id));

  // ---- Totales de todos los negocios juntos
  const costoGlobal = new Map(base.productos.map((p) => [p.id, Number(p.costo ?? 0)]));
  const cuentasAct = base.cuentas.filter((c) => enRango(c.cerrada_en, desde, hasta));
  const itemsAct = base.items.filter((i) => i.cerrada_en && enRango(i.cerrada_en, desde, hasta));
  const cuentasAnt = base.cuentas.filter((c) => enRango(c.cerrada_en, base.ant.desde, base.ant.hasta));
  const itemsAnt = base.items.filter((i) => i.cerrada_en && enRango(i.cerrada_en, base.ant.desde, base.ant.hasta));
  const total = metricas(cuentasAct, itemsAct, costoGlobal);
  const totalAnt = metricas(cuentasAnt, itemsAnt, costoGlobal);

  // ---- Gráfica: ventas por día (o mes) apiladas por negocio
  const bucket = bucketPara(desde, hasta);
  const claves = clavesEntre(desde, hasta, bucket);
  const orden = [...negocios].sort((a, b) => b.actual.ventas - a.actual.ventas);
  const series = negocios.map((n, i) => ({ key: `n${i}`, nombre: n.bar.nombre, color: colorNegocio(i) }));
  const serieDatos = claves.map((k) => {
    const fila: Record<string, number | string> = {
      etiqueta: bucket === "dia" ? fmtDiaYMD(k) : fmtMesAnio(k),
    };
    for (const s of series) fila[s.key] = 0;
    return fila;
  });
  const idx = new Map(claves.map((k, i) => [k, i]));
  const indiceNegocio = new Map(negocios.map((n, i) => [n.bar.id, i]));
  for (const c of cuentasAct) {
    const f = serieDatos[idx.get(claveDe(ymdEnZona(c.cerrada_en), bucket)) ?? -1];
    const ni = indiceNegocio.get(c.bar_id);
    if (f && ni !== undefined) f[`n${ni}`] = Number(f[`n${ni}`]) + Number(c.total ?? 0);
  }

  // ---- Lo más vendido en todos los negocios
  const top = topProductos(itemsAct, costoGlobal);
  const topUnidades = top.slice(0, 8).map((p) => ({ nombre: p.nombre, cantidad: p.cantidad }));
  const topGanancia = [...top]
    .sort((a, b) => b.ganancia - a.ganancia)
    .slice(0, 8)
    .map((p) => ({
      nombre: p.nombre,
      ganancia: p.ganancia,
      ventas: p.ingresos,
      margen: p.ingresos > 0 ? (p.ganancia / p.ingresos) * 100 : 0,
    }));

  // ---- Alertas
  const datosAlerta: DatosAlerta[] = negocios.map((n) => ({
    id: n.bar.id,
    nombre: n.bar.nombre,
    activo: n.bar.activo,
    creado: n.bar.created_at,
    ultimaVenta: ultimas.get(n.bar.id) ?? null,
    abiertasViejas: n.abiertasViejas,
    agotados: n.inv.agotados.length,
    negativos: n.inv.negativos.length,
    sinCosto: n.inv.sinCosto,
    usuarios: n.equipo.length,
    ultimaActividad: n.ultimaActividad,
    hoy,
    ahoraMs: base.ahoraMs,
  }));
  const alertas = generarAlertas(datosAlerta);

  // ---- Consumo estimado de la base de datos
  const mbTotal = estimarMB(base.filas);
  const usoPct = Math.min(100, (mbTotal / LIMITE_GRATIS_MB) * 100);

  const estado = (n: NegocioPanel) => {
    if (!n.bar.activo) return <Badge tone="crit">Desactivado</Badge>;
    const u = ultimas.get(n.bar.id) ?? null;
    if (u && ymdEnZona(u) === hoy) return <Badge tone="good">Vendiendo hoy</Badge>;
    if (!u) return <Badge tone="neutral">Sin ventas aún</Badge>;
    const dias = Math.floor((base.ahoraMs - new Date(u).getTime()) / 86_400_000);
    return dias >= 3 ? <Badge tone="warn">Sin ventas hace {dias} días</Badge> : <Badge tone="neutral">Sin ventas hoy</Badge>;
  };

  const enlaceDetalle = (id: string) =>
    `/panel/negocio/${id}${
      periodo === "30d"
        ? ""
        : `?periodo=${periodo}${periodo === "personalizado" ? `&desde=${desde}&hasta=${hasta}` : ""}`
    }`;

  return (
    <>
      <PageHeader title="Tablero" description="Todos tus negocios en una sola vista: ventas, ganancia y cómo va cada uno" />

      <PeriodoChips
        base="/panel"
        periodo={periodo}
        desde={desde}
        hasta={hasta}
        rangoTexto={`${textoRango(desde, hasta)} · comparado con ${textoRango(base.ant.desde, base.ant.hasta)}`}
      />

      {/* Indicadores de todos los negocios juntos */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5 [&>:first-child]:col-span-2 lg:[&>:first-child]:col-span-1">
        <Kpi label="Ventas" value={fmtMoney(total.ventas)} icon="cash" destacado>
          <Delta actual={total.ventas} anterior={totalAnt.ventas} className="[&_span]:text-white/60" />
        </Kpi>
        <Kpi label="Ganancia" value={fmtMoney(total.ganancia)} icon="trend">
          <Delta actual={total.ganancia} anterior={totalAnt.ganancia} />
        </Kpi>
        <Kpi label="Margen" value={pct(total.margen)} icon="chart">
          <span className="text-[12px] text-ink-3">de lo vendido queda de ganancia</span>
        </Kpi>
        <Kpi label="Cuentas cobradas" value={total.cuentas} icon="receipt">
          <Delta actual={total.cuentas} anterior={totalAnt.cuentas} />
        </Kpi>
        <Kpi label="Ticket promedio" value={fmtMoney(total.ticket)} icon="tag">
          <Delta actual={total.ticket} anterior={totalAnt.ticket} />
        </Kpi>
      </div>

      {/* Alertas */}
      {alertas.length > 0 ? (
        <Card title="Requiere tu atención" description="Cosas que conviene mirar hoy">
          <ul className="-my-1 divide-y divide-line/70">
            {alertas.map((a, i) => (
              <li key={i}>
                <Link
                  href={`/panel/negocio/${a.negocioId}`}
                  className="flex items-start gap-3 py-3 transition-colors hover:text-brand-700"
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      a.nivel === "crit" ? "bg-crit/10 text-crit" : a.nivel === "warn" ? "bg-warn/15 text-warn" : "bg-brand-50 text-brand-600"
                    }`}
                  >
                    <Icon name={a.nivel === "info" ? "info" : "alert"} size={15} />
                  </span>
                  <span className="min-w-0 flex-1 text-[14px] text-ink-2">
                    <span className="font-semibold text-ink">{a.negocio}</span> · {a.texto}
                  </span>
                  <Icon name="chevronRight" size={16} className="mt-1 shrink-0 text-ink-3" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {/* Gráficas por negocio */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Ventas por negocio" description={bucket === "dia" ? "Cada barra es un día; los colores son los negocios" : "Cada barra es un mes"}>
          {total.cuentas === 0 ? <Empty icon="chart">Sin ventas en este periodo.</Empty> : <VentasPorNegocioChart data={serieDatos} series={series} />}
        </Card>
        <Card title="Ventas y ganancia por negocio" description="Lo que entra y lo que de verdad queda">
          {total.cuentas === 0 ? (
            <Empty icon="chart">Sin ventas en este periodo.</Empty>
          ) : (
            <CompararNegociosChart data={orden.map((n) => ({ nombre: n.bar.nombre, ventas: n.actual.ventas, ganancia: n.actual.ganancia }))} />
          )}
        </Card>
      </div>

      {/* Un bloque por negocio */}
      <section aria-label="Negocios" className="space-y-4">
        <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Cada negocio</h2>
        {negocios.length === 0 ? (
          <Empty icon="store">Todavía no hay negocios.</Empty>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {orden.map((n) => {
              const i = indiceNegocio.get(n.bar.id) ?? 0;
              const parte = total.ventas > 0 ? (n.actual.ventas / total.ventas) * 100 : 0;
              return (
                <article key={n.bar.id} className="min-w-0 rounded-2xl border border-line/80 bg-surface p-5 shadow-card sm:p-6">
                  <header className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={enlaceDetalle(n.bar.id)}
                        className="group inline-flex items-center gap-2 font-display text-[18px] font-bold tracking-tight text-ink hover:text-brand-700"
                      >
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: colorNegocio(i) }} />
                        <span className="truncate">{n.bar.nombre}</span>
                        <Icon name="arrowRight" size={16} className="opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                      <div className="mt-1 text-[12.5px] text-ink-3">
                        Última venta: {haceTexto(ultimas.get(n.bar.id) ?? null, base.ahoraMs)} · cliente desde {fmtDiaYMD(ymdEnZona(n.bar.created_at))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {estado(n)}
                      <BarActivoControl barId={n.bar.id} nombre={n.bar.nombre} activo={n.bar.activo} />
                    </div>
                  </header>

                  <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
                    <div>
                      <div className="text-[12px] text-ink-3">Ventas</div>
                      <div className="num font-display text-[20px] font-bold text-ink">{fmtMoney(n.actual.ventas)}</div>
                      <Delta actual={n.actual.ventas} anterior={n.anterior.ventas} />
                    </div>
                    <div>
                      <div className="text-[12px] text-ink-3">Ganancia</div>
                      <div className="num font-display text-[20px] font-bold text-good">{fmtMoney(n.actual.ganancia)}</div>
                      <Delta actual={n.actual.ganancia} anterior={n.anterior.ganancia} />
                    </div>
                    <div>
                      <div className="text-[12px] text-ink-3">Margen</div>
                      <div className="num font-display text-[20px] font-bold text-ink">{pct(n.actual.margen)}</div>
                      <div className="text-[12px] text-ink-3">{parte.toLocaleString("es-CO", { maximumFractionDigits: 0 })} % de las ventas</div>
                    </div>
                    <div>
                      <div className="text-[12px] text-ink-3">Cuentas · ticket</div>
                      <div className="num font-display text-[20px] font-bold text-ink">{n.actual.cuentas}</div>
                      <div className="text-[12px] text-ink-3">{fmtMoney(n.actual.ticket)} c/u</div>
                    </div>
                  </div>

                  <div className="mt-5">
                    <BarraReparto
                      partes={[
                        { nombre: "Efectivo", valor: n.efectivo, color: "#0891b2", texto: fmtMoney(n.efectivo) },
                        { nombre: "Transferencia", valor: n.transferencia, color: "#7c3aed", texto: fmtMoney(n.transferencia) },
                      ]}
                    />
                  </div>

                  <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line/70 pt-4 text-[13px] sm:grid-cols-4">
                    <div>
                      <dt className="text-ink-3">Equipo</dt>
                      <dd className="font-semibold text-ink">
                        {n.equipo.length} · {n.usuariosActivos7d} activos 7 d
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-3">Cuentas abiertas</dt>
                      <dd className="font-semibold text-ink">{n.abiertas}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-3">Productos</dt>
                      <dd className="font-semibold text-ink">
                        {fmtCantidad(n.inv.activos)}
                        {n.inv.agotados.length + n.inv.stockBajo.length > 0 ? (
                          <span className="font-normal text-warn"> · {n.inv.agotados.length + n.inv.stockBajo.length} en alerta</span>
                        ) : null}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-3">Inventario (costo)</dt>
                      <dd className="font-semibold text-ink">{fmtMoney(n.inv.valorCosto)}</dd>
                    </div>
                  </dl>

                  <Link
                    href={enlaceDetalle(n.bar.id)}
                    className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-brand-700 hover:text-brand-800"
                  >
                    Ver todo de {n.bar.nombre}
                    <Icon name="arrowRight" size={15} />
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Lo más vendido en todos */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Lo más vendido (todos los negocios)" description="Por unidades">
          {topUnidades.length === 0 ? <Empty icon="box">Sin ventas en este periodo.</Empty> : <TopProductosChart data={topUnidades} />}
        </Card>
        <Card title="Lo que más ganancia deja" description="En pesos (pasa el cursor para ver el margen)">
          {topGanancia.length === 0 ? <Empty icon="trend">Sin ventas en este periodo.</Empty> : <GananciaProductosChart data={topGanancia} />}
        </Card>
      </div>

      {/* Consumo de la plataforma */}
      <Card
        title="Qué tan llena está tu base de datos"
        description="Estimado por la cantidad de registros; el plan gratis de Supabase incluye 500 MB"
      >
        <div className="flex items-end justify-between gap-3">
          <div className="num font-display text-[26px] font-bold text-ink">
            ≈ {mbTotal.toLocaleString("es-CO", { maximumFractionDigits: 1 })} MB
          </div>
          <div className="text-[13px] text-ink-3">de {LIMITE_GRATIS_MB} MB ({usoPct.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %)</div>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-plane">
          <div
            className={`h-full rounded-full ${usoPct >= 80 ? "bg-crit" : usoPct >= 50 ? "bg-warn" : "bg-brand-500"}`}
            style={{ width: `${Math.max(usoPct, 1)}%` }}
          />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] sm:grid-cols-4">
          {(
            [
              ["cuentas", "Cuentas"],
              ["cuenta_items", "Renglones vendidos"],
              ["historial", "Historial"],
              ["movimientos_inventario", "Mov. de inventario"],
              ["productos", "Productos"],
              ["compras", "Compras"],
              ["cierres", "Cierres"],
            ] as const
          ).map(([k, nombre]) => (
            <div key={k}>
              <dt className="text-ink-3">{nombre}</dt>
              <dd className="num font-semibold text-ink">{(base.filas[k] ?? 0).toLocaleString("es-CO")}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[12.5px] leading-relaxed text-ink-3">
          Es una cuenta aproximada, no una medición exacta. Para ver el número real: Supabase → Reports → Database.
        </p>
      </Card>
    </>
  );
}
