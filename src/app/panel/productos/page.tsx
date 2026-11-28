import Link from "next/link";
import { requireSuperAdmin } from "@/lib/super-admin";
import { isAdminClientConfigured } from "@/lib/supabase/admin";
import { Card, PageHeader, Empty, chip } from "@/components/ui";
import { GananciaProductosChart, TopProductosChart } from "@/components/charts";
import { fmtDiaYMD, fmtMoney, fmtCantidad } from "@/lib/format";
import { hoyYMD } from "@/lib/tz";
import { PERIODOS, calcularRango, type Periodo } from "@/lib/periodos";
import { costoDeItem, enRango } from "@/lib/panel-calculos";
import { cargarBasePanel } from "@/lib/panel-datos";
import { colorNegocio } from "@/lib/panel-colores";
import { Kpi, PeriodoChips, qs } from "../componentes";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Agregado = {
  nombre: string;
  cantidad: number;
  ingresos: number;
  costo: number;
  porNegocio: Map<string, number>;
  precioMin: number;
  precioMax: number;
  costoMin: number;
  costoMax: number;
};

function fmtRango(min: number, max: number): string {
  if (min === Infinity) return "—";
  if (min === max) return fmtMoney(min);
  return `${fmtMoney(min)} – ${fmtMoney(max)}`;
}

const pct = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`);

export default async function PanelProductosPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; desde?: string; hasta?: string; bar?: string }>;
}) {
  await requireSuperAdmin();

  if (!isAdminClientConfigured) {
    return (
      <>
        <PageHeader title="Qué se vende" description="Entre todos los negocios" />
        <Empty icon="box">Falta SUPABASE_SERVICE_ROLE_KEY.</Empty>
      </>
    );
  }

  const sp = await searchParams;
  const periodo: Periodo = PERIODOS.some((p) => p.valor === sp.periodo) ? (sp.periodo as Periodo) : "30d";
  const hoy = hoyYMD();
  const { desde, hasta } = calcularRango(periodo, hoy, sp.desde, sp.hasta);
  const rangoTexto = desde === hasta ? fmtDiaYMD(desde) : `${fmtDiaYMD(desde)} – ${fmtDiaYMD(hasta)}`;

  // Se carga todo el panel una vez y se filtra por negocio aquí (así los chips funcionan sin otra consulta).
  const base = await cargarBasePanel({ desde, hasta });
  const barSel = sp.bar && UUID_RE.test(sp.bar) && base.bares.some((b) => b.id === sp.bar) ? sp.bar : undefined;
  const indice = new Map(base.bares.map((b, i) => [b.id, i]));
  const nombreBar = new Map(base.bares.map((b) => [b.id, b.nombre]));


  const costoActual = new Map(base.productos.map((p) => [p.id, Number(p.costo ?? 0)]));
  const delBar = <T extends { bar_id: string }>(f: T) => !barSel || f.bar_id === barSel;
  const items = base.items.filter((i) => delBar(i) && i.cerrada_en && enRango(i.cerrada_en, desde, hasta));

  // ---- Agrupar por nombre de producto (entre negocios)
  const mapa = new Map<string, Agregado>();
  for (const it of items) {
    const key = it.nombre_producto.trim().toLowerCase();
    const a = mapa.get(key) ?? {
      nombre: it.nombre_producto,
      cantidad: 0,
      ingresos: 0,
      costo: 0,
      porNegocio: new Map<string, number>(),
      precioMin: Infinity,
      precioMax: 0,
      costoMin: Infinity,
      costoMax: 0,
    };
    const cant = Number(it.cantidad ?? 0);
    a.cantidad += cant;
    a.ingresos += Number(it.subtotal ?? 0);
    a.costo += costoDeItem(it, costoActual);
    a.porNegocio.set(it.bar_id, (a.porNegocio.get(it.bar_id) ?? 0) + cant);
    mapa.set(key, a);
  }
  for (const p of base.productos) {
    if (barSel && p.bar_id !== barSel) continue;
    const a = mapa.get(p.nombre.trim().toLowerCase());
    if (!a) continue;
    const costo = Number(p.costo ?? 0);
    const precio = Number(p.precio ?? 0);
    a.costoMin = Math.min(a.costoMin, costo);
    a.costoMax = Math.max(a.costoMax, costo);
    a.precioMin = Math.min(a.precioMin, precio);
    a.precioMax = Math.max(a.precioMax, precio);
  }

  const filas = [...mapa.values()]
    .map((a) => ({ ...a, ganancia: a.ingresos - a.costo, margen: a.ingresos > 0 ? ((a.ingresos - a.costo) / a.ingresos) * 100 : null }))
    .sort((a, b) => b.cantidad - a.cantidad);

  const unidades = filas.reduce((s, f) => s + f.cantidad, 0);
  const ingresos = filas.reduce((s, f) => s + f.ingresos, 0);
  const ganancia = filas.reduce((s, f) => s + f.ganancia, 0);
  const margenTotal = ingresos > 0 ? (ganancia / ingresos) * 100 : null;

  const topUnidades = filas.slice(0, 10).map((f) => ({ nombre: f.nombre, cantidad: f.cantidad }));
  const topGanancia = [...filas]
    .sort((a, b) => b.ganancia - a.ganancia)
    .slice(0, 10)
    .map((f) => ({ nombre: f.nombre, ganancia: f.ganancia, ventas: f.ingresos, margen: f.margen ?? 0 }));
  // Los que menos dejan: margen bajo (con un mínimo de ventas para que no sea ruido).
  const peorMargen = filas
    .filter((f) => f.ingresos > 0 && f.cantidad >= 3)
    .sort((a, b) => (a.margen ?? 0) - (b.margen ?? 0))
    .slice(0, 8);

  const linkNegocio = (id?: string) =>
    `/panel/productos${qs({ periodo, bar: id, desde: periodo === "personalizado" ? desde : undefined, hasta: periodo === "personalizado" ? hasta : undefined })}`;

  return (
    <>
      <PageHeader
        title="Qué se vende"
        description="Lo más vendido y lo que más ganancia deja, por negocio o entre todos · te dice qué te conviene ofrecer más barato como distribuidor"
      />

      <PeriodoChips base="/panel/productos" periodo={periodo} desde={desde} hasta={hasta} extra={{ bar: barSel }} rangoTexto={rangoTexto} />

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
        <Link href={linkNegocio()} className={`${chip(!barSel)} shrink-0`}>
          Todos los negocios
        </Link>
        {base.bares.map((b) => (
          <Link key={b.id} href={linkNegocio(b.id)} className={`${chip(barSel === b.id)} inline-flex shrink-0 items-center gap-2`}>
            <span className="h-2 w-2 rounded-full" style={{ background: colorNegocio(indice.get(b.id) ?? 0) }} />
            {b.nombre}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Kpi label="Productos distintos vendidos" value={filas.length} icon="box" />
        <Kpi label="Unidades vendidas" value={fmtCantidad(unidades)} icon="layers" />
        <Kpi label="Vendido" value={fmtMoney(ingresos)} icon="cash" destacado />
        <Kpi label="Ganancia" value={fmtMoney(ganancia)} icon="trend">
          <span className="text-[12px] text-ink-3">margen {pct(margenTotal)}</span>
        </Kpi>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Lo más vendido" description="Top 10 por unidades">
          {topUnidades.length === 0 ? <Empty icon="box">Todavía no hay ventas en este periodo.</Empty> : <TopProductosChart data={topUnidades} />}
        </Card>
        <Card title="Lo que más ganancia deja" description="Top 10 en pesos (pasa el cursor para ver el margen)">
          {topGanancia.length === 0 ? <Empty icon="trend">Todavía no hay ventas en este periodo.</Empty> : <GananciaProductosChart data={topGanancia} />}
        </Card>
      </div>

      {peorMargen.length > 0 ? (
        <Card title="Lo que menos deja" description="Productos con el margen más bajo (con 3 o más unidades vendidas): ahí conviene revisar precio o costo">
          <ul className="divide-y divide-line/70">
            {peorMargen.map((f) => (
              <li key={f.nombre} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <div className="truncate font-medium text-ink">{f.nombre}</div>
                  <div className="text-[12px] text-ink-3">
                    {fmtCantidad(f.cantidad)} u · vendido {fmtMoney(f.ingresos)}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={`num font-display text-[16px] font-bold ${f.ganancia < 0 ? "text-crit" : "text-ink"}`}>{pct(f.margen)}</div>
                  <div className="num text-[12px] text-ink-3">{fmtMoney(f.ganancia)}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card title="Todos los productos" description={`${filas.length} productos · ordenados por unidades vendidas`}>
        {filas.length === 0 ? (
          <Empty icon="box">Todavía no hay ventas registradas en este periodo.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11.5px] uppercase tracking-[0.08em] text-ink-3">
                  <th className="pb-2 pr-3 font-semibold">Producto</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Unidades</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Vendido</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Ganancia</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Margen</th>
                  <th className="pb-2 pr-3 font-semibold">Precio de venta</th>
                  <th className="pb-2 pr-3 font-semibold">Costo</th>
                  {!barSel ? <th className="pb-2 font-semibold">En qué negocios</th> : null}
                </tr>
              </thead>
              <tbody>
                {filas.slice(0, 80).map((f) => (
                  <tr key={f.nombre} className="border-b border-line/70 last:border-0">
                    <td className="py-2.5 pr-3 font-medium text-ink">{f.nombre}</td>
                    <td className="num py-2.5 pr-3 text-right text-ink-2">{fmtCantidad(f.cantidad)}</td>
                    <td className="num py-2.5 pr-3 text-right text-ink-2">{fmtMoney(f.ingresos)}</td>
                    <td className={`num py-2.5 pr-3 text-right font-semibold ${f.ganancia < 0 ? "text-crit" : "text-good"}`}>{fmtMoney(f.ganancia)}</td>
                    <td className={`num py-2.5 pr-3 text-right ${f.ganancia < 0 ? "font-semibold text-crit" : "text-ink-2"}`}>{pct(f.margen)}</td>
                    <td className="num py-2.5 pr-3 text-ink-2">{fmtRango(f.precioMin, f.precioMax)}</td>
                    <td className="num py-2.5 pr-3 text-ink-2">{fmtRango(f.costoMin, f.costoMax)}</td>
                    {!barSel ? (
                      <td className="py-2.5 text-ink-2">
                        <div className="flex flex-wrap gap-x-3 gap-y-1">
                          {[...f.porNegocio.entries()]
                            .sort((a, b) => b[1] - a[1])
                            .map(([id, u]) => (
                              <span key={id} className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px]">
                                <span className="h-2 w-2 rounded-full" style={{ background: colorNegocio(indice.get(id) ?? 0) }} />
                                {nombreBar.get(id) ?? "—"} <span className="text-ink-3">({fmtCantidad(u)})</span>
                              </span>
                            ))}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
            {filas.length > 80 ? <p className="mt-3 text-[12.5px] text-ink-3">Se muestran los 80 más vendidos de {filas.length}.</p> : null}
          </div>
        )}
      </Card>
    </>
  );
}
