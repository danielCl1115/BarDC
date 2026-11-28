/**
 * Indicador de stock: la cantidad y una barra fina que se llena según qué tan
 * lejos está el stock de su mínimo (3× el mínimo = barra llena). Una marca
 * vertical señala dónde está el mínimo.
 *   - Normal: cian de la marca.
 *   - Stock bajo (en o por debajo del mínimo): ámbar.
 *   - Agotado: barra vacía y la cantidad en rojo.
 * Sirve para cualquier producto (no solo bebidas).
 */
const TONOS = {
  ok: { relleno: "from-brand-400 to-brand-500", cifra: "text-ink", etiqueta: "" },
  bajo: { relleno: "from-amber-300 to-amber-500", cifra: "text-warn", etiqueta: "Stock bajo" },
  agotado: { relleno: "", cifra: "text-crit", etiqueta: "Agotado" },
} as const;

export function StockMeter({
  stock,
  minimo,
  className = "",
}: {
  stock: number;
  minimo: number;
  className?: string;
}) {
  const estado = stock <= 0 ? "agotado" : stock <= minimo ? "bajo" : "ok";
  const t = TONOS[estado];

  const tope = Math.max(minimo * 3, minimo + 1, 1);
  const ratio = stock <= 0 ? 0 : Math.min(1, Math.max(0.05, stock / tope)); // con algo de stock siempre se ve un trazo
  const marca = Math.min(100, (minimo / tope) * 100);

  return (
    <div
      role="meter"
      aria-label="Nivel de stock"
      aria-valuenow={stock}
      aria-valuemin={0}
      aria-valuemax={tope}
      className={`w-full min-w-[6.5rem] max-w-[9.5rem] ${className}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className={`num text-[15px] font-semibold leading-none ${t.cifra}`}>{stock}</span>
        <span className="text-[11px] leading-none text-ink-3">
          {t.etiqueta ? <span className={`mr-1.5 font-semibold ${t.cifra}`}>{t.etiqueta}</span> : null}
          mín. {minimo}
        </span>
      </div>

      <div className="relative mt-2 h-1.5">
        <div className="absolute inset-0 overflow-hidden rounded-full bg-ink/[0.07]">
          {ratio > 0 ? (
            <div
              className={`h-full rounded-full bg-gradient-to-r ${t.relleno} transition-[width] duration-500`}
              style={{ width: `${ratio * 100}%` }}
            />
          ) : null}
        </div>
        {minimo > 0 ? (
          <span
            title={`Mínimo: ${minimo}`}
            className="absolute -top-[3px] h-[12px] w-px rounded-full bg-ink/30"
            style={{ left: `${marca}%` }}
          />
        ) : null}
      </div>
    </div>
  );
}
