"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { Badge, Empty, chip } from "@/components/ui";
import { Icon } from "@/components/icons";
import { StockMeter } from "@/components/stock-meter";
import { ToggleSwitch } from "@/components/toggle-switch";
import { useToast } from "@/components/toast";
import { fmtMoney } from "@/lib/format";
import { colorCategoria } from "@/lib/category-colors";
import { SIN_CATEGORIA, categoriasDe, claveCategoria, limpiarCategoria } from "@/lib/categorias";
import { EditarProducto, EliminarProducto } from "./forms";
import { asignarCategoria, toggleActivo } from "./actions";
import type { Producto } from "@/lib/types";

type FiltroEstado = "todos" | "bajo" | "inactivos";

const COLUMNAS = "md:grid-cols-[28px_minmax(0,1fr)_150px_170px_108px_84px]";

// Quita tildes para que "papeleria" encuentre "Papelería".
function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export function Catalogo({ productos, opciones }: { productos: Producto[]; opciones: string[] }) {
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState<string>("todas"); // "todas" | SIN_CATEGORIA | clave
  const [estado, setEstado] = useState<FiltroEstado>("todos");
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());

  const categorias = useMemo(() => categoriasDe(productos), [productos]);
  const sinCategoria = useMemo(() => productos.filter((p) => !limpiarCategoria(p.categoria)).length, [productos]);
  const conCategorias = categorias.length > 0;
  const cuentaBajo = useMemo(() => productos.filter((p) => p.activo && p.stock <= p.stock_minimo).length, [productos]);
  const cuentaInactivos = useMemo(() => productos.filter((p) => !p.activo).length, [productos]);

  const visibles = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return productos.filter((p) => {
      if (q && !normalizar(p.nombre).includes(q)) return false;
      if (categoria === SIN_CATEGORIA && limpiarCategoria(p.categoria)) return false;
      if (categoria !== "todas" && categoria !== SIN_CATEGORIA && claveCategoria(p.categoria ?? "") !== categoria) {
        return false;
      }
      if (estado === "bajo" && !(p.activo && p.stock <= p.stock_minimo)) return false;
      if (estado === "inactivos" && p.activo) return false;
      return true;
    });
  }, [productos, busqueda, categoria, estado]);

  // Solo cuentan los marcados que siguen a la vista
  const marcados = visibles.filter((p) => seleccion.has(p.id));
  const todosMarcados = visibles.length > 0 && marcados.length === visibles.length;

  function alternar(id: string) {
    setSeleccion((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function alternarTodos() {
    setSeleccion(todosMarcados ? new Set() : new Set(visibles.map((p) => p.id)));
  }
  function limpiarFiltros() {
    setBusqueda("");
    setCategoria("todas");
    setEstado("todos");
  }

  const hayFiltros = busqueda.trim() !== "" || categoria !== "todas" || estado !== "todos";

  const segmento = (activo: boolean) =>
    `rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-all ${
      activo ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-ink-2 hover:text-ink"
    }`;

  if (productos.length === 0) {
    return (
      <Empty icon="box">
        Todavía no hay productos. Toca «Nuevo producto» arriba para crear el primero.
      </Empty>
    );
  }

  return (
    <div className="space-y-4">
      {/* Buscador y filtros */}
      <div className="rounded-2xl border border-line/80 bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Icon
              name="search"
              size={18}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3"
            />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto por nombre..."
              aria-label="Buscar producto"
              className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink shadow-xs outline-none transition placeholder:text-ink-3/70 hover:border-baseline focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
            />
          </div>

          <div className="inline-flex shrink-0 gap-0.5 rounded-xl bg-plane p-1" role="group" aria-label="Estado">
            <button type="button" className={segmento(estado === "todos")} onClick={() => setEstado("todos")}>
              Todos
            </button>
            <button type="button" className={segmento(estado === "bajo")} onClick={() => setEstado("bajo")}>
              Stock bajo
              {cuentaBajo > 0 ? <span className="ml-1.5 text-warn">{cuentaBajo}</span> : null}
            </button>
            <button type="button" className={segmento(estado === "inactivos")} onClick={() => setEstado("inactivos")}>
              Inactivos
              {cuentaInactivos > 0 ? <span className="ml-1.5 text-ink-3">{cuentaInactivos}</span> : null}
            </button>
          </div>
        </div>

        {conCategorias ? (
          <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
            <button type="button" onClick={() => setCategoria("todas")} className={chip(categoria === "todas")}>
              Todas
              <span className="text-xs opacity-60">{productos.length}</span>
            </button>
            {categorias.map((c) => (
              <button key={c.clave} type="button" onClick={() => setCategoria(c.clave)} className={chip(categoria === c.clave)}>
                <span className={`h-2 w-2 rounded-full ${colorCategoria(c.clave).dot}`} />
                {c.nombre}
                <span className="text-xs opacity-60">{c.cantidad}</span>
              </button>
            ))}
            {sinCategoria > 0 ? (
              <button type="button" onClick={() => setCategoria(SIN_CATEGORIA)} className={chip(categoria === SIN_CATEGORIA)}>
                <span className="h-2 w-2 rounded-full bg-ink-3/50" />
                Sin categoría
                <span className="text-xs opacity-60">{sinCategoria}</span>
              </button>
            ) : null}
          </div>
        ) : (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-brand-50 px-3.5 py-2.5 text-[13px] leading-snug text-brand-800">
            <Icon name="tag" size={16} className="mt-0.5 shrink-0 text-brand-600" />
            <span>
              Organiza tus productos con <strong>categorías</strong> (Cervezas, Snacks...). Marca varios con la casilla
              y asígnales una de una vez: al abrir una cuenta los vas a encontrar mucho más rápido.
            </span>
          </p>
        )}
      </div>

      {/* Lista */}
      <div className="overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card">
        <div className={`hidden items-center gap-x-4 border-b border-line bg-plane/70 px-4 py-2.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-3 md:grid ${COLUMNAS}`}>
          <input
            type="checkbox"
            checked={todosMarcados}
            onChange={alternarTodos}
            disabled={visibles.length === 0}
            aria-label="Marcar todos los productos de la lista"
            className="h-[18px] w-[18px] cursor-pointer rounded accent-brand-600"
          />
          <span>Producto</span>
          <span>Precio</span>
          <span>Stock</span>
          <span>Activo</span>
          <span />
        </div>

        {visibles.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-ink-3">No hay productos con esos filtros.</p>
            {hayFiltros ? (
              <button type="button" onClick={limpiarFiltros} className="mt-3 text-[13px] font-semibold text-brand-600 hover:text-brand-700">
                Quitar los filtros
              </button>
            ) : null}
          </div>
        ) : (
          <ul className="divide-y divide-line/70">
            {visibles.map((p) => (
              <Fila
                key={p.id}
                p={p}
                marcado={seleccion.has(p.id)}
                alternar={() => alternar(p.id)}
                opciones={opciones}
              />
            ))}
          </ul>
        )}
      </div>

      {marcados.length > 0 ? (
        <BarraMasiva
          ids={marcados.map((p) => p.id)}
          categorias={categorias.map((c) => c.nombre)}
          onListo={() => setSeleccion(new Set())}
        />
      ) : null}
    </div>
  );
}

function Fila({
  p,
  marcado,
  alternar,
  opciones,
}: {
  p: Producto;
  marcado: boolean;
  alternar: () => void;
  opciones: string[];
}) {
  const categoria = limpiarCategoria(p.categoria);
  const colorCat = categoria ? colorCategoria(claveCategoria(categoria)) : null;
  const margen = p.precio > 0 ? ((p.precio - p.costo) / p.precio) * 100 : null;

  return (
    <li
      className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-3.5 transition-colors md:gap-x-4 ${COLUMNAS} ${
        marcado ? "bg-brand-50/70" : "hover:bg-plane/70"
      }`}
    >
      <input
        type="checkbox"
        checked={marcado}
        onChange={alternar}
        aria-label={`Marcar ${p.nombre}`}
        className="h-[18px] w-[18px] cursor-pointer rounded accent-brand-600"
      />

      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className={`truncate font-semibold ${p.activo ? "text-ink" : "text-ink-3"}`}>{p.nombre}</span>
          {!p.activo ? <Badge tone="neutral">Inactivo</Badge> : null}
        </div>
        {colorCat && categoria ? (
          <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${colorCat.soft}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${colorCat.dot}`} />
            {categoria}
          </span>
        ) : null}
      </div>

      <div className="flex items-center md:col-start-6 md:row-start-1 md:justify-end">
        <EditarProducto producto={p} categorias={opciones} />
        <EliminarProducto producto={p} />
      </div>

      <div className="col-span-3 flex flex-wrap items-center gap-x-8 gap-y-3 pl-[30px] md:contents">
        <div className="min-w-[8rem]">
          <div className="num font-display text-[15px] font-bold tracking-tight text-ink">{fmtMoney(p.precio)}</div>
          <div className="num mt-0.5 text-xs text-ink-3">
            Costo {fmtMoney(p.costo)}
            {margen !== null ? (
              <span className={margen < 0 ? "font-semibold text-crit" : ""}> · {margen.toFixed(0)}%</span>
            ) : null}
          </div>
        </div>

        <StockMeter stock={p.stock} minimo={p.stock_minimo} className="min-w-[8.5rem]" />

        <form action={toggleActivo} className="flex items-center gap-2.5">
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="activo" value={String(p.activo)} />
          <ToggleSwitch checked={p.activo} label={p.activo ? "Desactivar" : "Activar"} />
          <span className={`text-[13px] font-medium ${p.activo ? "text-ink-2" : "text-ink-3"}`}>
            {p.activo ? "Activo" : "Inactivo"}
          </span>
        </form>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Barra flotante para poner categoría a varios productos a la vez
// ---------------------------------------------------------------------------
function BotonBarra({
  accion,
  children,
  clase,
  nombre = "accion",
  valor,
}: {
  accion?: string;
  children: React.ReactNode;
  clase: string;
  nombre?: string;
  valor?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={nombre} value={valor ?? accion} disabled={pending} className={`${clase} disabled:opacity-60`}>
      {children}
    </button>
  );
}

function BarraMasiva({ ids, categorias, onListo }: { ids: string[]; categorias: string[]; onListo: () => void }) {
  const { mostrarToast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [nueva, setNueva] = useState("");

  async function enviar(formData: FormData) {
    setError(null);
    const r = await asignarCategoria(null, formData);
    if (r?.error) {
      setError(r.error);
      return;
    }
    mostrarToast(formData.get("accion") === "quitar" ? "Categoría quitada" : "Categoría asignada");
    setNueva("");
    onListo();
  }

  return (
    <form
      action={enviar}
      className="sticky bottom-4 z-20 animate-slide-up rounded-2xl bg-night p-3.5 text-white shadow-pop ring-1 ring-white/10 sm:p-4"
    >
      {ids.map((id) => (
        <input key={id} type="hidden" name="ids" value={id} />
      ))}

      <div className="flex flex-wrap items-center gap-2.5">
        <span className="num flex h-8 items-center rounded-full bg-brand-500 px-3 text-[13px] font-bold">
          {ids.length} marcado{ids.length === 1 ? "" : "s"}
        </span>

        {/* El campo y «Poner» van primero: es lo que hace Enter dentro del campo */}
        <input
          name="nueva"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          list="categorias-lista"
          maxLength={40}
          autoComplete="off"
          placeholder="Escribe una categoría..."
          aria-label="Categoría para los productos marcados"
          className="h-9 min-w-[12rem] flex-1 rounded-xl border border-white/15 bg-white/10 px-3.5 text-sm text-white outline-none placeholder:text-white/45 focus:border-brand-300 focus:ring-2 focus:ring-brand-300/30"
        />
        <BotonBarra accion="asignar" clase="h-9 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-400">
          Poner categoría
        </BotonBarra>
        <BotonBarra accion="quitar" clase="h-9 rounded-xl px-3 text-sm font-semibold text-white/75 transition-colors hover:bg-white/10 hover:text-white">
          Quitar categoría
        </BotonBarra>
        <button
          type="button"
          onClick={onListo}
          aria-label="Desmarcar todo"
          title="Desmarcar todo"
          className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      {categorias.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-white/55">o elige una:</span>
          {categorias.map((c) => (
            <BotonBarra
              key={c}
              nombre="categoria"
              valor={c}
              clase="rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-xs font-semibold text-white/90 transition-colors hover:border-brand-300 hover:bg-brand-500/30"
            >
              {c}
            </BotonBarra>
          ))}
        </div>
      ) : null}

      {error ? <p className="mt-3 rounded-lg bg-rose-500/20 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
    </form>
  );
}
