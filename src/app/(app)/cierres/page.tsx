import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { requireModulo } from "@/lib/modulos";
import { Card, Empty, PageHeader } from "@/components/ui";
import { fmtFecha, fmtMoney } from "@/lib/format";
import { cargarCierres, cargarEnCurso } from "@/lib/cierres";
import { PagosResumen } from "./pagos-resumen";
import { CerrarDia } from "./cerrar-dia";

export default async function CierresPage() {
  await requireAdmin();
  await requireModulo("cierres");

  const [enCurso, cierres] = await Promise.all([cargarEnCurso(), cargarCierres({ limite: 60 })]);
  const primerCierre = cierres.length === 0;

  return (
    <>
      <PageHeader
        title="Cierre de día"
        description="Cierra el turno cuando quieras: se guarda el reporte con todo y lo descargas en Excel."
      />

      <Card
        title="Lo que llevas sin cerrar"
        description={
          enCurso.desde
            ? `Desde la primera venta: ${fmtFecha(enCurso.desde)}`
            : "Todavía no hay ventas nuevas desde el último cierre"
        }
        action={
          <CerrarDia
            cuentas={enCurso.cuentas}
            totalTexto={fmtMoney(enCurso.total)}
            abiertas={enCurso.abiertas}
            primerCierre={primerCierre}
            desdeTexto={enCurso.desde ? fmtFecha(enCurso.desde) : null}
          />
        }
      >
        {enCurso.cuentas === 0 ? (
          <Empty>No hay cuentas cobradas desde el último cierre.</Empty>
        ) : (
          <div className="space-y-4">
            <PagosResumen r={enCurso} anidado />
            {enCurso.abiertas > 0 ? (
              <p className="text-sm text-ink-2">
                Hay {enCurso.abiertas} cuenta{enCurso.abiertas === 1 ? "" : "s"} abierta
                {enCurso.abiertas === 1 ? "" : "s"} ahora mismo: no entran a este cierre hasta que
                las cobres.
              </p>
            ) : null}
          </div>
        )}
      </Card>

      <Card title="Cierres anteriores" description="Toca uno para ver el detalle y descargar el Excel">
        {cierres.length === 0 ? (
          <Empty>Aún no has cerrado ningún día.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-[11.5px] uppercase tracking-[0.08em] text-ink-3">
                  <th className="pb-2 pr-4 font-semibold">Cierre</th>
                  <th className="pb-2 pr-4 font-semibold">Cerrado</th>
                  <th className="pb-2 pr-4 text-right font-semibold">Cuentas</th>
                  <th className="pb-2 pr-4 text-right font-semibold">Efectivo</th>
                  <th className="pb-2 pr-4 text-right font-semibold">Transferencias</th>
                  <th className="pb-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {cierres.map((c) => (
                  <tr key={c.id} className="border-t border-line/70">
                    <td className="py-3 pr-4">
                      <Link href={`/cierres/${c.id}`} className="font-medium text-brand-700 hover:underline">
                        Cierre {c.numero}
                      </Link>
                      <div className="text-xs text-ink-3">desde {fmtFecha(c.desde)}</div>
                    </td>
                    <td className="py-3 pr-4">
                      {fmtFecha(c.hasta)}
                      <div className="text-xs text-ink-3">por {c.cerradoPor}</div>
                    </td>
                    <td className="py-3 pr-4 text-right">{c.cuentas}</td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(c.efectivoRecibido)}</td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(c.transferenciaRecibida)}</td>
                    <td className="py-3 text-right font-medium text-ink">{fmtMoney(c.total)}</td>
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
