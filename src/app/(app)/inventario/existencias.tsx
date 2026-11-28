"use client";

import { useMemo, useState } from "react";
import { Badge, Empty } from "@/components/ui";
import { Icon } from "@/components/icons";
import { StockMeter } from "@/components/stock-meter";
import { fmtMoney } from "@/lib/format";
import { AjusteForm } from "./ajuste-form";
import type { InventarioFila } from "@/lib/types";

type Filtro = "todos" | "bajo" | "agotados";

function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Lista de existencias con buscador y filtro: stock con barra, valor a costo y botón de ajuste. */
export function Existencias({ filas }: { filas: InventarioFila[] }) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const bajo = useMemo(() => filas.filter((f) => f.activo && f.alerta && f.stock > 0).length, [filas]);
  const agotados = useMemo(() => filas.filter((f) => f.activo && f.stock <= 0).length, [filas]);

  const visibles = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return filas.filter((f) => {
      if (q && !normalizar(f.nombre).includes(q)) return false;
      if (filtro === "bajo" && !(f.activo && f.alerta && f.stock > 0)) return false;
      if (filtro === "agotados" && !(f.activo && f.stock <= 0)) return false;
      return true;
    });
  }, [filas, busqueda, filtro]);

  const segmento = (activo: boolean) =>
    `rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-all ${
      activo ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-ink-2 hover:text-ink"
    }`;

  if (filas.length === 0) return <Empty icon="box">No hay productos. Créalos en Productos.</Empty>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar producto..."
            aria-label="Buscar producto"
            className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink shadow-xs outline-none transition placeholder:text-ink-3/70 hover:border-baseline focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
          />
        </div>
        <div className="inline-flex shrink-0 gap-0.5 rounded-xl bg-plane p-1" role="group" aria-label="Estado">
          <button type="button" className={segmento(filtro === "todos")} onClick={() => setFiltro("todos")}>
            Todos
          </button>
          <button type="button" className={segmento(filtro === "bajo")} onClick={() => setFiltro("bajo")}>
            Stock bajo{bajo > 0 ? <span className="ml-1.5 text-warn">{bajo}</span> : null}
          </button>
          <button type="button" className={segmento(filtro === "agotados")} onClick={() => setFiltro("agotados")}>
            Agotados{agotados > 0 ? <span className="ml-1.5 text-crit">{agotados}</span> : null}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line/80">
        <div className="hidden grid-cols-[minmax(0,1fr)_190px_130px_110px_96px] items-center gap-x-4 border-b border-line bg-plane/70 px-4 py-2.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-3 md:grid">
          <span>Producto</span>
          <span>Stock</span>
          <span className="text-right">Valor (costo)</span>
          <span>Estado</span>
          <span />
        </div>

        {visibles.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-ink-3">No hay productos con esos filtros.</p>
        ) : (
          <ul className="divide-y divide-line/70">
            {visibles.map((f) => (
              <li
                key={f.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-3.5 transition-colors hover:bg-plane/70 md:grid-cols-[minmax(0,1fr)_190px_130px_110px_96px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`truncate font-semibold ${f.activo ? "text-ink" : "text-ink-3"}`}>{f.nombre}</span>
                    {!f.activo ? <Badge tone="neutral">Inactivo</Badge> : null}
                  </div>
                </div>

                <div className="md:order-last md:justify-self-end">
                  <AjusteForm productoId={f.id} nombre={f.nombre} stockActual={f.stock} />
                </div>

                <div className="col-span-2 flex flex-wrap items-center gap-x-6 gap-y-3 md:contents">
                  <StockMeter stock={f.stock} minimo={f.stock_minimo} className="min-w-[9rem]" />
                  <div className="num text-[14px] font-semibold text-ink md:text-right">{fmtMoney(f.valor_costo)}</div>
                  <div>
                    {f.stock <= 0 ? (
                      <Badge tone="crit">Agotado</Badge>
                    ) : f.alerta ? (
                      <Badge tone="warn">Stock bajo</Badge>
                    ) : (
                      <Badge tone="good">OK</Badge>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
