"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ajustarInventario } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { Field, inputClass, Modal, btn } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { fmtCantidad } from "@/lib/format";
import type { ActionState } from "@/lib/action";

/** Ajuste de stock por conteo físico: muestra la diferencia contra el sistema mientras se escribe. */
export function AjusteForm({
  productoId,
  nombre,
  stockActual,
}: {
  productoId: string;
  nombre: string;
  stockActual: number;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [conteo, setConteo] = useState(String(stockActual));
  const [state, formAction] = useActionState<ActionState, FormData>(
    ajustarInventario,
    null,
  );

  const { mostrarToast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      dialogRef.current?.close();
      mostrarToast("Stock ajustado exitosamente");
    }
  }, [state, mostrarToast]);

  const cerrar = () => dialogRef.current?.close();

  const n = Number(conteo);
  const valido = conteo.trim() !== "" && Number.isFinite(n) && n >= 0;
  const diferencia = valido ? n - stockActual : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setConteo(String(stockActual));
          dialogRef.current?.showModal();
        }}
        title="Ajustar stock por conteo físico"
        aria-label={`Ajustar stock de ${nombre}`}
        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold text-brand-700 transition-colors hover:bg-brand-50"
      >
        <Icon name="pencil" size={14} />
        Ajustar
      </button>

      <Modal dialogRef={dialogRef} title={`Ajustar «${nombre}»`} onClose={cerrar}>
        <form action={formAction} className="space-y-5">
          <input type="hidden" name="producto_id" value={productoId} />

          <div className="flex items-center justify-between rounded-xl bg-plane px-4 py-3">
            <span className="text-[13px] font-medium text-ink-2">En el sistema</span>
            <span className="num font-display text-xl font-bold text-ink">{fmtCantidad(stockActual)}</span>
          </div>

          <Field label="Conteo real" hint="Cuenta lo que hay físicamente y escríbelo aquí.">
            <input
              name="nuevo_stock"
              type="number"
              min="0"
              step="any"
              value={conteo}
              onChange={(e) => setConteo(e.target.value)}
              className={`${inputClass} num`}
            />
          </Field>

          {diferencia !== null && diferencia !== 0 ? (
            <div
              className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-[13px] font-semibold ${
                diferencia > 0 ? "bg-good/10 text-good" : "bg-warn/10 text-warn"
              }`}
            >
              <span>{diferencia > 0 ? "Sobran respecto al sistema" : "Faltan respecto al sistema"}</span>
              <span className="num">
                {diferencia > 0 ? "+" : ""}
                {fmtCantidad(diferencia)}
              </span>
            </div>
          ) : null}

          <Field label="Nota (opcional)">
            <input name="nota" className={inputClass} placeholder="ej: conteo de cierre" />
          </Field>

          {state?.error ? <p className="rounded-lg bg-crit/10 px-3 py-2 text-sm text-crit">{state.error}</p> : null}

          <div className="flex justify-end gap-2 border-t border-line pt-5">
            <button type="button" onClick={cerrar} className={btn("secondary")}>
              Cancelar
            </button>
            <SubmitButton pendingText="Guardando...">Guardar ajuste</SubmitButton>
          </div>
        </form>
      </Modal>
    </>
  );
}
