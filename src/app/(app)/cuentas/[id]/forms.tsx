"use client";

import { useActionState, useState } from "react";
import { cerrarCuenta } from "../actions";
import { SubmitButton } from "@/components/submit-button";
import { Icon, type IconName } from "@/components/icons";
import { inputClass } from "@/components/ui";
import { fmtMoney } from "@/lib/format";
import { parsearPesos } from "@/lib/numero";
import type { ActionState } from "@/lib/action";
import type { MetodoPago } from "@/lib/types";

const METODOS: { valor: MetodoPago; etiqueta: string; icono: IconName }[] = [
  { valor: "efectivo", etiqueta: "Efectivo", icono: "cash" },
  { valor: "transferencia", etiqueta: "Transferencia", icono: "bank" },
  { valor: "mixto", etiqueta: "Mixto", icono: "card" },
];

export function CerrarCuenta({
  cuentaId,
  total,
}: {
  cuentaId: string;
  total: number;
}) {
  const [metodo, setMetodo] = useState<MetodoPago>("efectivo");
  const [efectivo, setEfectivo] = useState("");
  const [recibido, setRecibido] = useState("");
  const [state, formAction] = useActionState<ActionState, FormData>(
    cerrarCuenta,
    null,
  );

  const transferencia = Math.max(0, total - parsearPesos(efectivo));
  // Ayuda para dar el cambio: solo se muestra, no se guarda
  const paga = parsearPesos(recibido);
  const cambio = paga > 0 ? paga - total : null;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="cuenta_id" value={cuentaId} />

      <div>
        <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">Forma de pago</div>
        <div className="grid grid-cols-3 gap-2">
          {METODOS.map((m) => {
            const activo = metodo === m.valor;
            return (
              <label
                key={m.valor}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-[13px] font-semibold transition-all active:scale-[0.97] ${
                  activo
                    ? "border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-500/20"
                    : "border-line bg-surface text-ink-2 hover:border-baseline hover:bg-plane"
                }`}
              >
                <input
                  type="radio"
                  name="metodo"
                  value={m.valor}
                  checked={activo}
                  onChange={() => setMetodo(m.valor)}
                  className="sr-only"
                />
                <Icon name={m.icono} size={20} className={activo ? "text-brand-600" : "text-ink-3"} />
                {m.etiqueta}
              </label>
            );
          })}
        </div>
      </div>

      {metodo === "mixto" ? (
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">Paga en efectivo</span>
            <input
              name="efectivo"
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={efectivo}
              onChange={(e) => setEfectivo(e.target.value)}
              className={`${inputClass} num`}
            />
          </label>
          <div>
            <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">Por transferencia</span>
            <div className="num flex h-[42px] items-center rounded-[10px] border border-line bg-plane px-3.5 text-sm font-semibold text-ink">
              {fmtMoney(transferencia)}
            </div>
          </div>
          <input type="hidden" name="transferencia" value={transferencia} />
        </div>
      ) : (
        <>
          <input type="hidden" name="efectivo" value={0} />
          <input type="hidden" name="transferencia" value={0} />
        </>
      )}

      {metodo === "efectivo" ? (
        <div className="flex items-center gap-3 rounded-xl bg-plane px-3.5 py-2.5">
          <label className="flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap text-[13px] font-medium text-ink-2">
            Paga con
            <input
              type="text"
              inputMode="numeric"
              placeholder="opcional"
              value={recibido}
              onChange={(e) => setRecibido(e.target.value)}
              aria-label="Con cuánto paga el cliente (opcional)"
              className="num w-full min-w-0 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
          </label>
          {cambio !== null ? (
            <div className="text-right">
              <div className="text-[11px] text-ink-3">{cambio >= 0 ? "Cambio" : "Falta"}</div>
              <div className={`num text-sm font-bold ${cambio >= 0 ? "text-good" : "text-crit"}`}>
                {fmtMoney(Math.abs(cambio))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <SubmitButton
        pendingText="Cobrando..."
        variant="primary"
        icon="check"
        className="w-full py-3.5! text-base!"
      >
        Cobrar {fmtMoney(total)}
      </SubmitButton>

      {state?.error ? (
        <p className="rounded-lg bg-crit/10 px-3 py-2 text-sm text-crit">{state.error}</p>
      ) : null}
    </form>
  );
}
