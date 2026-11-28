"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { crearProducto, actualizarProducto, eliminarProducto } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { Field, inputClass, Modal, btn } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { claveCategoria } from "@/lib/categorias";
import { fmtMoney } from "@/lib/format";
import { parsearPesos } from "@/lib/numero";
import type { ActionState } from "@/lib/action";
import type { Producto } from "@/lib/types";

// ---------------------------------------------------------------------------
// Campos compartidos de crear y editar
// ---------------------------------------------------------------------------

/** Margen en vivo mientras se escribe costo y precio. */
function Margen({ costo, precio }: { costo: string; precio: string }) {
  const c = parsearPesos(costo);
  const p = parsearPesos(precio);
  if (!Number.isFinite(c) || !Number.isFinite(p) || p <= 0) return null;
  const ganancia = p - c;
  const pct = (ganancia / p) * 100;
  const mal = ganancia < 0;
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[13px] ${
        mal ? "bg-crit/10 text-crit" : ganancia === 0 ? "bg-plane text-ink-2" : "bg-good/10 text-good"
      }`}
    >
      <span className="flex items-center gap-2 font-medium">
        <Icon name={mal ? "alert" : "trend"} size={15} />
        {mal ? "Vendes por debajo del costo" : ganancia === 0 ? "Sin ganancia por unidad" : "Ganas por cada unidad"}
      </span>
      <span className="num font-bold">
        {fmtMoney(ganancia)} · {pct.toFixed(0)}%
      </span>
    </div>
  );
}

function CamposProducto({
  producto,
  categorias,
  conStockInicial,
}: {
  producto?: Producto;
  categorias: string[];
  conStockInicial: boolean;
}) {
  const [categoria, setCategoria] = useState(producto?.categoria ?? "");
  const [costo, setCosto] = useState(producto ? String(producto.costo) : "");
  const [precio, setPrecio] = useState(producto ? String(producto.precio) : "");

  return (
    <div className="space-y-5">
      <Field label="Nombre del producto">
        <input
          name="nombre"
          required
          autoComplete="off"
          defaultValue={producto?.nombre ?? ""}
          placeholder="Ej. Cerveza Poker 330 ml"
          className={inputClass}
        />
      </Field>

      <div>
        <Field label="Categoría" hint="Opcional. Sirve para encontrarlo rápido al abrir una cuenta.">
          <input
            name="categoria"
            list="categorias-lista"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            placeholder="Ej. Cervezas"
            maxLength={40}
            autoComplete="off"
            className={inputClass}
          />
        </Field>
        {categorias.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {categorias.map((c) => {
              const activa = claveCategoria(c) === claveCategoria(categoria);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategoria(activa ? "" : c)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    activa
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-line bg-surface text-ink-2 hover:border-baseline hover:bg-plane"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Costo">
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-3">$</span>
            <input
              name="costo"
              type="text"
              inputMode="numeric"
              value={costo}
              onChange={(e) => setCosto(e.target.value)}
              placeholder="0"
              className={`${inputClass} num pl-7`}
            />
          </div>
        </Field>
        <Field label="Precio de venta">
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-3">$</span>
            <input
              name="precio"
              type="text"
              inputMode="numeric"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              placeholder="0"
              className={`${inputClass} num pl-7`}
            />
          </div>
        </Field>
      </div>

      <Margen costo={costo} precio={precio} />

      <div className={`grid gap-3 ${conStockInicial ? "grid-cols-2" : "grid-cols-1"}`}>
        {conStockInicial ? (
          <Field label="Stock inicial">
            <input name="stock" type="number" min="0" step="any" defaultValue="0" className={`${inputClass} num`} />
          </Field>
        ) : null}
        <Field label="Stock mínimo" hint="Debajo de esto se marca como alerta">
          <input
            name="stock_minimo"
            type="number"
            min="0"
            step="any"
            defaultValue={producto?.stock_minimo ?? 0}
            className={`${inputClass} num`}
          />
        </Field>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Crear
// ---------------------------------------------------------------------------
function FormularioCrear({ categorias, onCerrar, onListo }: { categorias: string[]; onCerrar: () => void; onListo: () => void }) {
  const [state, formAction] = useActionState<ActionState, FormData>(crearProducto, null);
  // `onListo` cambia en cada render del padre: se guarda en un ref para que el efecto
  // dependa solo del resultado de la acción (si no, repetiría el aviso sin parar).
  const listoRef = useRef(onListo);
  useEffect(() => {
    listoRef.current = onListo;
  });
  useEffect(() => {
    if (state?.ok) listoRef.current();
  }, [state]);

  return (
    <form action={formAction} className="space-y-6">
      <CamposProducto categorias={categorias} conStockInicial />

      {state?.error ? <p className="rounded-lg bg-crit/10 px-3 py-2 text-sm text-crit">{state.error}</p> : null}

      <div className="flex justify-end gap-2 border-t border-line pt-5">
        <button type="button" onClick={onCerrar} className={btn("secondary")}>
          Cancelar
        </button>
        <SubmitButton pendingText="Creando..." icon="plus">
          Crear producto
        </SubmitButton>
      </div>
    </form>
  );
}

export function NuevoProducto({ categorias }: { categorias: string[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Cada vez que se abre, el formulario arranca limpio (llave nueva)
  const [llave, setLlave] = useState(0);
  const { mostrarToast } = useToast();

  const cerrar = () => dialogRef.current?.close();
  const listo = () => {
    dialogRef.current?.close();
    mostrarToast("Producto creado exitosamente");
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
        Nuevo producto
      </button>

      <Modal dialogRef={dialogRef} title="Nuevo producto" onClose={cerrar} size="lg">
        <FormularioCrear key={llave} categorias={categorias} onCerrar={cerrar} onListo={listo} />
      </Modal>
    </>
  );
}

// ---------------------------------------------------------------------------
// Editar
// ---------------------------------------------------------------------------
function FormularioEditar({
  producto,
  categorias,
  onCerrar,
  onListo,
}: {
  producto: Producto;
  categorias: string[];
  onCerrar: () => void;
  onListo: () => void;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(actualizarProducto, null);
  const listoRef = useRef(onListo);
  useEffect(() => {
    listoRef.current = onListo;
  });
  useEffect(() => {
    if (state?.ok) listoRef.current();
  }, [state]);

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="id" value={producto.id} />
      <CamposProducto producto={producto} categorias={categorias} conStockInicial={false} />

      {state?.error ? <p className="rounded-lg bg-crit/10 px-3 py-2 text-sm text-crit">{state.error}</p> : null}

      <div className="flex justify-end gap-2 border-t border-line pt-5">
        <button type="button" onClick={onCerrar} className={btn("secondary")}>
          Cancelar
        </button>
        <SubmitButton pendingText="Guardando...">Guardar cambios</SubmitButton>
      </div>
    </form>
  );
}

export function EditarProducto({ producto, categorias }: { producto: Producto; categorias: string[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [llave, setLlave] = useState(0);
  const { mostrarToast } = useToast();

  const cerrar = () => dialogRef.current?.close();
  const listo = () => {
    dialogRef.current?.close();
    mostrarToast("Guardado exitosamente");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setLlave((n) => n + 1);
          dialogRef.current?.showModal();
        }}
        title="Editar producto"
        aria-label={`Editar ${producto.nombre}`}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-brand-50 hover:text-brand-700"
      >
        <Icon name="pencil" size={16} />
      </button>

      <Modal dialogRef={dialogRef} title={`Editar «${producto.nombre}»`} onClose={cerrar} size="lg">
        <FormularioEditar key={llave} producto={producto} categorias={categorias} onCerrar={cerrar} onListo={listo} />
      </Modal>
    </>
  );
}

// ---------------------------------------------------------------------------
// Eliminar
// ---------------------------------------------------------------------------

/** Botón rojo del modal de eliminar: arranca deshabilitado ~1s para que
 *  nadie lo confirme sin alcanzar a leer la pregunta. */
function BotonConfirmarEliminar({ listo }: { listo: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || !listo} className={btn("danger")}>
      <Icon name="trash" size={16} />
      {pending ? "Eliminando..." : listo ? "Sí, eliminar" : "Espera..."}
    </button>
  );
}

export function EliminarProducto({ producto }: { producto: Producto }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [listo, setListo] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(eliminarProducto, null);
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
        aria-label={`Eliminar ${producto.nombre}`}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-crit/10 hover:text-crit"
      >
        <Icon name="trash" size={16} />
      </button>

      <Modal dialogRef={dialogRef} title="Eliminar producto" onClose={cerrar}>
        <form action={formAction} className="space-y-5">
          <input type="hidden" name="id" value={producto.id} />

          <p className="text-sm leading-relaxed text-ink-2">
            ¿Seguro que deseas eliminar <strong className="text-ink">«{producto.nombre}»</strong>? Esta acción no se
            puede deshacer.
          </p>

          {state?.error ? <p className="rounded-lg bg-crit/10 px-3 py-2 text-sm text-crit">{state.error}</p> : null}

          <div className="flex justify-end gap-2 border-t border-line pt-5">
            <button type="button" onClick={cerrar} autoFocus className={btn("secondary")}>
              Cancelar
            </button>
            <BotonConfirmarEliminar listo={listo} />
          </div>
        </form>
      </Modal>
    </>
  );
}
