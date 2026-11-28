"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { crearUsuario } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { Field, Modal, btn, inputClass } from "@/components/ui";
import { Icon } from "@/components/icons";
import { PasswordInput } from "@/components/password-input";
import { useToast } from "@/components/toast";
import type { ActionState } from "@/lib/action";

function FormularioUsuario({ onCerrar, onListo }: { onCerrar: () => void; onListo: () => void }) {
  const [state, formAction] = useActionState<ActionState, FormData>(crearUsuario, null);
  // `onListo` cambia en cada render del padre: se guarda en un ref para que el efecto
  // dependa solo del resultado de la acción.
  const listoRef = useRef(onListo);
  useEffect(() => {
    listoRef.current = onListo;
  });
  useEffect(() => {
    if (state?.ok) listoRef.current();
  }, [state]);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre">
          <input name="nombre" required autoComplete="off" className={inputClass} placeholder="Ej. Carlos Pérez" />
        </Field>
        <Field label="Correo">
          <input name="email" type="email" required autoComplete="off" className={inputClass} placeholder="carlos@correo.com" />
        </Field>
        <Field label="Contraseña" hint="Mínimo 6 caracteres">
          <PasswordInput name="password" autoComplete="new-password" required />
        </Field>
        <Field label="Rol" hint="El operador solo abre y cobra cuentas">
          <select name="rol" defaultValue="operador" className={inputClass}>
            <option value="operador">Operador</option>
            <option value="admin">Administrador</option>
          </select>
        </Field>
      </div>

      {state?.error ? <p className="rounded-lg bg-crit/10 px-3 py-2 text-sm text-crit">{state.error}</p> : null}

      <div className="flex justify-end gap-2 border-t border-line pt-5">
        <button type="button" onClick={onCerrar} className={btn("secondary")}>
          Cancelar
        </button>
        <SubmitButton pendingText="Creando..." icon="plus">
          Crear usuario
        </SubmitButton>
      </div>
    </form>
  );
}

export function NuevoUsuario() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [llave, setLlave] = useState(0); // cada vez que se abre, el formulario arranca limpio
  const { mostrarToast } = useToast();

  const cerrar = () => dialogRef.current?.close();
  const listo = () => {
    dialogRef.current?.close();
    mostrarToast("Usuario creado exitosamente");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setLlave((n) => n + 1);
          dialogRef.current?.showModal();
        }}
        className={btn("primary")}
      >
        <Icon name="plus" size={16} />
        Nuevo usuario
      </button>

      <Modal dialogRef={dialogRef} title="Nuevo usuario" onClose={cerrar} size="lg">
        <FormularioUsuario key={llave} onCerrar={cerrar} onListo={listo} />
      </Modal>
    </>
  );
}
