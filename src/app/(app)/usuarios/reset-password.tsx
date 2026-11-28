"use client";

import { useActionState, useEffect, useRef } from "react";
import { resetearPassword } from "./actions";
import { Field, Modal, btn } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import type { ActionState } from "@/lib/action";

export function ResetearPassword({ id, nombre }: { id: string; nombre: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState<ActionState, FormData>(
    resetearPassword,
    null,
  );
  const { mostrarToast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      dialogRef.current?.close();
      formRef.current?.reset();
      mostrarToast("Contraseña actualizada");
    }
  }, [state, mostrarToast]);

  const cerrar = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        title="Cambiar contraseña"
        aria-label={`Cambiar la contraseña de ${nombre}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold text-ink-2 transition-colors hover:bg-plane hover:text-ink"
      >
        <Icon name="key" size={15} />
        Contraseña
      </button>

      <Modal dialogRef={dialogRef} title={`Contraseña de ${nombre}`} onClose={cerrar}>
        <form ref={formRef} action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={id} />

          <Field label="Nueva contraseña" hint="mínimo 6 caracteres">
            <PasswordInput name="password" autoComplete="new-password" required />
          </Field>

          {state?.error ? <p className="text-sm text-crit">{state.error}</p> : null}

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={cerrar}
              className={btn("secondary")}
            >
              Cancelar
            </button>
            <SubmitButton pendingText="Guardando...">Guardar</SubmitButton>
          </div>
        </form>
      </Modal>
    </>
  );
}
