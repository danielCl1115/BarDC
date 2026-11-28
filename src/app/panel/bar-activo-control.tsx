"use client";

import { useActionState, useEffect, useRef } from "react";
import { desactivarBarConfirmado, togglearBarActivo } from "./actions";
import { Modal, btn } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { useToast } from "@/components/toast";
import type { ActionState } from "@/lib/action";

/** Reactivar es instantáneo (dirección segura); desactivar pasa por confirmación. */
export function BarActivoControl({
  barId,
  nombre,
  activo,
}: {
  barId: string;
  nombre: string;
  activo: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction] = useActionState<ActionState, FormData>(
    desactivarBarConfirmado,
    null,
  );
  const { mostrarToast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      dialogRef.current?.close();
      mostrarToast(`${nombre} desactivado`);
    }
  }, [state, mostrarToast, nombre]);

  if (!activo) {
    return (
      <form action={togglearBarActivo}>
        <input type="hidden" name="id" value={barId} />
        <button
          type="submit"
          className={btn("secondary", "sm")}
        >
          Activar
        </button>
      </form>
    );
  }

  const cerrar = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className={`${btn("secondary", "sm")} hover:border-crit/30! hover:bg-crit/10! hover:text-crit!`}
      >
        Desactivar
      </button>

      <Modal dialogRef={dialogRef} title="Desactivar negocio" onClose={cerrar}>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={barId} />

          <p className="text-sm text-ink-2">
            ¿Seguro que quieres desactivar <strong className="text-ink">«{nombre}»</strong>? Su
            personal no va a poder volver a entrar hasta que lo actives de nuevo.
          </p>

          {state?.error ? <p className="rounded-lg bg-crit/10 px-3 py-2 text-sm text-crit">{state.error}</p> : null}

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={cerrar}
              className={btn("secondary")}
            >
              Cancelar
            </button>
            <SubmitButton pendingText="Desactivando..." variant="danger">
              Sí, desactivar
            </SubmitButton>
          </div>
        </form>
      </Modal>
    </>
  );
}
