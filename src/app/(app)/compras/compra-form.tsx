"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { registrarCompra } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { Field, inputClass, btn } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { fmtMoney } from "@/lib/format";
import { parsearPesos } from "@/lib/numero";
import type { ActionState } from "@/lib/action";

type ProductoOpcion = { id: string; nombre: string; costo: number };
// costo_unitario se guarda como texto mientras se edita: así se puede escribir
// "24.000" (punto de miles) sin que cada tecla lo recorte a 24.
type Renglon = { producto_id: string; cantidad: number; costo_unitario: string };

const RENGLON_VACIO: Renglon = { producto_id: "", cantidad: 1, costo_unitario: "0" };

export function CompraForm({ productos }: { productos: ProductoOpcion[] }) {
  const [renglones, setRenglones] = useState<Renglon[]>([{ ...RENGLON_VACIO }]);
  const [state, formAction] = useActionState<ActionState, FormData>(
    registrarCompra,
    null,
  );

  const { mostrarToast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      setRenglones([{ ...RENGLON_VACIO }]);
      mostrarToast("Compra registrada exitosamente");
    }
  }, [state, mostrarToast]);

  const total = useMemo(
    () =>
      renglones.reduce(
        (s, r) => s + Number(r.cantidad || 0) * parsearPesos(r.costo_unitario),
        0,
      ),
    [renglones],
  );

  function set(i: number, patch: Partial<Renglon>) {
    setRenglones((prev) =>
      prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)),
    );
  }

  const itemsValidos = renglones
    .filter((r) => r.producto_id && r.cantidad > 0 && parsearPesos(r.costo_unitario) >= 0)
    .map((r) => ({ ...r, costo_unitario: parsearPesos(r.costo_unitario) }));

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="items" value={JSON.stringify(itemsValidos)} />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Proveedor">
          <input name="proveedor" className={inputClass} placeholder="opcional" autoComplete="off" />
        </Field>
        <Field label="Nota">
          <input name="nota" className={inputClass} placeholder="opcional" autoComplete="off" />
        </Field>
      </div>

      <div>
        <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">Productos que entran</div>
        <div className="space-y-3">
          {renglones.map((r, i) => (
            <div key={i} className="rounded-xl border border-line bg-plane/50 p-3.5">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_100px_140px_auto] sm:items-end">
                <Field label="Producto">
                  <select
                    value={r.producto_id}
                    onChange={(e) => {
                      const prod = productos.find((p) => p.id === e.target.value);
                      set(i, {
                        producto_id: e.target.value,
                        costo_unitario: prod ? String(prod.costo) : r.costo_unitario,
                      });
                    }}
                    className={inputClass}
                  >
                    <option value="">Elegir producto...</option>
                    {productos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-3 sm:contents">
                  <Field label="Cantidad">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={r.cantidad}
                      onChange={(e) => set(i, { cantidad: Number(e.target.value) })}
                      className={`${inputClass} num`}
                    />
                  </Field>
                  <Field label="Costo unitario">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-3">$</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={r.costo_unitario}
                        onChange={(e) => set(i, { costo_unitario: e.target.value })}
                        className={`${inputClass} num pl-7`}
                      />
                    </div>
                  </Field>
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-end sm:pb-1.5">
                  <span className="num text-[15px] font-bold text-ink">
                    {fmtMoney(r.cantidad * parsearPesos(r.costo_unitario))}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRenglones((prev) => prev.filter((_, idx) => idx !== i))}
                    disabled={renglones.length === 1}
                    title="Quitar este producto"
                    aria-label="Quitar este producto"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-crit/10 hover:text-crit disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink-3"
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setRenglones((prev) => [...prev, { ...RENGLON_VACIO }])}
          className={`${btn("ghost", "sm")} mt-2 text-brand-700 hover:bg-brand-50 hover:text-brand-800`}
        >
          <Icon name="plus" size={15} />
          Agregar otro producto
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">Total de la compra</div>
          <div className="num font-display text-[28px] font-bold leading-tight tracking-tight text-ink">{fmtMoney(total)}</div>
        </div>
        <SubmitButton pendingText="Registrando..." icon="check" className="px-6! py-3!">
          Registrar compra
        </SubmitButton>
      </div>

      {state?.error ? (
        <p className="rounded-lg bg-crit/10 px-3 py-2 text-sm text-crit">{state.error}</p>
      ) : null}
    </form>
  );
}
