import Link from "next/link";
import { Icon } from "@/components/icons";
import { fmtHace, fmtMoney } from "@/lib/format";
import type { Cuenta } from "@/lib/types";

/** Tarjeta de una cuenta abierta: quién es, cuánto lleva y hace cuánto se abrió. */
export function CuentaCard({ c }: { c: Pick<Cuenta, "id" | "nombre_cliente" | "total" | "abierta_en"> }) {
  return (
    <Link
      href={`/cuentas/${c.id}`}
      className="group flex items-center gap-4 rounded-2xl border border-line/80 bg-surface p-4 shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_12px_32px_-14px_rgb(8_145_178/0.35)]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 font-display text-base font-bold text-brand-700 ring-1 ring-inset ring-brand-100">
        {c.nombre_cliente.trim().charAt(0).toUpperCase() || "?"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold text-ink">{c.nombre_cliente}</div>
        <div className="mt-0.5 text-xs text-ink-3">{fmtHace(c.abierta_en)}</div>
      </div>
      <div className="num font-display text-lg font-bold tracking-tight text-ink">{fmtMoney(c.total)}</div>
      <Icon name="chevronRight" size={18} className="text-ink-3 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
