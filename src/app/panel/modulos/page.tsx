import { requireSuperAdmin } from "@/lib/super-admin";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import { Card, PageHeader, Empty } from "@/components/ui";
import { ToggleSwitch } from "@/components/toggle-switch";
import { Icon } from "@/components/icons";
import { MODULOS_OPCIONALES, TODOS_LOS_MODULOS, type ModuloId } from "@/lib/modulos-catalogo";
import { toggleModuloBar } from "../actions";

const MODULOS_BASE = [
  { id: "inicio", label: "Inicio" },
  { id: "cuentas", label: "Cuentas" },
] as const;

type BarRow = {
  id: string;
  nombre: string;
  modulos: ModuloId[] | null;
};

export default async function PanelModulosPage() {
  await requireSuperAdmin();

  if (!isAdminClientConfigured) {
    return (
      <>
        <PageHeader title="Módulos" description="Qué tiene contratado cada negocio" />
        <Empty>Falta SUPABASE_SERVICE_ROLE_KEY.</Empty>
      </>
    );
  }

  const admin = createAdminClient();
  const { data: baresData } = await admin
    .from("bares")
    .select("id, nombre, modulos")
    .order("nombre");
  const bares = (baresData ?? []) as BarRow[];

  return (
    <>
      <PageHeader
        title="Módulos"
        description="Inicio y Cuentas siempre están incluidos. Prende o apaga el resto por negocio para armar planes distintos."
      />

      {bares.length === 0 ? (
        <Empty icon="store">Todavía no hay negocios.</Empty>
      ) : (
        <Card title="Qué tiene contratado cada negocio">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11.5px] uppercase tracking-[0.08em] text-ink-3">
                  <th className="sticky left-0 bg-surface pb-3 pr-4 font-semibold">Negocio</th>
                  {MODULOS_BASE.map((m) => (
                    <th key={m.id} className="pb-3 pr-4 text-center font-semibold">
                      {m.label}
                    </th>
                  ))}
                  {MODULOS_OPCIONALES.map((m) => (
                    <th key={m.id} className="pb-3 pr-4 text-center font-semibold">
                      {m.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bares.map((bar) => {
                  const modulos = bar.modulos ?? TODOS_LOS_MODULOS;
                  return (
                    <tr key={bar.id} className="border-b border-line/70 last:border-0">
                      <td className="sticky left-0 bg-surface py-3.5 pr-4 font-semibold text-ink">{bar.nombre}</td>
                      {MODULOS_BASE.map((m) => (
                        <td key={m.id} className="py-3 pr-4 text-center">
                          <span
                            title="Siempre incluido"
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-good/10 text-good"
                          >
                            <Icon name="check" size={12} />
                          </span>
                        </td>
                      ))}
                      {MODULOS_OPCIONALES.map((m) => {
                        const prendido = modulos.includes(m.id);
                        return (
                          <td key={m.id} className="py-3 pr-4 text-center">
                            <form action={toggleModuloBar} className="inline-block">
                              <input type="hidden" name="bar_id" value={bar.id} />
                              <input type="hidden" name="modulo" value={m.id} />
                              <input type="hidden" name="prendido" value={String(prendido)} />
                              <ToggleSwitch checked={prendido} label={`${m.label} · ${bar.nombre}`} />
                            </form>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
