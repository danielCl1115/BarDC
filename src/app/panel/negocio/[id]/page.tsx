import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/lib/super-admin";
import { isAdminClientConfigured } from "@/lib/supabase/admin";
import { Card, PageHeader, Badge, Empty } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { StockMeter } from "@/components/stock-meter";
import {
  GananciaProductosChart,
  GananciaTendenciaChart,
  HorasPicoChart,
  SemanaChart,
  TopProductosChart,
} from "@/components/charts";
import { fmtDiaYMD, fmtMesAnio, fmtMoney, fmtCantidad, fmtFecha } from "@/lib/format";
import { hoyYMD, ymdEnZona } from "@/lib/tz";
import { PERIODOS, calcularRango, type Periodo } from "@/lib/periodos";
import {
  LIMITE_GRATIS_MB,
  estimarMB,
  haceTexto,
  productosDormidos,
  serieVentas,
  topProductos,
  ventasPorDiaSemana,
  rotarHoras,
  ventasPorHora,
} from "@/lib/panel-calculos";
import { armarNegocios, cargarBasePanel, cargarExtraNegocio, ultimasVentas } from "@/lib/panel-datos";
import { MODULOS_OPCIONALES, TODOS_LOS_MODULOS } from "@/lib/modulos-catalogo";
import { BarActivoControl } from "../../bar-activo-control";
import { BarraReparto, Delta, Kpi, PeriodoChips } from "../../componentes";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ACCIONES: Record<string, { texto: string; icon: IconName }> = {
  abrir_cuenta: { texto: "Abrió una cuenta", icon: "receipt" },
  agregar_item: { texto: "Agregó un producto a una cuenta", icon: "plus" },
  quitar_item: { texto: "Quitó un producto de una cuenta", icon: "trash" },
  actualizar_cantidad: { texto: "Cambió una cantidad", icon: "pencil" },
  cerrar_cuenta: { texto: "Cobró una cuenta", icon: "check" },
  reabrir_cuenta: { texto: "Reabrió una cuenta", icon: "undo" },
  cerrar_dia: { texto: "Cerró el día", icon: "lock" },
  registrar_compra: { texto: "Registró una compra", icon: "truck" },
  ajustar_inventario: { texto: "Ajustó el inventario", icon: "layers" },
};

const pct = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`);

function textoRango(desde: string, hasta: string) {
  return desde === hasta ? fmtDiaYMD(desde) : `${fmtDiaYMD(desde)} – ${fmtDiaYMD(hasta)}`;
}

export default async function NegocioPanelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ periodo?: string; desde?: string; hasta?: string }>;
}) {
  await requireSuperAdmin();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  if (!isAdminClientConfigured) notFound();

  const sp = await searchParams;
  const periodo: Periodo = PERIODOS.some((p) => p.valor === sp.periodo) ? (sp.periodo as Periodo) : "30d";
  const hoy = hoyYMD();
  const { desde, hasta } = calcularRango(periodo, hoy, sp.desde, sp.hasta);

  const base = await cargarBasePanel({ desde, hasta, barId: id });
  if (base.bares.length === 0) notFound();
  const [n] = armarNegocios(base);
  const [extra, ultimas] = await Promise.all([cargarExtraNegocio(id), ultimasVentas([id])]);
  const ultimaVenta = ultimas.get(id) ?? null;

  // ---- Series y desgloses del periodo
  const { bucket, puntos } = serieVentas(n.cuentas, n.items, n.costoActual, desde, hasta);
  const tendencia = puntos.map((p) => {
    const etiqueta = bucket === "dia" ? fmtDiaYMD(p.clave) : fmtMesAnio(p.clave);
    return { etiqueta, rango: etiqueta, ventas: p.ventas, costo: p.costo, ganancia: p.ganancia, margen: p.margen };
  });
  const horas = rotarHoras(ventasPorHora(n.cuentas));
  const semana = ventasPorDiaSemana(n.cuentas);
  const top = topProductos(n.items, n.costoActual);
  const topUnidades = top.slice(0, 10).map((p) => ({ nombre: p.nombre, cantidad: p.cantidad }));
  const topGanancia = [...top]
    .sort((a, b) => b.ganancia - a.ganancia)
    .slice(0, 10)
    .map((p) => ({
      nombre: p.nombre,
      ganancia: p.ganancia,
      ventas: p.ingresos,
      margen: p.ingresos > 0 ? (p.ganancia / p.ingresos) * 100 : 0,
    }));
  const bajoCosto = top.filter((p) => p.ganancia < 0);
  const vendidos = new Set(n.items.map((i) => i.producto_id).filter((x): x is string => !!x));
  const dormidos = productosDormidos(n.productos, vendidos);
  const inmovilizado = dormidos.reduce((s, p) => s + p.inmovilizado, 0);
  const horaFuerte = [...horas].sort((a, b) => b.total - a.total)[0];
  const diaFuerte = [...semana].sort((a, b) => b.total - a.total)[0];

  // ---- Equipo: acciones y ventas por persona
  const hace7 = base.ahoraMs - 7 * 86_400_000;
  const filasEquipo = n.equipo.map((p) => {
    const hist = base.historial.filter((h) => h.actor === p.id);
    const ventas = n.cuentas.filter((c) => (c as { cerrada_por?: string | null }).cerrada_por === p.id);
    return {
      ...p,
      acciones7d: hist.filter((h) => new Date(h.created_at).getTime() >= hace7).length,
      ultima: hist.length ? hist[hist.length - 1].created_at : null,
      cobradas: ventas.length,
      vendido: ventas.reduce((s, c) => s + Number(c.total ?? 0), 0),
    };
  });

  // ---- Plataforma
  const mb = estimarMB(n.filas);
  const usoPct = Math.min(100, (mb / LIMITE_GRATIS_MB) * 100);

  const modulosActivos = n.bar.modulos ?? TODOS_LOS_MODULOS;
  const estado = !n.bar.activo ? (
    <Badge tone="crit">Desactivado</Badge>
  ) : ultimaVenta && ymdEnZona(ultimaVenta) === hoy ? (
    <Badge tone="good">Vendiendo hoy</Badge>
  ) : (
    <Badge tone="neutral">Sin ventas hoy</Badge>
  );

  const costoPeriodo = n.actual.costo;

  return (
    <>
      <Link href="/panel" className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-ink-2 hover:text-ink">
        <Icon name="arrowLeft" size={15} />
        Todos los negocios
      </Link>

      <PageHeader
        title={n.bar.nombre}
        description={`Cliente desde ${fmtDiaYMD(ymdEnZona(n.bar.created_at))} · última venta ${haceTexto(ultimaVenta, base.ahoraMs)}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {estado}
          <BarActivoControl barId={n.bar.id} nombre={n.bar.nombre} activo={n.bar.activo} />
        </div>
      </PageHeader>

      <div className="flex flex-wrap gap-1.5" aria-label="Módulos contratados">
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-semibold text-brand-700">Inicio</span>
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-semibold text-brand-700">Cuentas</span>
        {MODULOS_OPCIONALES.map((m) => {
          const on = modulosActivos.includes(m.id);
          return (
            <span
              key={m.id}
              className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                on ? "bg-brand-50 text-brand-700" : "bg-plane text-ink-3 line-through decoration-ink-3/40"
              }`}
            >
              {m.label}
            </span>
          );
        })}
      </div>

      <PeriodoChips
        base={`/panel/negocio/${id}`}
        periodo={periodo}
        desde={desde}
        hasta={hasta}
        rangoTexto={`${textoRango(desde, hasta)} · comparado con ${textoRango(base.ant.desde, base.ant.hasta)}`}
      />

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5 [&>:first-child]:col-span-2 lg:[&>:first-child]:col-span-1">
        <Kpi label="Ventas" value={fmtMoney(n.actual.ventas)} icon="cash" destacado>
          <Delta actual={n.actual.ventas} anterior={n.anterior.ventas} className="[&_span]:text-white/60" />
        </Kpi>
        <Kpi label="Ganancia" value={fmtMoney(n.actual.ganancia)} icon="trend">
          <Delta actual={n.actual.ganancia} anterior={n.anterior.ganancia} />
        </Kpi>
        <Kpi label="Margen" value={pct(n.actual.margen)} icon="chart">
          <span className="text-[12px] text-ink-3">antes: {pct(n.anterior.margen)}</span>
        </Kpi>
        <Kpi label="Cuentas cobradas" value={n.actual.cuentas} icon="receipt">
          <Delta actual={n.actual.cuentas} anterior={n.anterior.cuentas} />
        </Kpi>
        <Kpi label="Ticket promedio" value={fmtMoney(n.actual.ticket)} icon="tag">
          <Delta actual={n.actual.ticket} anterior={n.anterior.ticket} />
        </Kpi>
      </div>

      <Card
        title="Ventas, costo y ganancia"
        description={`${bucket === "dia" ? "Día por día" : "Mes por mes"} · de cada venta, cuánto fue costo y cuánto quedó (costo total del periodo: ${fmtMoney(costoPeriodo)})`}
      >
        {n.actual.cuentas === 0 ? <Empty icon="chart">Sin ventas en este periodo.</Empty> : <GananciaTendenciaChart data={tendencia} />}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="A qué horas vende"
          description={horaFuerte && horaFuerte.total > 0 ? `La hora más fuerte: ${horaFuerte.etiqueta}` : "Ventas por hora del día"}
        >
          {n.actual.cuentas === 0 ? <Empty icon="clock">Sin ventas en este periodo.</Empty> : <HorasPicoChart data={horas} />}
        </Card>
        <Card
          title="Qué días vende más"
          description={diaFuerte && diaFuerte.total > 0 ? `El día más fuerte: ${diaFuerte.dia}` : "Ventas por día de la semana"}
        >
          {n.actual.cuentas === 0 ? <Empty icon="calendar">Sin ventas en este periodo.</Empty> : <SemanaChart data={semana} />}
        </Card>
      </div>

      <Card title="Cómo le pagan" description="Lo recibido en el periodo (los pagos mixtos se reparten en su parte de efectivo y de transferencia)">
        <BarraReparto
          partes={[
            { nombre: "Efectivo", valor: n.efectivo, color: "#0891b2", texto: fmtMoney(n.efectivo) },
            { nombre: "Transferencia", valor: n.transferencia, color: "#7c3aed", texto: fmtMoney(n.transferencia) },
          ]}
        />
      </Card>

      {/* Lo que más vende */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Lo que más vende" description="Top 10 por unidades">
          {topUnidades.length === 0 ? <Empty icon="box">Sin ventas en este periodo.</Empty> : <TopProductosChart data={topUnidades} />}
        </Card>
        <Card title="Lo que más ganancia deja" description="Top 10 en pesos (pasa el cursor para ver el margen)">
          {topGanancia.length === 0 ? <Empty icon="trend">Sin ventas en este periodo.</Empty> : <GananciaProductosChart data={topGanancia} />}
        </Card>
      </div>

      <Card
        title="Todos los productos vendidos"
        description={bajoCosto.length > 0 ? `${bajoCosto.length} se vendieron por debajo de su costo` : "Con lo que costó y lo que dejó cada uno"}
      >
        {top.length === 0 ? (
          <Empty icon="box">Sin ventas en este periodo.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-[11.5px] uppercase tracking-[0.08em] text-ink-3">
                  <th className="pb-2 pr-3 font-semibold">Producto</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Unidades</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Vendido</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Ganancia</th>
                  <th className="pb-2 text-right font-semibold">Margen</th>
                </tr>
              </thead>
              <tbody>
                {top.slice(0, 40).map((p) => {
                  const margen = p.ingresos > 0 ? (p.ganancia / p.ingresos) * 100 : null;
                  return (
                    <tr key={p.nombre} className="border-t border-line/70">
                      <td className="py-2.5 pr-3 font-medium text-ink">{p.nombre}</td>
                      <td className="num py-2.5 pr-3 text-right text-ink-2">{fmtCantidad(p.cantidad)}</td>
                      <td className="num py-2.5 pr-3 text-right text-ink-2">{fmtMoney(p.ingresos)}</td>
                      <td className={`num py-2.5 pr-3 text-right font-semibold ${p.ganancia < 0 ? "text-crit" : "text-good"}`}>
                        {fmtMoney(p.ganancia)}
                      </td>
                      <td className={`num py-2.5 text-right ${p.ganancia < 0 ? "font-semibold text-crit" : "text-ink-2"}`}>{pct(margen)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {top.length > 40 ? <p className="mt-3 text-[12.5px] text-ink-3">Se muestran los 40 más vendidos de {top.length}.</p> : null}
          </div>
        )}
      </Card>

      {/* Inventario */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Kpi label="Productos activos" value={n.inv.activos} icon="box">
          <span className="text-[12px] text-ink-3">
            {n.inv.conCategoria} con sección · {n.inv.sinCategoria} sin sección
          </span>
        </Kpi>
        <Kpi label="Inventario al costo" value={fmtMoney(n.inv.valorCosto)} icon="layers">
          <span className="text-[12px] text-ink-3">lo que hay en bodega</span>
        </Kpi>
        <Kpi label="Inventario al precio" value={fmtMoney(n.inv.valorVenta)} icon="cash">
          <span className="text-[12px] text-ink-3">ganancia posible: {fmtMoney(n.inv.valorVenta - n.inv.valorCosto)}</span>
        </Kpi>
        <Kpi label="En alerta" value={n.inv.agotados.length + n.inv.stockBajo.length + n.inv.negativos.length} icon="alert">
          <span className="text-[12px] text-ink-3">
            {n.inv.agotados.length} agotados · {n.inv.stockBajo.length} bajos
            {n.inv.negativos.length ? ` · ${n.inv.negativos.length} negativos` : ""}
          </span>
        </Kpi>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Stock que se acaba" description="Agotados y por debajo del mínimo">
          {n.inv.agotados.length + n.inv.stockBajo.length + n.inv.negativos.length === 0 ? (
            <Empty icon="check">Todo tiene stock suficiente.</Empty>
          ) : (
            <ul className="divide-y divide-line/70">
              {[...n.inv.negativos, ...n.inv.agotados, ...n.inv.stockBajo].slice(0, 12).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0 truncate font-medium text-ink">{p.nombre}</span>
                  <StockMeter stock={Number(p.stock)} minimo={Number(p.stock_minimo)} className="shrink-0" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card
          title="Plata quieta en bodega"
          description={
            dormidos.length > 0
              ? `${dormidos.length} productos con stock que no se vendieron en el periodo (${fmtMoney(inmovilizado)} al costo)`
              : "Productos con stock que no se vendieron en el periodo"
          }
        >
          {dormidos.length === 0 ? (
            <Empty icon="check">Todo lo que tiene stock se movió en este periodo.</Empty>
          ) : (
            <ul className="divide-y divide-line/70">
              {dormidos.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0 truncate font-medium text-ink">{p.nombre}</span>
                  <span className="num shrink-0 text-[13px] text-ink-2">
                    {fmtCantidad(Number(p.stock))} u · <span className="font-semibold text-ink">{fmtMoney(p.inmovilizado)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Equipo */}
      <Card title="Equipo" description="Quién usa la app, qué hizo esta semana y cuánto cobró en el periodo">
        {filasEquipo.length === 0 ? (
          <Empty icon="users">Sin usuarios todavía.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="text-left text-[11.5px] uppercase tracking-[0.08em] text-ink-3">
                  <th className="pb-2 pr-3 font-semibold">Persona</th>
                  <th className="pb-2 pr-3 font-semibold">Rol</th>
                  <th className="pb-2 pr-3 font-semibold">Estado</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Acciones 7 d</th>
                  <th className="pb-2 pr-3 font-semibold">Última acción</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Cuentas cobradas</th>
                  <th className="pb-2 text-right font-semibold">Vendido</th>
                </tr>
              </thead>
              <tbody>
                {filasEquipo.map((p) => (
                  <tr key={p.id} className="border-t border-line/70">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-ink">{p.nombre}</div>
                      <div className="text-[12px] text-ink-3">{p.email ?? "—"}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={p.rol === "admin" ? "brand" : "neutral"}>{p.rol === "admin" ? "Administrador" : "Operador"}</Badge>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={p.activo ? "good" : "crit"}>{p.activo ? "Activo" : "Inactivo"}</Badge>
                    </td>
                    <td className="num py-2.5 pr-3 text-right text-ink-2">{p.acciones7d}</td>
                    <td className="py-2.5 pr-3 text-ink-2">{p.ultima ? haceTexto(p.ultima, base.ahoraMs) : "Sin actividad (14 d)"}</td>
                    <td className="num py-2.5 pr-3 text-right text-ink-2">{p.cobradas}</td>
                    <td className="num py-2.5 text-right font-semibold text-ink">{fmtMoney(p.vendido)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Actividad, cierres y compras */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Lo último que pasó" description="Las 15 acciones más recientes en este negocio">
          {extra.actividad.length === 0 ? (
            <Empty icon="clock">Sin actividad todavía.</Empty>
          ) : (
            <ul className="divide-y divide-line/70">
              {extra.actividad.map((a) => {
                const m = ACCIONES[a.accion] ?? { texto: a.accion, icon: "clock" as IconName };
                return (
                  <li key={a.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                      <Icon name={m.icon} size={14} />
                    </span>
                    <div className="min-w-0 flex-1 text-[13.5px]">
                      <span className="font-semibold text-ink">{a.actor_nombre ?? "—"}</span>{" "}
                      <span className="text-ink-2">{m.texto.charAt(0).toLowerCase() + m.texto.slice(1)}</span>
                      <div className="text-[12px] text-ink-3">{fmtFecha(a.created_at)}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card title="Cierres de día" description={extra.totalCierres > 0 ? `${extra.totalCierres} en total` : "Todavía no ha cerrado ningún día"}>
            {extra.cierres.length === 0 ? (
              <Empty icon="lock">Sin cierres.</Empty>
            ) : (
              <ul className="divide-y divide-line/70">
                {extra.cierres.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-[13.5px]">
                    <div>
                      <div className="font-semibold text-ink">Cierre {c.numero}</div>
                      <div className="text-[12px] text-ink-3">
                        {fmtFecha(c.hasta)} · {c.cerrado_por_nombre} · {c.n_cuentas} cuentas
                      </div>
                    </div>
                    <span className="num font-semibold text-ink">{fmtMoney(c.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card
            title="Compras a proveedores"
            description={`Últimos 30 días: ${extra.compras30.cantidad} compras · ${fmtMoney(extra.compras30.total)}`}
          >
            {extra.compras.length === 0 ? (
              <Empty icon="truck">Sin compras registradas.</Empty>
            ) : (
              <ul className="divide-y divide-line/70">
                {extra.compras.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-[13.5px]">
                    <div>
                      <div className="font-medium text-ink">{c.proveedor?.trim() || "Sin proveedor"}</div>
                      <div className="text-[12px] text-ink-3">{fmtFecha(c.created_at)}</div>
                    </div>
                    <span className="num font-semibold text-ink">{fmtMoney(c.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* Uso de la plataforma */}
      <Card title="Cuánto pesa en tu base de datos" description="Registros de este negocio (estimado; el plan gratis incluye 500 MB en total)">
        <div className="flex items-end justify-between gap-3">
          <div className="num font-display text-[24px] font-bold text-ink">≈ {mb.toLocaleString("es-CO", { maximumFractionDigits: 2 })} MB</div>
          <div className="text-[13px] text-ink-3">{usoPct.toLocaleString("es-CO", { maximumFractionDigits: 2 })} % del plan gratis</div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] sm:grid-cols-4">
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
              <dd className="num font-semibold text-ink">{(n.filas[k] ?? 0).toLocaleString("es-CO")}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </>
  );
}
