import Link from "next/link";
import { requirePerfil } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, Empty, PageHeader, Badge } from "@/components/ui";
import { CuentaCard } from "@/components/cuenta-card";
import { Icon } from "@/components/icons";
import { fmtMoney, fmtFecha } from "@/lib/format";
import { metodoLabel, metodoTone } from "@/lib/metodo-pago";
import { NuevaCuenta } from "./nueva-cuenta";
import type { Cuenta } from "@/lib/types";

export default async function CuentasPage() {
  await requirePerfil();
  const supabase = await createClient();

  const [{ data: abiertasData }, { data: cerradasData }] = await Promise.all([
    supabase
      .from("cuentas")
      .select("*")
      .eq("estado", "abierta")
      .order("abierta_en", { ascending: true }),
    supabase
      .from("cuentas")
      .select("*")
      .eq("estado", "cerrada")
      .order("cerrada_en", { ascending: false })
      .limit(15),
  ]);

  const abiertas = (abiertasData ?? []) as Cuenta[];
  const cerradas = (cerradasData ?? []) as Cuenta[];
  const totalAbierto = abiertas.reduce((s, c) => s + Number(c.total), 0);

  return (
    <>
      <PageHeader title="Cuentas" description="Abre una cuenta, agrega productos y cóbrala" />

      <Card>
        <NuevaCuenta />
      </Card>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-[17px] font-semibold tracking-tight text-ink">Abiertas</h2>
            <Badge tone={abiertas.length > 0 ? "brand" : "neutral"}>{abiertas.length}</Badge>
          </div>
          {abiertas.length > 0 ? (
            <span className="text-[13px] text-ink-3">
              Por cobrar: <span className="num font-semibold text-ink">{fmtMoney(totalAbierto)}</span>
            </span>
          ) : null}
        </div>
        {abiertas.length === 0 ? (
          <Empty icon="receipt">No hay cuentas abiertas. Escribe un nombre arriba para abrir la primera.</Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {abiertas.map((c) => (
              <CuentaCard key={c.id} c={c} />
            ))}
          </div>
        )}
      </section>

      <Card title="Cerradas recientemente" description="Las últimas cuentas cobradas">
        {cerradas.length === 0 ? (
          <Empty icon="check">Aún no has cerrado ninguna cuenta.</Empty>
        ) : (
          <ul className="-my-1 divide-y divide-line/70">
            {cerradas.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/cuentas/${c.id}`}
                  className="group -mx-3 flex items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-plane"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-plane font-display text-sm font-bold text-ink-2 ring-1 ring-inset ring-line">
                    {c.nombre_cliente.trim().charAt(0).toUpperCase() || "?"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-ink">{c.nombre_cliente}</div>
                    <div className="mt-0.5 text-xs text-ink-3">{fmtFecha(c.cerrada_en)}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row-reverse sm:items-center sm:gap-4">
                    <div className="num text-right font-display text-[15px] font-bold tracking-tight text-ink sm:w-28">
                      {fmtMoney(c.total)}
                    </div>
                    <Badge tone={metodoTone(c.metodo_pago)}>{metodoLabel(c.metodo_pago)}</Badge>
                  </div>
                  <Icon name="chevronRight" size={16} className="text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
