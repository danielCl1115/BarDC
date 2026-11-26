"use client";

import { useActionState, useRef } from "react";
import { cerrarDia } from "./actions";
import { Modal, buttonVariants } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import type { ActionState } from "@/lib/action";

/** Botón "Cerrar día" con confirmación: dice qué va a entrar al cierre antes de hacerlo. */
export function CerrarDia({
  cuentas,
  totalTexto,
  abiertas,
  primerCierre,
  desdeTexto,
}: {
  cuentas: number;
  totalTexto: string;
  abiertas: number;
  primerCierre: boolean;
  desdeTexto: string | null;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction] = useActionState<ActionState, FormData>(cerrarDia, null);
  const cerrar = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        disabled={cuentas === 0}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${buttonVariants.primary}`}
      >
        <Icon name="lock" size={16} />
        Cerrar día
      </button>

      <Modal dialogRef={dialogRef} title="Cerrar día" onClose={cerrar}>
        <form action={formAction} className="space-y-4">
          <p className="text-sm text-ink-2">
            Vas a cerrar{" "}
            <strong className="text-ink">
              {cuentas} cuenta{cuentas === 1 ? "" : "s"}
            </strong>{" "}
            por <strong className="text-ink">{totalTexto}</strong>. Se guarda el reporte y
            podrás descargarlo en Excel.
          </p>

          {primerCierre && desdeTexto ? (
            <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">
              Es el primer cierre: incluye todo lo cobrado desde {desdeTexto}.
            </p>
          ) : null}

          {abiertas > 0 ? (
            <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">
              Hay {abiertas} cuenta{abiertas === 1 ? "" : "s"} abierta{abiertas === 1 ? "" : "s"}.
              No entran a este cierre: se cuentan en el siguiente cuando las cobres.
            </p>
          ) : null}

          <p className="text-xs text-ink-3">
            Después de cerrar no se podrán reabrir las cuentas incluidas, para que el reporte no
            cambie.
          </p>

          {state?.error ? <p className="text-sm text-crit">{state.error}</p> : null}

          <div className="flex justify-end gap-2 border-t border-ink/8 pt-4">
            <button
              type="button"
              onClick={cerrar}
              className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors ${buttonVariants.secondary}`}
            >
              Cancelar
            </button>
            <SubmitButton pendingText="Cerrando..." icon="lock">
              Sí, cerrar día
            </SubmitButton>
          </div>
        </form>
      </Modal>
    </>
  );
}
