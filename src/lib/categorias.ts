/**
 * Categorías de productos (Cervezas, Aguardientes, Snacks...).
 * Sin dependencias de servidor: las usan páginas, acciones y componentes de cliente.
 */

/** Sugerencias para empezar rápido; el negocio puede escribir las que quiera. */
export const CATEGORIAS_SUGERIDAS = [
  "Cervezas",
  "Aguardientes",
  "Ron",
  "Whisky",
  "Vodka",
  "Tequila",
  "Vinos",
  "Licores",
  "Energizantes",
  "Gaseosas",
  "Aguas",
  "Jugos",
  "Snacks",
  "Cigarrillos",
  "Dulces",
  "Otros",
];

export const MAX_CATEGORIA = 40;

/** Clave para comparar: sin tildes, sin mayúsculas, espacios simples ("Aguardiente  " = "aguardiente"). */
export function claveCategoria(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Limpia lo que escribió el usuario: espacios de más fuera, máximo 40 letras; vacío = sin categoría. */
export function limpiarCategoria(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const limpio = valor.replace(/\s+/g, " ").trim().slice(0, MAX_CATEGORIA).trim();
  return limpio === "" ? null : limpio;
}

/**
 * Si ya existe una categoría igual (aunque cambie mayúsculas o tildes),
 * se reutiliza tal como está escrita, para no tener "Cerveza" y "cerveza" por separado.
 */
export function unificarCategoria(nueva: string | null, existentes: string[]): string | null {
  if (!nueva) return null;
  const clave = claveCategoria(nueva);
  return existentes.find((e) => claveCategoria(e) === clave) ?? nueva;
}

export type CategoriaConteo = { clave: string; nombre: string; cantidad: number };

/**
 * Categorías que existen en una lista de productos, con cuántos tiene cada una.
 * Se juntan las que solo cambian en mayúsculas o tildes; ordenadas de la A a la Z.
 */
export function categoriasDe(productos: { categoria?: string | null }[]): CategoriaConteo[] {
  const mapa = new Map<string, { nombres: Map<string, number>; cantidad: number }>();
  for (const p of productos) {
    const nombre = limpiarCategoria(p.categoria);
    if (!nombre) continue;
    const clave = claveCategoria(nombre);
    const fila = mapa.get(clave) ?? { nombres: new Map<string, number>(), cantidad: 0 };
    fila.cantidad += 1;
    fila.nombres.set(nombre, (fila.nombres.get(nombre) ?? 0) + 1);
    mapa.set(clave, fila);
  }
  return [...mapa.entries()]
    .map(([clave, f]) => ({
      clave,
      // el nombre que más se usó (si empatan, el primero)
      nombre: [...f.nombres.entries()].sort((a, b) => b[1] - a[1])[0][0],
      cantidad: f.cantidad,
    }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** Clave especial de la URL y de los botones para "productos sin categoría". */
export const SIN_CATEGORIA = "__sin";
