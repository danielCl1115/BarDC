"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";

type Tono = "good" | "crit";
type Toast = { id: number; mensaje: string; tono: Tono };

const ToastContext = createContext<{ mostrarToast: (mensaje: string, tono?: Tono) => void } | null>(
  null,
);

/** Envolver la app con esto una vez (ya está en el layout). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const mostrarToast = useCallback((mensaje: string, tono: Tono = "good") => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, mensaje, tono }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  // Valor estable: quienes usan useToast no se vuelven a renderizar cada vez que sale o entra un aviso
  const valor = useMemo(() => ({ mostrarToast }), [mostrarToast]);

  return (
    <ToastContext.Provider value={valor}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex flex-col items-center gap-2 px-4 print:hidden">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex animate-slide-up items-center gap-3 rounded-2xl bg-night py-2.5 pl-2.5 pr-5 text-sm font-medium text-white shadow-pop ring-1 ring-white/10"
          >
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full ${
                t.tono === "good" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
              }`}
            >
              <Icon name={t.tono === "good" ? "check" : "alert"} size={15} />
            </span>
            {t.mensaje}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Llama a mostrarToast("Guardado exitosamente") tras una acción que salió bien. */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast debe usarse dentro de <ToastProvider>");
  return ctx;
}
