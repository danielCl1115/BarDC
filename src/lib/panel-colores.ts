/** Un color estable por negocio (según su orden), para que cada uno se reconozca en todos los gráficos. */
export const COLORES_NEGOCIO = [
  "#0891b2", // cian
  "#7c3aed", // violeta
  "#d97706", // ámbar
  "#db2777", // rosa
  "#0d9488", // verde azulado
  "#4f46e5", // índigo
  "#65a30d", // lima
  "#dc2626", // rojo
];

export const colorNegocio = (i: number) => COLORES_NEGOCIO[i % COLORES_NEGOCIO.length];
