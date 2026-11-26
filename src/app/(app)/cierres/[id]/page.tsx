import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getBarActual, requireModulo } from "@/lib/modulos";
import { Badge, Button, Card, Empty, PageHeader, StatTile, buttonVariants } from "@/components/ui";
import { Icon } from "@/components/icons";
import { fmtCantidad, fmtFecha, fmtMoney } from "@/lib/format";
import { metodoLabel, metodoTone } from "@/lib/metodo-pago";
import { margenPct } from "@/lib/ganancias";
import {
  MAX_CUENTAS_CIERRE,
  UUID_RE,
  cargarCierre,
  cargarVentasCierre,
  pagoDeVenta,
  productosVendidos,
} from "@/lib/cierres";
import { PagosResumen } from "../pagos-resumen";

export default async function CierreDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nuevo?: string }>;
}) {
  await requireAdmin();
  await requireModulo("cierres");
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID_RE.test(id)) notFound();

  const [cierre, { ventas, truncado }, { modulos }] = await Promise.all([
    cargarCierre(id),
    cargarVentasCierre(id),
    getBarActual(),
  ]);
  if (!cierre) notFound();

  const conGanancias = modulos.includes("ganancias");
  const productos = productosVendidos(ventas);
  const ganancia = cierre.total - cierre.costo;

  return (
    <>
      <PageHeader
        title={`Cierre ${cierre.numero}`}
        description={`${fmtFecha(cierre.desde)} → ${fmtFecha(cierre.hasta)} · cerrado por ${cierre.cerradoPor}`}
      >
        <Button href="/cierres" variant="secondary" icon="arrowLeft">
          Cierres
        </Button>
        <a
          href={`/cierres/${cierre.id}/exportar`}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${buttonVariants.primary}`}
        >
          <Icon name="download" size={16} />
          Descargar Excel
        </a>
      </PageHeader>

      {sp.nuevo ? (
        <p className="rounded-lg bg-good/10 px-4 py-3 text-sm font-medium text-good">
          Listo, el día quedó cerrado. Aquí está el reporte; también lo puedes descargar en Excel.
        </p>
      ) : null}

      <PagosResumen r={cierre} />

      {conGanancias ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile label="Costo de lo vendido" value={fmtMoney(cierre.costo)} icon="box" />
          <StatTile
            label="Ganancia"
            value={fmtMoney(ganancia)}
            tone={ganancia < 0 ? "warn" : "good"}
            icon="trend"
          />
          <StatTile
            label="Margen"
            value={`${margenPct(cierre.total, ganancia).toFixed(1)}%`}
            tone={ganancia < 0 ? "warn" : "good"}
            icon="chart"
          />
        </div>
      ) : null}

      {cierre.pendientes.length > 0 ? (
        <Card
          title="Cuentas abiertas al cerrar"
          description="No entraron a este cierre: se cuentan en el siguiente cuando se cobren"
        >
          <ul className="divide-y divide-ink/6 text-sm">
            {cierre.pendientes.map((p, i) => (
              <li key={i} className="flex items-center justify-between py-2">
                <span className="text-ink">{p.nombre}</span>
                <span className="font-medium text-ink-2">{fmtMoney(p.total)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card title="Cuentas cobradas" description={`${cierre.cuentas} en este cierre`}>
        {truncado ? (
          <p className="mb-3 text-xs text-warn">
            Se muestran las primeras {MAX_CUENTAS_CIERRE} cuentas. Los totales de arriba son de todo el cierre.
          </p>
        ) : null}
        {ventas.length === 0 ? (
          <Empty>Este cierre no tiene cuentas.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-ink-3">
                  <th className="pb-2 pr-4 font-medium">Hora</th>
                  <th className="pb-2 pr-4 font-medium">Cliente</th>
                  <th className="pb-2 pr-4 font-medium">Forma de pago</th>
                  <th className="pb-2 pr-4 text-right font-medium">Efectivo</th>
                  <th className="pb-2 pr-4 text-right font-medium">Transferencia</th>
                  <th className="pb-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {ventas.map((v) => {
                  const pago = pagoDeVenta(v);
                  return (
                    <tr key={v.id} className="border-t border-ink/6">
                      <td className="py-2.5 pr-4 text-ink-2">{fmtFecha(v.cerradaEn)}</td>
                      <td className="py-2.5 pr-4 text-ink">{v.cliente}</td>
                      <td className="py-2.5 pr-4">
                        <Badge tone={metodoTone(v.metodo)}>{metodoLabel(v.metodo)}</Badge>
                      </td>
                      <td className="py-2.5 pr-4 text-right">{fmtMoney(pago.efectivo)}</td>
                      <td className="py-2.5 pr-4 text-right">{fmtMoney(pago.transferencia)}</td>
                      <td className="py-2.5 text-right font-medium text-ink">{fmtMoney(v.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Productos vendidos" description="Cuánto se vendió de cada uno en este cierre">
        {productos.length === 0 ? (
          <Empty>No hay productos vendidos en este cierre.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="text-left text-ink-3">
                  <th className="pb-2 pr-4 font-medium">Producto</th>
                  <th className="pb-2 pr-4 text-right font-medium">Cantidad</th>
                  <th className="pb-2 pr-4 text-right font-medium">Ventas</th>
                  {conGanancias ? (
                    <>
                      <th className="pb-2 pr-4 text-right font-medium">Costo</th>
                      <th className="pb-2 text-right font-medium">Ganancia</th>
                    </>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {productos.map((p) => (
                  <tr key={p.producto} className="border-t border-ink/6">
                    <td className="py-2.5 pr-4 text-ink">{p.producto}</td>
                    <td className="py-2.5 pr-4 text-right">{fmtCantidad(p.cantidad)}</td>
                    <td className="py-2.5 pr-4 text-right">{fmtMoney(p.ventas)}</td>
                    {conGanancias ? (
                      <>
                        <td className="py-2.5 pr-4 text-right">{fmtMoney(p.costo)}</td>
                        <td className="py-2.5 text-right font-medium text-ink">{fmtMoney(p.ventas - p.costo)}</td>
                      </>
                    ) : null}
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
