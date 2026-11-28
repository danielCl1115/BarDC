"use client";

import { useActionState } from "react";
import { abrirCuenta } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import type { ActionState } from "@/lib/action";

/** Barra grande para abrir una cuenta: escribir el nombre (o mesa) y listo. */
export function NuevaCuenta() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    abrirCuenta,
    null,
  );

  return (
    <form action={formAction}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Icon
            name="user"
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3"
          />
          <input
            name="nombre_cliente"
            placeholder="Nombre del cliente o mesa (ej: Mesa 4)"
            required
            autoComplete="off"
            aria-label="Nombre del cliente"
            className="w-full rounded-xl border border-line bg-surface py-3.5 pl-11 pr-4 text-[15px] text-ink shadow-xs outline-none transition placeholder:text-ink-3/70 hover:border-baseline focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
          />
        </div>
        <SubmitButton pendingText="Abriendo..." icon="plus" className="px-6! py-3.5! text-[15px]!">
          Abrir cuenta
        </SubmitButton>
      </div>
      {state?.error ? <p className="mt-3 text-sm text-crit">{state.error}</p> : null}
    </form>
  );
}
