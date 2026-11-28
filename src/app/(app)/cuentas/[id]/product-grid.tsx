"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { agregarItem } from "../actions";
import { useToast } from "@/components/toast";
import { useCuenta } from "./cuenta-provider";
import { fmtMoney } from "@/lib/format";
import { colorCategoria } from "@/lib/category-colors";
import { Icon } from "@/components/icons";
import { SIN_CATEGORIA, categoriasDe, claveCategoria, limpiarCategoria } from "@/lib/categorias";

type ProductoOpcion = {
  id: string;
  nombre: string;
  precio: number;
  stock: number;
  stock_minimo?: number;
  categoria?: string | null;
};

// Quita tildes para que "papeleria" encuentre "Papelería".
function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

// A partir de este tamaño de catálogo, escribir es más rápido que hacer scroll.
const UMBRAL_BUSCADOR = 8;

// La última categoría que se usó en este aparato: así el mesero no la vuelve a elegir en cada cuenta.
const CLAVE_GUARDADA = "stockeo:categoria";
const TODAS = "__todas";

function leerGuardada(): string {
  try {
    return window.localStorage.getItem(CLAVE_GUARDADA) ?? TODAS;
  } catch {
    return TODAS;
  }
}
const sinSuscripcion = () => () => {};

/** Cuadrícula de productos: tocar un producto lo agrega a la cuenta (cantidad 1). */
export function ProductGrid({
  cuentaId,
  productos,
}: {
  cuentaId: string;
  productos: ProductoOpcion[];
}) {
  const [busqueda, setBusqueda] = useState("");
  const [elegida, setElegida] = useState<string | null>(null);
  // En el servidor (y al hidratar) no hay localStorage: arranca en "Todas" y luego toma la guardada.
  const guardada = useSyncExternalStore(sinSuscripcion, leerGuardada, () => TODAS);

  const categorias = useMemo(() => categoriasDe(productos), [productos]);
  const sinCategoria = useMemo(
    () => productos.filter((p) => !limpiarCategoria(p.categoria)).length,
    [productos],
  );
  const usaCategorias = categorias.length > 0;

  // La categoría activa: la que tocó ahora, o la última que se usó. Si ya no existe, "Todas".
  const preferida = elegida ?? guardada;
  const activa =
    usaCategorias &&
    (preferida === SIN_CATEGORIA ? sinCategoria > 0 : categorias.some((c) => c.clave === preferida))
      ? preferida
      : TODAS;

  function elegir(clave: string) {
    setElegida(clave);
    try {
      window.localStorage.setItem(CLAVE_GUARDADA, clave);
    } catch {
      /* sin almacenamiento: igual funciona, solo no recuerda */
    }
  }

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda.trim());
    // Buscando por nombre se busca en TODOS los productos, estén en la categoría que estén.
    if (q) return productos.filter((p) => normalizar(p.nombre).includes(q));
    if (activa === TODAS) return productos;
    if (activa === SIN_CATEGORIA) return productos.filter((p) => !limpiarCategoria(p.categoria));
    return productos.filter((p) => claveCategoria(p.categoria ?? "") === activa);
  }, [productos, busqueda, activa]);

  const estiloChip = (seleccionada: boolean) =>
    `inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all duration-150 active:scale-[0.97] ${
      seleccionada
        ? "border-night bg-night text-white shadow-[0_6px_16px_-6px_rgb(10_15_28/0.6)]"
        : "border-line bg-surface text-ink-2 hover:border-baseline hover:bg-plane hover:text-ink"
    }`;

  return (
    <div>
      {productos.length > UMBRAL_BUSCADOR ? (
        <div className="relative mb-3">
          <Icon
            name="search"
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3"
          />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={usaCategorias ? "Buscar en todas las categorías..." : "Buscar producto..."}
            className="w-full rounded-xl border border-line bg-surface py-3 pl-11 pr-4 text-[15px] text-ink shadow-xs outline-none transition placeholder:text-ink-3/70 hover:border-baseline focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
          />
        </div>
      ) : null}

      {usaCategorias ? (
        <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
          <button type="button" onClick={() => elegir(TODAS)} className={estiloChip(activa === TODAS)}>
            Todas
            <span className="text-xs opacity-60">{productos.length}</span>
          </button>
          {categorias.map((c) => (
            <button key={c.clave} type="button" onClick={() => elegir(c.clave)} className={estiloChip(activa === c.clave)}>
              <span className={`h-2 w-2 rounded-full ${colorCategoria(c.clave).dot}`} />
              {c.nombre}
              <span className="text-xs opacity-60">{c.cantidad}</span>
            </button>
          ))}
          {sinCategoria > 0 ? (
            <button type="button" onClick={() => elegir(SIN_CATEGORIA)} className={estiloChip(activa === SIN_CATEGORIA)}>
              <span className="h-2 w-2 rounded-full bg-ink-3/50" />
              Otros
              <span className="text-xs opacity-60">{sinCategoria}</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {filtrados.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink-3">
          Ningún producto coincide con &ldquo;{busqueda}&rdquo;.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
          {filtrados.map((p) => (
            <ProductTile key={p.id} cuentaId={cuentaId} producto={p} />
          ))}
        </div>
      )}
    </div>
  );
}

function ProductTile({
  cuentaId,
  producto,
}: {
  cuentaId: string;
  producto: ProductoOpcion;
}) {
  const sinStock = producto.stock <= 0;
  const stockBajo = !sinStock && producto.stock <= (producto.stock_minimo ?? 0);
  const { agregar, items } = useCuenta();
  const { mostrarToast } = useToast();

  // Cuántas unidades de este producto lleva la cuenta (se actualiza al instante al tocar)
  const enCuenta = items.reduce(
    (s, i) => (i.producto_id === producto.id ? s + Number(i.cantidad) : s),
    0,
  );

  async function tocar(formData: FormData) {
    agregar(producto); // el renglón y el total aparecen al instante
    const r = await agregarItem(null, formData);
    if (r?.error) mostrarToast(r.error, "crit"); // si falla, la pantalla vuelve sola a lo guardado
  }

  // Franja de color: la de su categoría (o, sin categoría, una estable por producto)
  const acento = colorCategoria(
    limpiarCategoria(producto.categoria) ? claveCategoria(producto.categoria ?? "") : producto.id,
  );

  return (
    <form action={tocar} className="h-full">
      <input type="hidden" name="cuenta_id" value={cuentaId} />
      <input type="hidden" name="producto_id" value={producto.id} />
      <input type="hidden" name="cantidad" value="1" />
      <TileButton
        nombre={producto.nombre}
        precio={producto.precio}
        sinStock={sinStock}
        stockBajo={stockBajo}
        quedan={producto.stock}
        enCuenta={enCuenta}
        acento={acento.dot}
      />
    </form>
  );
}

function TileButton({
  nombre,
  precio,
  sinStock,
  stockBajo,
  quedan,
  enCuenta,
  acento,
}: {
  nombre: string;
  precio: number;
  sinStock: boolean;
  stockBajo: boolean;
  quedan: number;
  enCuenta: number;
  acento: string;
}) {
  const { pending } = useFormStatus();
  const lleva = enCuenta > 0;

  return (
    <button
      type="submit"
      disabled={sinStock}
      aria-label={`${nombre}, ${fmtMoney(precio)}${enCuenta > 0 ? `, ${enCuenta} en la cuenta` : ""}${sinStock ? ", agotado" : ""}`}
      className={`group relative flex h-full min-h-[7rem] w-full flex-col justify-between gap-3 overflow-hidden rounded-2xl border bg-surface p-3.5 pt-4 text-left shadow-card transition-all duration-150 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 ${
        lleva
          ? "border-brand-300 bg-brand-50/60 ring-2 ring-brand-500/15"
          : "border-line/80 hover:-translate-y-0.5 hover:border-baseline hover:shadow-[0_14px_30px_-16px_rgb(11_18_32/0.3)]"
      } ${pending ? "opacity-75" : ""}`}
    >
      <span className={`absolute inset-x-0 top-0 h-1 ${acento}`} />
      <div className="flex items-start justify-between gap-2">
        <span className="line-clamp-2 text-[14.5px] font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{nombre}</span>
        {lleva ? (
          <span className="num flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white shadow-sm">
            {enCuenta}
          </span>
        ) : (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-plane text-ink-3 transition-colors group-hover:bg-brand-500 group-hover:text-white">
            <Icon name="plus" size={14} />
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className="num font-display text-[17px] font-bold tracking-tight text-ink">{fmtMoney(precio)}</span>
        {sinStock ? (
          <span className="text-[11px] font-semibold text-crit">Agotado</span>
        ) : stockBajo ? (
          <span className="text-[11px] font-semibold text-warn">Quedan {quedan}</span>
        ) : null}
      </div>
    </button>
  );
}
