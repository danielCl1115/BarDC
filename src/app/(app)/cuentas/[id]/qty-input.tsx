"use client";

import { useActionState, useEffect, useRef } from "react";
import { actualizarCantidad } from "../actions";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { useCuenta } from "./cuenta-provider";
import type { ActionState } from "@/lib/action";

/**
 * Cantidad editable de un renglón del ticket. Escribe el número que
 * necesites (ej: 30) y se guarda solo al salir del campo (blur) o al
 * presionar Enter — sin un botón de confirmar aparte, para no obligar
 * a un clic extra. El total y el subtotal cambian en el acto; si el servidor
 * no acepta el cambio, vuelven al valor guardado y el error se ve aquí mismo.
 */
export function QtyInput({
  cuentaId,
  itemId,
  cantidad,
  deshabilitado = false,
}: {
  cuentaId: string;
  itemId: string;
  cantidad: number;
  /** El renglón recién tocado todavía no existe en el servidor. */
  deshabilitado?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const ultimaEnviada = useRef(cantidad);
  const cantidadReal = useRef(cantidad);
  const { cambiarCantidad } = useCuenta();
  const [state, formAction] = useActionState<ActionState, FormData>(
    actualizarCantidad,
    null,
  );
  const { mostrarToast } = useToast();

  useEffect(() => {
    cantidadReal.current = cantidad;
  }, [cantidad]);

  useEffect(() => {
    if (state?.ok) mostrarToast("Cantidad actualizada");
    if (state?.error && inputRef.current) {
      // El servidor no aceptó el cambio: el campo vuelve a lo que de verdad hay guardado
      inputRef.current.value = String(cantidadReal.current);
      ultimaEnviada.current = cantidadReal.current;
    }
  }, [state, mostrarToast]);

  function guardar(formData: FormData) {
    const n = Number(formData.get("cantidad"));
    if (Number.isFinite(n) && n >= 0) cambiarCantidad(itemId, n); // se ve al instante
    formAction(formData);
  }

  function enviarSiCambio(valor: string) {
    const n = Number(valor);
    if (!Number.isFinite(n) || n === ultimaEnviada.current) return;
    ultimaEnviada.current = n;
    formRef.current?.requestSubmit();
  }

  /** Sube o baja la cantidad con los botones − / + (en 0 el renglón se quita). */
  function paso(delta: number) {
    const actual = Number(inputRef.current?.value ?? cantidad);
    const n = Math.max(0, (Number.isFinite(actual) ? actual : cantidad) + delta);
    if (!inputRef.current) return;
    inputRef.current.value = String(n);
    ultimaEnviada.current = n;
    formRef.current?.requestSubmit();
  }

  const botonPaso =
    "flex h-8 w-8 items-center justify-center text-ink-2 transition-colors hover:bg-brand-50 hover:text-brand-700 active:bg-brand-100 disabled:pointer-events-none disabled:opacity-40";

  return (
    <div>
      <form
        ref={formRef}
        action={guardar}
        className="inline-flex items-center overflow-hidden rounded-xl border border-line bg-surface shadow-xs"
      >
        <input type="hidden" name="item_id" value={itemId} />
        <input type="hidden" name="cuenta_id" value={cuentaId} />
        <button
          type="button"
          onClick={() => paso(-1)}
          disabled={deshabilitado}
          aria-label="Quitar una unidad"
          className={botonPaso}
        >
          <Icon name="minus" size={15} />
        </button>
        <input
          key={cantidad} /* si la cantidad cambia por otro lado (tocar el producto), el campo se pone al día */
          ref={inputRef}
          name="cantidad"
          type="number"
          min="0"
          step="any"
          defaultValue={cantidad}
          disabled={deshabilitado}
          aria-label="Cantidad"
          onBlur={(e) => enviarSiCambio(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              enviarSiCambio(e.currentTarget.value);
            }
          }}
          className="num h-8 w-11 border-x border-line bg-transparent text-center text-sm font-semibold text-ink outline-none [appearance:textfield] focus:bg-brand-50 disabled:opacity-60 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          onClick={() => paso(1)}
          disabled={deshabilitado}
          aria-label="Agregar una unidad"
          className={botonPaso}
        >
          <Icon name="plus" size={15} />
        </button>
      </form>
      {state?.error ? (
        <p className="mt-1 max-w-[10rem] text-[11px] leading-tight text-crit">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}
