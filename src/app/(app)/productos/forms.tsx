"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { crearProducto, actualizarProducto, eliminarProducto, asignarCategoria } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { Field, inputClass, Modal, buttonVariants } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import type { ActionState } from "@/lib/action";
import type { Producto } from "@/lib/types";

export function NuevoProducto() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    crearProducto,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const { mostrarToast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      mostrarToast("Producto creado exitosamente");
    }
  }, [state, mostrarToast]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-8 lg:items-end"
    >
      <div className="lg:col-span-2">
        <Field label="Nombre">
          <input name="nombre" required className={inputClass} />
        </Field>
      </div>
      <div className="lg:col-span-2">
        <Field label="Categoría" hint="Opcional: sirve para encontrarlo rápido al abrir una cuenta">
          <input
            name="categoria"
            list="categorias-lista"
            placeholder="Ej. Cervezas"
            maxLength={40}
            autoComplete="off"
            className={inputClass}
          />
        </Field>
      </div>
      <Field label="Costo">
        <input name="costo" type="text" inputMode="numeric" defaultValue="0" className={inputClass} />
      </Field>
      <Field label="Precio">
        <input name="precio" type="text" inputMode="numeric" defaultValue="0" className={inputClass} />
      </Field>
      <Field label="Stock inicial">
        <input name="stock" type="number" min="0" step="any" defaultValue="0" className={inputClass} />
      </Field>
      <Field label="Stock mínimo">
        <input name="stock_minimo" type="number" min="0" step="any" defaultValue="0" className={inputClass} />
      </Field>

      {state?.error ? (
        <p className="text-sm text-crit sm:col-span-2 lg:col-span-8">
          {state.error}
        </p>
      ) : null}

      <div className="sm:col-span-2 lg:col-span-8">
        <SubmitButton pendingText="Creando..." icon="plus">
          Crear producto
        </SubmitButton>
      </div>
    </form>
  );
}

export function EditarProducto({ producto }: { producto: Producto }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction] = useActionState<ActionState, FormData>(
    actualizarProducto,
    null,
  );
  const { mostrarToast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      dialogRef.current?.close();
      mostrarToast("Guardado exitosamente");
    }
  }, [state, mostrarToast]);

  const cerrar = () => dialogRef.current?.close();

  return (
    <>
      <button
        onClick={() => dialogRef.current?.showModal()}
        title="Editar producto"
        className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3 hover:bg-plane hover:text-ink"
      >
        <Icon name="pencil" size={15} />
      </button>

      <Modal dialogRef={dialogRef} title={`Editar «${producto.nombre}»`} onClose={cerrar}>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={producto.id} />

          <Field label="Nombre">
            <input name="nombre" defaultValue={producto.nombre} className={inputClass} />
          </Field>

          <Field label="Categoría" hint="Déjala vacía si no quieres categoría para este producto">
            <input
              name="categoria"
              list="categorias-lista"
              defaultValue={producto.categoria ?? ""}
              placeholder="Ej. Cervezas"
              maxLength={40}
              autoComplete="off"
              className={inputClass}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Costo">
              <input
                name="costo"
                type="text"
                inputMode="numeric"
                defaultValue={producto.costo}
                className={inputClass}
              />
            </Field>
            <Field label="Precio">
              <input
                name="precio"
                type="text"
                inputMode="numeric"
                defaultValue={producto.precio}
                className={inputClass}
              />
            </Field>
          </div>

          <Field label="Stock mínimo" hint="Debajo de esto se marca como alerta">
            <input
              name="stock_minimo"
              type="number"
              step="any"
              defaultValue={producto.stock_minimo}
              className={inputClass}
            />
          </Field>

          {state?.error ? <p className="text-sm text-crit">{state.error}</p> : null}

          <div className="flex justify-end gap-2 border-t border-ink/8 pt-4">
            <button
              type="button"
              onClick={cerrar}
              className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors ${buttonVariants.secondary}`}
            >
              Cancelar
            </button>
            <SubmitButton pendingText="Guardando...">Guardar cambios</SubmitButton>
          </div>
        </form>
      </Modal>
    </>
  );
}

/** Botón rojo del modal de eliminar: arranca deshabilitado ~1s para que
 *  nadie lo confirme sin alcanzar a leer la pregunta. */
function BotonConfirmarEliminar({ listo }: { listo: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || !listo}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${buttonVariants.danger}`}
    >
      <Icon name="trash" size={16} />
      {pending ? "Eliminando..." : listo ? "Sí, eliminar" : "Espera..."}
    </button>
  );
}

export function EliminarProducto({ producto }: { producto: Producto }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [listo, setListo] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(
    eliminarProducto,
    null,
  );
  const { mostrarToast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      dialogRef.current?.close();
      mostrarToast("Producto eliminado");
    }
  }, [state, mostrarToast]);

  const abrir = () => {
    setListo(false);
    dialogRef.current?.showModal();
    setTimeout(() => setListo(true), 900);
  };
  const cerrar = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        title="Eliminar producto"
        className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3 hover:bg-crit/10 hover:text-crit"
      >
        <Icon name="trash" size={15} />
      </button>

      <Modal dialogRef={dialogRef} title="Eliminar producto" onClose={cerrar}>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={producto.id} />

          <p className="text-sm text-ink-2">
            ¿Seguro que deseas eliminar <strong className="text-ink">«{producto.nombre}»</strong>?
            Esta acción no se puede deshacer.
          </p>

          {state?.error ? <p className="text-sm text-crit">{state.error}</p> : null}

          <div className="flex justify-end gap-2 border-t border-ink/8 pt-4">
            <button
              type="button"
              onClick={cerrar}
              autoFocus
              className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors ${buttonVariants.secondary}`}
            >
              Cancelar
            </button>
            <BotonConfirmarEliminar listo={listo} />
          </div>
        </form>
      </Modal>
    </>
  );
}

/** Botón de envío con nombre/valor: sirve para tener dos acciones (asignar / quitar) en un mismo formulario. */
function BotonAccion({
  accion,
  children,
  variante,
  pendingText,
}: {
  accion: string;
  children: React.ReactNode;
  variante: "primary" | "secondary";
  pendingText: string;
}) {
  const { pending, data } = useFormStatus();
  const esteBoton = pending && data?.get("accion") === accion;
  return (
    <button
      type="submit"
      name="accion"
      value={accion}
      disabled={pending}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${buttonVariants[variante]}`}
    >
      {esteBoton ? pendingText : children}
    </button>
  );
}

/**
 * Poner (o quitar) la categoría de varios productos a la vez. Los productos se
 * marcan con casillas de la tabla, que apuntan a este formulario (form="form-categoria").
 */
export function AsignarCategoria() {
  const [state, formAction] = useActionState<ActionState, FormData>(asignarCategoria, null);
  const formRef = useRef<HTMLFormElement>(null);
  const { mostrarToast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset(); // limpia también las casillas marcadas
      mostrarToast("Categoría actualizada");
    }
  }, [state, mostrarToast]);

  return (
    <form
      id="form-categoria"
      ref={formRef}
      action={formAction}
      className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-plane p-3"
    >
      <Field label="Categoría para los productos marcados" className="min-w-56 flex-1">
        <input
          name="categoria"
          list="categorias-lista"
          placeholder="Ej. Cervezas"
          maxLength={40}
          autoComplete="off"
          className={inputClass}
        />
      </Field>
      <BotonAccion accion="asignar" variante="primary" pendingText="Guardando...">
        Poner categoría
      </BotonAccion>
      <BotonAccion accion="quitar" variante="secondary" pendingText="Quitando...">
        Quitar categoría
      </BotonAccion>
      <p className="w-full text-xs text-ink-3">
        Marca los productos con la casilla de la izquierda de la lista, escribe o elige la categoría y toca «Poner
        categoría».
      </p>
      {state?.error ? <p className="w-full text-sm text-crit">{state.error}</p> : null}
    </form>
  );
}

/** Casilla de arriba de la lista: marca o desmarca todos los productos que se ven. */
export function SeleccionarTodos() {
  return (
    <input
      type="checkbox"
      aria-label="Marcar todos los productos de la lista"
      className="h-4 w-4 cursor-pointer accent-brand-500"
      onChange={(e) => {
        document
          .querySelectorAll<HTMLInputElement>('input[type="checkbox"][form="form-categoria"][name="ids"]')
          .forEach((c) => {
            c.checked = e.target.checked;
          });
      }}
    />
  );
}
