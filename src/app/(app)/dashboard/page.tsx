import Link from "next/link";
import { requirePerfil } from "@/lib/auth";
import { getBarActual } from "@/lib/modulos";
import { cargarEnCurso, ultimoNumeroCierre } from "@/lib/cierres";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Empty, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { StockMeter } from "@/components/stock-meter";
import { CuentaCard } from "@/components/cuenta-card";
import { VentasTrendChart } from "@/components/charts";
import { fmtMoney } from "@/lib/format";
import { hoyYMD, saludoYFecha } from "@/lib/tz";
import type { Cuenta, InventarioFila, ReporteDia } from "@/lib/types";

export default async function DashboardPage() {
  const perfil = await requirePerfil();
  const supabase = await createClient();
  const { saludo, fecha } = saludoYFecha();
  const primerNombre = perfil.nombre.trim().split(/\s+/)[0] || perfil.nombre;

  const { data: abiertasData } = await supabase
    .from("cuentas")
    .select("*")
    .eq("estado", "abierta")
    .order("abierta_en", { ascending: true });
  const abiertas = (abiertasData ?? []) as Cuenta[];

  if (perfil.rol === "operador") {
    return (
      <>
        <PageHeader title={`${saludo}, ${primerNombre}`} description={`${fecha} · Cuentas abiertas`}>
          <Button href="/cuentas" icon="plus">
            Nueva cuenta
          </Button>
        </PageHeader>

        {abiertas.length === 0 ? (
          <Empty icon="receipt">No hay cuentas abiertas. Toca «Nueva cuenta» para empezar a vender.</Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {abiertas.map((c) => (
              <CuentaCard key={c.id} c={c} />
            ))}
          </div>
        )}
      </>
    );
  }

  // ---- Vista de administrador ----
  const { modulos } = await getBarActual();
  const conCierres = modulos.includes("cierres");

  const [{ data: reporteData }, { data: inventarioData }, ultimoCierre] = await Promise.all([
    supabase.from("v_reporte_diario").select("*").limit(14),
    supabase.from("v_inventario").select("*").eq("activo", true),
    conCierres ? ultimoNumeroCierre() : Promise.resolve(0),
  ]);
  const reporte = (reporteData ?? []) as ReporteDia[];
  const inventario = (inventarioData ?? []) as InventarioFila[];

  const hoy = hoyYMD();
  const ventasHoy = reporte.find((r) => r.dia === hoy);
  // Con cierres, "lo de hoy" es lo cobrado desde el último cierre (un turno de
  // noche no se parte en dos a medianoche). Sin ningún cierre aún, se sigue
  // mostrando el día calendario para no sumar todo el historial.
  const enCurso = conCierres && ultimoCierre > 0 ? await cargarEnCurso() : null;

  const heroTitulo = enCurso ? "Ventas desde el último cierre" : "Ventas de hoy";
  const heroTotal = enCurso ? enCurso.total : Number(ventasHoy?.total ?? 0);
  const heroCuentas = enCurso ? enCurso.cuentas : Number(ventasHoy?.cuentas ?? 0);
  const heroEfectivo = enCurso ? enCurso.efectivoRecibido : Number(ventasHoy?.efectivo ?? 0);
  const heroTransf = enCurso ? enCurso.transferenciaRecibida : Number(ventasHoy?.transferencia ?? 0);
  const ticketPromedio = heroCuentas > 0 ? heroTotal / heroCuentas : 0;
  const partes = heroEfectivo + heroTransf;
  const pctEfectivo = partes > 0 ? Math.round((heroEfectivo / partes) * 100) : 0;

  const enAlerta = inventario
    .filter((f) => f.alerta)
    .sort((a, b) => a.stock - a.stock_minimo - (b.stock - b.stock_minimo));

  // El gráfico de tendencia se lee de izquierda (más viejo) a derecha (hoy)
  const tendencia = [...reporte].reverse();

  return (
    <>
      <PageHeader title={`${saludo}, ${primerNombre}`} description={`${fecha} · Así va tu negocio`}>
        <Button href="/reportes" variant="secondary" icon="chart">
          Ver reportes
        </Button>
        <Button href="/cuentas" icon="plus">
          Nueva cuenta
        </Button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Tarjeta principal: ventas del momento */}
        <section className="relative overflow-hidden rounded-2xl bg-night p-6 text-white shadow-pop sm:p-7 lg:col-span-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(34rem_18rem_at_85%_-20%,rgb(34_211_238/0.30),transparent),radial-gradient(26rem_16rem_at_-10%_120%,rgb(124_58_237/0.28),transparent)]"
          />
          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-brand-300">
                {heroTitulo}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/80 ring-1 ring-inset ring-white/10">
                {heroCuentas} cuenta{heroCuentas === 1 ? "" : "s"} cobrada{heroCuentas === 1 ? "" : "s"}
              </span>
            </div>

            <div className="num mt-4 font-display text-[44px] font-extrabold leading-none tracking-tight sm:text-[56px]">
              {fmtMoney(heroTotal)}
            </div>

            {heroTotal > 0 ? (
              <>
                <div className="mt-6 flex h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="bg-brand-400" style={{ width: `${pctEfectivo}%` }} />
                  <div className="bg-violet-400" style={{ width: `${100 - pctEfectivo}%` }} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-white/60">
                      <span className="h-2 w-2 rounded-full bg-brand-400" /> Efectivo
                    </div>
                    <div className="num mt-1 text-lg font-bold">{fmtMoney(heroEfectivo)}</div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-xs text-white/60">
                      <span className="h-2 w-2 rounded-full bg-violet-400" /> Transferencia
                    </div>
                    <div className="num mt-1 text-lg font-bold">{fmtMoney(heroTransf)}</div>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <div className="text-xs text-white/60">Ticket promedio</div>
                    <div className="num mt-1 text-lg font-bold">{fmtMoney(ticketPromedio)}</div>
                  </div>
                </div>
              </>
            ) : (
              <p className="mt-5 max-w-md text-sm leading-relaxed text-white/65">
                Todavía no hay ventas cobradas. Abre una cuenta, agrega productos y cóbrala: aquí verás cómo va el
                día en tiempo real.
              </p>
            )}
          </div>
        </section>

        {/* Dos indicadores rápidos */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Link
            href="/cuentas"
            className="group rounded-2xl border border-line/80 bg-surface p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-brand-200"
          >
            <div className="flex items-start justify-between">
              <span className="text-[13px] font-medium text-ink-2">Cuentas abiertas</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                <Icon name="receipt" size={17} />
              </span>
            </div>
            <div className="num mt-3 font-display text-[34px] font-bold leading-none tracking-tight">{abiertas.length}</div>
            <div className="mt-2.5 flex items-center gap-1 text-xs font-medium text-brand-600">
              Ver cuentas <Icon name="arrowRight" size={13} className="transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>

          <Link
            href="/inventario"
            className="group rounded-2xl border border-line/80 bg-surface p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-amber-200"
          >
            <div className="flex items-start justify-between">
              <span className="text-[13px] font-medium text-ink-2">Productos con stock bajo</span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 ring-inset ${
                  enAlerta.length > 0 ? "bg-warn/10 text-warn ring-warn/20" : "bg-good/10 text-good ring-good/15"
                }`}
              >
                <Icon name={enAlerta.length > 0 ? "alert" : "check"} size={17} />
              </span>
            </div>
            <div className="num mt-3 font-display text-[34px] font-bold leading-none tracking-tight">{enAlerta.length}</div>
            <div className="mt-2.5 text-xs text-ink-3">
              {enAlerta.length > 0 ? "Conviene reponerlos pronto" : "Todo el inventario está en orden"}
            </div>
          </Link>
        </div>
      </div>

      <Card title="Ventas" description="Últimos 14 días (cuentas cerradas)">
        {tendencia.length === 0 ? (
          <Empty icon="chart">Aún no hay ventas registradas.</Empty>
        ) : (
          <VentasTrendChart data={tendencia} />
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="Cuentas abiertas ahora"
          description="Toca una para seguir vendiendo o cobrar"
          action={
            abiertas.length > 0 ? (
              <Link href="/cuentas" className="text-[13px] font-semibold text-brand-600 hover:text-brand-700">
                Ver todas
              </Link>
            ) : null
          }
        >
          {abiertas.length === 0 ? (
            <Empty icon="receipt">No hay cuentas abiertas.</Empty>
          ) : (
            <div className="space-y-2.5">
              {abiertas.slice(0, 6).map((c) => (
                <CuentaCard key={c.id} c={c} />
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Stock en alerta"
          description="Los productos más cerca (o por debajo) de su mínimo"
          action={
            enAlerta.length > 0 ? (
              <Link href="/inventario" className="text-[13px] font-semibold text-brand-600 hover:text-brand-700">
                Ver inventario
              </Link>
            ) : null
          }
        >
          {enAlerta.length === 0 ? (
            <Empty icon="check">Nada en alerta: todos los productos tienen stock suficiente.</Empty>
          ) : (
            <ul className="divide-y divide-line/70">
              {enAlerta.slice(0, 7).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0 truncate font-medium text-ink">{p.nombre}</span>
                  <StockMeter stock={p.stock} minimo={p.stock_minimo} className="shrink-0" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
