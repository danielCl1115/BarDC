import { Badge, Card, StatTile } from "@/components/ui";
import { fmtMoney } from "@/lib/format";
import { metodoLabel, metodoTone } from "@/lib/metodo-pago";
import type { ResumenPagos } from "@/lib/cierres";

const plural = (n: number) => `${n} cuenta${n === 1 ? "" : "s"}`;

/**
 * Desglose de cómo se pagó lo vendido: cuánto en efectivo, cuánto por
 * transferencia y cuánto en mixto (con la parte de cada forma), y la plata
 * real que debe haber de cada tipo.
 */
export function PagosResumen({ r, anidado = false }: { r: ResumenPagos; anidado?: boolean }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <div className="col-span-2 lg:col-span-1">
          <StatTile label="Total vendido" value={fmtMoney(r.total)} hint={plural(r.cuentas)} icon="receipt" />
        </div>
        <StatTile
          label="Efectivo recibido"
          value={fmtMoney(r.efectivoRecibido)}
          tone="good"
          icon="cash"
          hint={
            r.mixto.enEfectivo > 0
              ? `${fmtMoney(r.efectivo.total)} en efectivo + ${fmtMoney(r.mixto.enEfectivo)} de pagos mixtos`
              : "Lo que debe haber en caja"
          }
        />
        <StatTile
          label="Transferencias recibidas"
          value={fmtMoney(r.transferenciaRecibida)}
          tone="good"
          icon="bank"
          hint={
            r.mixto.enTransferencia > 0
              ? `${fmtMoney(r.transferencia.total)} en transferencia + ${fmtMoney(r.mixto.enTransferencia)} de pagos mixtos`
              : "Lo que debe haber en el banco"
          }
        />
      </div>

      {anidado ? (
        <div>
          <div className="mb-3 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">
            Por forma de pago · cada cuenta cuenta una sola vez
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-plane/70 p-4">
            <Badge tone={metodoTone("efectivo")}>{metodoLabel("efectivo")}</Badge>
            <div className="num mt-2 font-display text-2xl font-bold tracking-tight text-ink">{fmtMoney(r.efectivo.total)}</div>
            <div className="text-xs text-ink-3">{plural(r.efectivo.cuentas)}</div>
          </div>

          <div className="rounded-xl border border-line bg-plane/70 p-4">
            <Badge tone={metodoTone("transferencia")}>{metodoLabel("transferencia")}</Badge>
            <div className="num mt-2 font-display text-2xl font-bold tracking-tight text-ink">{fmtMoney(r.transferencia.total)}</div>
            <div className="text-xs text-ink-3">{plural(r.transferencia.cuentas)}</div>
          </div>

          <div className="rounded-xl border border-line bg-plane/70 p-4">
            <Badge tone={metodoTone("mixto")}>{metodoLabel("mixto")}</Badge>
            <div className="num mt-2 font-display text-2xl font-bold tracking-tight text-ink">{fmtMoney(r.mixto.total)}</div>
            <div className="text-xs text-ink-3">{plural(r.mixto.cuentas)}</div>
            {r.mixto.cuentas > 0 ? (
              <dl className="mt-3 space-y-1 border-t border-line pt-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-3">De eso, en efectivo</dt>
                  <dd className="font-medium text-ink">{fmtMoney(r.mixto.enEfectivo)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-3">De eso, en transferencia</dt>
                  <dd className="font-medium text-ink">{fmtMoney(r.mixto.enTransferencia)}</dd>
                </div>
              </dl>
            ) : null}
          </div>
        </div>
        </div>
      ) : (
        <Card
          title="Por forma de pago"
          description="Cada cuenta cuenta una sola vez, en la forma en que se cobró"
        >
          <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-plane/70 p-4">
            <Badge tone={metodoTone("efectivo")}>{metodoLabel("efectivo")}</Badge>
            <div className="num mt-2 font-display text-2xl font-bold tracking-tight text-ink">{fmtMoney(r.efectivo.total)}</div>
            <div className="text-xs text-ink-3">{plural(r.efectivo.cuentas)}</div>
          </div>

          <div className="rounded-xl border border-line bg-plane/70 p-4">
            <Badge tone={metodoTone("transferencia")}>{metodoLabel("transferencia")}</Badge>
            <div className="num mt-2 font-display text-2xl font-bold tracking-tight text-ink">{fmtMoney(r.transferencia.total)}</div>
            <div className="text-xs text-ink-3">{plural(r.transferencia.cuentas)}</div>
          </div>

          <div className="rounded-xl border border-line bg-plane/70 p-4">
            <Badge tone={metodoTone("mixto")}>{metodoLabel("mixto")}</Badge>
            <div className="num mt-2 font-display text-2xl font-bold tracking-tight text-ink">{fmtMoney(r.mixto.total)}</div>
            <div className="text-xs text-ink-3">{plural(r.mixto.cuentas)}</div>
            {r.mixto.cuentas > 0 ? (
              <dl className="mt-3 space-y-1 border-t border-line pt-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-3">De eso, en efectivo</dt>
                  <dd className="font-medium text-ink">{fmtMoney(r.mixto.enEfectivo)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-3">De eso, en transferencia</dt>
                  <dd className="font-medium text-ink">{fmtMoney(r.mixto.enTransferencia)}</dd>
                </div>
              </dl>
            ) : null}
          </div>
        </div>
        </Card>
      )}
    </>
  );
}
