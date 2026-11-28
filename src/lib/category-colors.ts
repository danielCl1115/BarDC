/**
 * Color por categoría (Cervezas, Snacks...): ayuda a reconocerlas de un
 * vistazo en Productos y en la pantalla de cuentas. Determinístico: la misma
 * categoría siempre sale del mismo color. Las clases van completas para que
 * Tailwind las encuentre.
 */
const PALETA = [
  { dot: "bg-blue-500", soft: "bg-blue-50 text-blue-800 border-blue-200" },
  { dot: "bg-orange-500", soft: "bg-orange-50 text-orange-800 border-orange-200" },
  { dot: "bg-teal-500", soft: "bg-teal-50 text-teal-800 border-teal-200" },
  { dot: "bg-amber-500", soft: "bg-amber-50 text-amber-800 border-amber-200" },
  { dot: "bg-pink-500", soft: "bg-pink-50 text-pink-800 border-pink-200" },
  { dot: "bg-emerald-500", soft: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  { dot: "bg-violet-500", soft: "bg-violet-50 text-violet-800 border-violet-200" },
  { dot: "bg-rose-500", soft: "bg-rose-50 text-rose-800 border-rose-200" },
] as const;

/** `clave` es la clave normalizada de la categoría (ver claveCategoria). */
export function colorCategoria(clave: string) {
  let h = 0;
  for (let i = 0; i < clave.length; i++) h = (h * 31 + clave.charCodeAt(i)) >>> 0;
  return PALETA[h % PALETA.length];
}
