"use client";

import { useState, type ReactNode } from "react";
import { fmtMoney } from "@/lib/format";
import { Icon } from "@/components/icons";
import { useCuenta } from "./cuenta-provider";
import { Ticket } from "./ticket";

/**
 * Distribución de la caja. En escritorio: productos a la izquierda y la cuenta
 * fija a la derecha. En celular: los productos ocupan la pantalla y abajo hay
 * una barra con el total que abre la cuenta como una hoja desde abajo (un solo
 * panel de cuenta en la página; solo cambia dónde se muestra).
 */
export function PosLayout({
  catalogo,
  cuentaId,
  nombreCliente,
}: {
  catalogo: ReactNode;
  cuentaId: string;
  nombreCliente: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const { items, total } = useCuenta();
  const unidades = items.reduce((s, i) => s + Number(i.cantidad), 0);

  return (
    <>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">{catalogo}</div>

        {/* Fondo oscuro detrás de la hoja (solo celular) */}
        {abierto ? (
          <button
            type="button"
            aria-label="Cerrar la cuenta"
            onClick={() => setAbierto(false)}
            className="fixed inset-0 z-40 animate-fade-in bg-night/55 backdrop-blur-[2px] lg:hidden"
          />
        ) : null}

        <aside
          className={`fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-3xl border border-line bg-surface shadow-pop transition-transform duration-300 ease-out lg:sticky lg:top-6 lg:z-auto lg:max-h-none lg:w-[25rem] lg:shrink-0 lg:translate-y-0 lg:overflow-visible lg:rounded-2xl lg:shadow-card ${
            abierto ? "translate-y-0" : "translate-y-full"
          }`}
        >
          <Ticket cuentaId={cuentaId} nombreCliente={nombreCliente} onCerrar={() => setAbierto(false)} />
        </aside>
      </div>

      {/* Barra con el total (solo celular, cuando ya hay productos) */}
      {unidades > 0 && !abierto ? (
        <div className="fixed inset-x-3 bottom-3 z-30 animate-slide-up lg:hidden">
          <button
            type="button"
            onClick={() => setAbierto(true)}
            className="flex w-full items-center gap-3 rounded-2xl bg-night px-4 py-3 text-left text-white shadow-pop ring-1 ring-white/10 transition-transform active:scale-[0.98]"
          >
            <span className="num flex h-9 min-w-9 items-center justify-center rounded-full bg-brand-500 px-2 text-sm font-bold">
              {unidades}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-white/60">Total de la cuenta</span>
              <span className="num block font-display text-lg font-bold leading-tight tracking-tight">
                {fmtMoney(total)}
              </span>
            </span>
            <span className="flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold">
              Ver cuenta <Icon name="chevronRight" size={16} />
            </span>
          </button>
        </div>
      ) : null}
    </>
  );
}
