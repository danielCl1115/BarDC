"use client";

import { Icon } from "@/components/icons";
import { fmtMoney } from "@/lib/format";
import { quitarItem } from "../actions";
import { CerrarCuenta } from "./forms";
import { PREFIJO_TEMP, useCuenta } from "./cuenta-provider";
import { QtyInput } from "./qty-input";

/**
 * Panel de cuenta: lo que lleva, el total, y el cobro. Fijo en pantalla en
 * escritorio y hoja que sube desde abajo en el celular. Lo que muestra sale de
 * `useCuenta()`, que refleja cada toque al instante (ver cuenta-provider.tsx).
 */
export function Ticket({
  cuentaId,
  nombreCliente,
  onCerrar,
}: {
  cuentaId: string;
  nombreCliente: string;
  /** Solo en celular: cierra la hoja. */
  onCerrar?: () => void;
}) {
  const { items, total, quitar } = useCuenta();
  const unidades = items.reduce((s, i) => s + Number(i.cantidad), 0);

  return (
    <div className="flex flex-col">
      <div className="relative overflow-hidden bg-night px-5 pb-5 pt-5 text-white lg:rounded-t-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(22rem_12rem_at_90%_-30%,rgb(34_211_238/0.32),transparent),radial-gradient(18rem_12rem_at_-10%_130%,rgb(124_58_237/0.3),transparent)]"
        />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-300">Cuenta de</div>
              <div className="mt-0.5 truncate font-display text-lg font-bold tracking-tight">{nombreCliente}</div>
            </div>
            {onCerrar ? (
              <button
                type="button"
                onClick={onCerrar}
                aria-label="Cerrar la cuenta y volver a los productos"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white/80 transition-colors active:bg-white/20 lg:hidden"
              >
                <Icon name="close" size={18} />
              </button>
            ) : null}
          </div>
          <div className="mt-4 flex items-end justify-between gap-3">
            <div className="num font-display text-[40px] font-extrabold leading-none tracking-tight">{fmtMoney(total)}</div>
            <span className="mb-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-white/80 ring-1 ring-inset ring-white/10">
              {unidades} producto{unidades === 1 ? "" : "s"}
            </span>
          </div>
        </div>
      </div>

      <div className="max-h-[20rem] min-h-[7rem] overflow-y-auto p-3 lg:max-h-[calc(100dvh-28rem)]">
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-plane text-ink-3 ring-1 ring-inset ring-line">
              <Icon name="plus" size={20} />
            </span>
            <p className="text-sm text-ink-3">Toca un producto para agregarlo a la cuenta.</p>
          </div>
        ) : (
          <ul className="space-y-1">
            {items.map((it) => {
              const guardando = it.id.startsWith(PREFIJO_TEMP);
              return (
                <li key={it.id} className="rounded-xl p-2.5 transition-colors hover:bg-plane">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-semibold text-ink">{it.nombre_producto}</div>
                      <div className="num mt-0.5 text-xs text-ink-3">{fmtMoney(it.precio_unitario)} c/u</div>
                    </div>
                    <div className="num shrink-0 font-display text-[15px] font-bold tracking-tight text-ink">
                      {fmtMoney(it.subtotal)}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <QtyInput
                      cuentaId={cuentaId}
                      itemId={it.id}
                      cantidad={it.cantidad}
                      deshabilitado={guardando}
                    />
                    <form
                      action={async (formData: FormData) => {
                        quitar(it.id);
                        await quitarItem(formData);
                      }}
                    >
                      <input type="hidden" name="item_id" value={it.id} />
                      <input type="hidden" name="cuenta_id" value={cuentaId} />
                      <button
                        type="submit"
                        title="Quitar de la cuenta"
                        aria-label={`Quitar ${it.nombre_producto}`}
                        disabled={guardando}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-crit/10 hover:text-crit disabled:pointer-events-none disabled:opacity-40"
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-line p-4 sm:p-5">
        {total > 0 ? (
          <CerrarCuenta cuentaId={cuentaId} total={total} />
        ) : (
          <p className="text-center text-sm text-ink-3">Agrega al menos un producto para poder cobrar.</p>
        )}
      </div>
    </div>
  );
}
