import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";

/** Encabezado de página: título grande, descripción y acciones a la derecha. */
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight text-ink sm:text-[32px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-[15px] leading-snug text-ink-2">{description}</p>
        ) : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

export function Card({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-line/80 bg-surface p-5 shadow-card sm:p-6 ${className}`}
    >
      {title ? (
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[16px] font-semibold tracking-tight text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-[13px] leading-snug text-ink-3">{description}</p>
            ) : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Botones
// ---------------------------------------------------------------------------
type Variante = "primary" | "secondary" | "danger" | "ghost";

/** Colores de cada estilo de botón (sin forma ni tamaño; úsalos con btn()). */
export const buttonVariants: Record<Variante, string> = {
  primary:
    "bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_1px_2px_rgb(8_145_178/0.4),0_8px_18px_-8px_rgb(8_145_178/0.6)] hover:from-brand-600 hover:to-brand-700",
  secondary:
    "border border-line bg-surface text-ink shadow-xs hover:border-baseline hover:bg-plane",
  danger:
    "bg-gradient-to-b from-[#d6204a] to-crit text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_8px_18px_-8px_rgb(190_18_60/0.6)] hover:from-crit hover:to-[#9f0f2e]",
  ghost: "text-ink-2 hover:bg-ink/5 hover:text-ink",
};

const botonBase =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-semibold transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100";

/** Clases completas de un botón. Un solo lugar para que todos se vean iguales. */
export function btn(variante: Variante = "primary", tamano: "md" | "sm" = "md"): string {
  const t = tamano === "sm" ? "px-3 py-1.5 text-[13px]" : "px-4 py-2.5 text-sm";
  return `${botonBase} ${t} ${buttonVariants[variante]}`;
}

/** Botón de navegación (no envía formulario). Mismo look que SubmitButton. */
export function Button({
  href,
  children,
  variant = "primary",
  icon,
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: Variante;
  icon?: IconName;
  className?: string;
}) {
  return (
    <Link href={href} className={`${btn(variant)} ${className}`}>
      {icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Chips / filtros
// ---------------------------------------------------------------------------
/** Píldora de filtro (periodos, categorías...). */
export function chip(activo: boolean): string {
  return `inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-all duration-150 active:scale-[0.97] ${
    activo
      ? "border-brand-600 bg-brand-600 text-white shadow-[0_4px_12px_-4px_rgb(14_116_144/0.55)]"
      : "border-line bg-surface text-ink-2 hover:border-baseline hover:bg-plane hover:text-ink"
  }`;
}

// ---------------------------------------------------------------------------
// KPIs
// ---------------------------------------------------------------------------
const STAT_TONES: Record<string, string> = {
  brand: "bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100",
  good: "bg-good/10 text-good ring-1 ring-inset ring-good/15",
  warn: "bg-warn/10 text-warn ring-1 ring-inset ring-warn/20",
};

const STAT_DEFAULT_ICON: Record<string, IconName> = {
  brand: "trend",
  good: "check",
  warn: "alert",
};

/** Tarjeta KPI: etiqueta + valor grande + icono. */
export function StatTile({
  label,
  value,
  hint,
  tone = "brand",
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "brand" | "good" | "warn";
  icon?: IconName;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-line/80 bg-surface p-4 shadow-card sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12.5px] font-medium leading-snug text-ink-2 sm:text-[13px]">{label}</span>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-9 sm:w-9 ${STAT_TONES[tone]}`}>
          <Icon name={icon ?? STAT_DEFAULT_ICON[tone]} size={16} />
        </span>
      </div>
      <div className="num mt-2.5 font-display text-[22px] font-bold leading-none tracking-tight text-ink sm:mt-3 sm:text-[30px]">
        {value}
      </div>
      {hint ? <div className="mt-2 text-[11.5px] leading-snug text-ink-3 sm:mt-2.5 sm:text-xs">{hint}</div> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Formularios
// ---------------------------------------------------------------------------
export function Field({
  label,
  children,
  hint,
  className = "",
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-xs leading-snug text-ink-3">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "w-full rounded-[10px] border border-line bg-surface px-3.5 py-2.5 text-sm text-ink shadow-xs outline-none transition placeholder:text-ink-3/70 hover:border-baseline focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15";

/**
 * Modal centrado sobre <dialog> nativo: sin librerías, con backdrop y foco
 * atrapado gratis. `open` lo controla el padre con un ref a <dialog>.
 */
export function Modal({
  dialogRef,
  title,
  onClose,
  children,
  size = "md",
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "md" | "lg";
}) {
  return (
    <dialog
      ref={dialogRef}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      onClose={onClose}
      className={`m-auto w-[calc(100%-2rem)] ${size === "lg" ? "max-w-xl" : "max-w-md"} rounded-2xl border border-line bg-surface p-0 text-ink shadow-pop backdrop:bg-night/55 [&::backdrop]:backdrop-blur-[3px]`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
        <h3 className="font-display text-[17px] font-semibold tracking-tight text-ink">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          title="Cerrar"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-plane hover:text-ink"
        >
          <Icon name="close" size={17} />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// Estados vacíos, etiquetas y carga
// ---------------------------------------------------------------------------
export function Empty({ children, icon = "info" }: { children: ReactNode; icon?: IconName }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-plane/60 px-6 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink-3 shadow-xs ring-1 ring-line">
        <Icon name={icon} size={20} />
      </span>
      <p className="max-w-sm text-sm leading-relaxed text-ink-3">{children}</p>
    </div>
  );
}

const BADGE_TONES: Record<string, string> = {
  neutral: "bg-ink/6 text-ink-2",
  good: "bg-good/10 text-good",
  warn: "bg-warn/12 text-warn",
  crit: "bg-crit/10 text-crit",
  brand: "bg-brand-50 text-brand-700",
};

const BADGE_DOT: Record<string, string> = {
  neutral: "bg-ink-3",
  good: "bg-good",
  warn: "bg-warn",
  crit: "bg-crit",
  brand: "bg-brand-500",
};

/** Etiqueta de estado. Nunca depende solo del color: siempre lleva texto. */
export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "good" | "warn" | "crit" | "brand";
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE_TONES[tone]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${BADGE_DOT[tone]}`} />
      {children}
    </span>
  );
}

/** Bloque gris que "respira" mientras carga algo. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-shimmer rounded-lg bg-[linear-gradient(90deg,#eceff5_25%,#f7f9fc_37%,#eceff5_63%)] bg-[length:200%_100%] ${className}`}
    />
  );
}
