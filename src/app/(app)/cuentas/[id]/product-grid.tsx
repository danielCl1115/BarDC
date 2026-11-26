"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { agregarItem } from "../actions";
import { useToast } from "@/components/toast";
import { useCuenta } from "./cuenta-provider";
import { fmtMoney } from "@/lib/format";
import { tileColor } from "@/lib/tile-colors";
import { SIN_CATEGORIA, categoriasDe, claveCategoria, limpiarCategoria } from "@/lib/categorias";
import { Icon } from "@/components/icons";

type ProductoOpcion = {
  id: string;
  nombre: string;
  precio: number;
  stock: number;
  categoria?: string | null;
};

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


// Quita tildes para que "papeleria" encuentre "Papelería".
function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

// A partir de este tamaño de catálogo, escribir es más rápido que hacer scroll.
const UMBRAL_BUSCADOR = 8;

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
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
      seleccionada
        ? "border-brand-500 bg-brand-500 text-white"
        : "border-ink/15 bg-surface text-ink-2 hover:bg-plane"
    }`;

  return (
    <div>
      {usaCategorias ? (
        <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
          <button type="button" onClick={() => elegir(TODAS)} className={estiloChip(activa === TODAS)}>
            Todas
          </button>
          {categorias.map((c) => (
            <button key={c.clave} type="button" onClick={() => elegir(c.clave)} className={estiloChip(activa === c.clave)}>
              {c.nombre}
              <span className="ml-1.5 text-xs opacity-70">{c.cantidad}</span>
            </button>
          ))}
          {sinCategoria > 0 ? (
            <button type="button" onClick={() => elegir(SIN_CATEGORIA)} className={estiloChip(activa === SIN_CATEGORIA)}>
              Otros
              <span className="ml-1.5 text-xs opacity-70">{sinCategoria}</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {productos.length > UMBRAL_BUSCADOR ? (
        <div className="relative mb-3">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
          />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={usaCategorias ? "Buscar en todas las categorías..." : "Buscar producto..."}
            className="w-full rounded-md border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none transition-shadow focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      ) : null}

      {filtrados.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-3">
          Ningún producto coincide con &ldquo;{busqueda}&rdquo;.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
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
  const color = tileColor(producto.id);
  const sinStock = producto.stock <= 0;
  const { agregar } = useCuenta();
  const { mostrarToast } = useToast();

  async function tocar(formData: FormData) {
    agregar(producto); // el renglón y el total aparecen al instante
    const r = await agregarItem(null, formData);
    if (r?.error) mostrarToast(r.error, "crit"); // si falla, la pantalla vuelve sola a lo guardado
  }

  return (
    <form action={tocar} className="h-full">
      <input type="hidden" name="cuenta_id" value={cuentaId} />
      <input type="hidden" name="producto_id" value={producto.id} />
      <input type="hidden" name="cantidad" value="1" />
      <TileButton color={color} nombre={producto.nombre} precio={producto.precio} sinStock={sinStock} />
    </form>
  );
}

function TileButton({
  color,
  nombre,
  precio,
  sinStock,
}: {
  color: ReturnType<typeof tileColor>;
  nombre: string;
  precio: number;
  sinStock: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={sinStock}
      className={`flex h-full min-h-24 w-full flex-col justify-between gap-2 rounded-xl border-2 p-3 text-left transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${color.bg} ${color.border} ${
        pending ? "scale-[0.97] opacity-70" : "hover:shadow-md"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold leading-snug text-ink">
          {nombre}
        </span>
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${color.active}`}
        >
          <Icon name="plus" size={14} />
        </span>
      </div>
      {sinStock ? (
        <span className="text-xs font-medium text-crit">Sin stock</span>
      ) : (
        <span className={`text-base font-bold ${color.text}`}>
          {fmtMoney(precio)}
        </span>
      )}
    </button>
  );
}
