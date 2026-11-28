import Link from "next/link";
import type { ReactNode } from "react";
import { Field, btn, chip, inputClass } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { PERIODOS, type Periodo } from "@/lib/periodos";
import { variacion } from "@/lib/panel-calculos";

/** Arma "?a=1&b=2" ignorando lo vacío. */
export function qs(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** Chips de periodo (Hoy, 7 días, 30 días...) + fechas personalizadas. Conserva `extra` en el enlace. */
export function PeriodoChips({
  base,
  periodo,
  desde,
  hasta,
  extra = {},
  rangoTexto,
}: {
  base: string;
  periodo: Periodo;
  desde: string;
  hasta: string;
  extra?: Record<string, string | undefined>;
  rangoTexto: string;
}) {
  return (
    <div className="rounded-2xl border border-line/80 bg-surface p-4 shadow-card sm:p-5">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
        {PERIODOS.map((p) => (
          <Link
            key={p.valor}
            href={`${base}${qs({ ...extra, periodo: p.valor })}`}
            className={`${chip(periodo === p.valor)} shrink-0`}
          >
            {p.etiqueta}
          </Link>
        ))}
      </div>

      {periodo === "personalizado" ? (
        <form method="get" className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
          <input type="hidden" name="periodo" value="personalizado" />
          {Object.entries(extra).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
          <Field label="Desde">
            <input type="date" name="desde" defaultValue={desde} className={inputClass} />
          </Field>
          <Field label="Hasta">
            <input type="date" name="hasta" defaultValue={hasta} className={inputClass} />
          </Field>
          <button type="submit" className={btn("primary")}>
            Aplicar
          </button>
        </form>
      ) : (
        <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-ink-3">
          <Icon name="calendar" size={14} />
          {rangoTexto}
        </p>
      )}
    </div>
  );
}

/** Cambio contra el periodo anterior: ▲ verde si mejora, ▼ rojo si baja. Siempre con texto. */
export function Delta({
  actual,
  anterior,
  className = "",
}: {
  actual: number;
  anterior: number;
  className?: string;
}) {
  const v = variacion(actual, anterior);
  if (v === null) {
    return (
      <span className={`text-[12px] font-medium text-ink-3 ${className}`}>
        {actual > 0 ? "Sin datos antes" : "Sin movimiento"}
      </span>
    );
  }
  const sube = v > 0.05;
  const baja = v < -0.05;
  const tono = sube ? "text-good" : baja ? "text-crit" : "text-ink-3";
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] font-semibold ${tono} ${className}`}>
      <span aria-hidden="true">{sube ? "▲" : baja ? "▼" : "•"}</span>
      {Math.abs(v).toLocaleString("es-CO", { maximumFractionDigits: 0 })} %
      <span className="font-normal text-ink-3">vs. anterior</span>
    </span>
  );
}

/** Tarjeta de una métrica grande: título, cifra, y debajo (opcional) la comparación. */
export function Kpi({
  label,
  value,
  icon,
  children,
  destacado = false,
}: {
  label: string;
  value: ReactNode;
  icon: IconName;
  children?: ReactNode;
  destacado?: boolean;
}) {
  return (
    <div
      className={`@container min-w-0 rounded-2xl border p-4 shadow-card sm:p-5 ${
        destacado ? "border-transparent bg-night text-white" : "border-line/80 bg-surface"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={`text-[12.5px] font-medium leading-snug sm:text-[13px] ${destacado ? "text-white/65" : "text-ink-2"}`}>
          {label}
        </span>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
            destacado ? "bg-white/10 text-brand-300" : "bg-brand-50 text-brand-600"
          }`}
        >
          <Icon name={icon} size={16} />
        </span>
      </div>
      <div className={`num mt-2.5 whitespace-nowrap font-display text-[clamp(16px,12cqw,28px)] font-bold leading-none tracking-tight ${destacado ? "text-white" : "text-ink"}`}>
        {value}
      </div>
      {children ? <div className="mt-2.5 min-h-4">{children}</div> : null}
    </div>
  );
}

/** Barra horizontal repartida (p. ej. efectivo vs transferencia) con leyenda. */
export function BarraReparto({
  partes,
}: {
  partes: { nombre: string; valor: number; color: string; texto: string }[];
}) {
  const total = partes.reduce((s, p) => s + p.valor, 0);
  if (total <= 0) return <p className="text-[13px] text-ink-3">Sin ventas en este periodo.</p>;
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-plane" role="img" aria-label="Reparto">
        {partes.map((p) =>
          p.valor > 0 ? (
            <div key={p.nombre} style={{ width: `${(p.valor / total) * 100}%`, background: p.color }} />
          ) : null,
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {partes.map((p) => (
          <div key={p.nombre}>
            <div className="flex items-center gap-1.5 text-[12.5px] text-ink-2">
              <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
              {p.nombre} · {Math.round((p.valor / total) * 100)} %
            </div>
            <div className="num font-display text-[17px] font-bold text-ink">{p.texto}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
