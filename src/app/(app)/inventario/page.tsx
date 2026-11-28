import { requireAdmin } from "@/lib/auth";
import { requireModulo } from "@/lib/modulos";
import { createClient } from "@/lib/supabase/server";
import { Card, Empty, PageHeader, StatTile } from "@/components/ui";
import { StockChart } from "@/components/charts";
import { fmtMoney } from "@/lib/format";
import { Existencias } from "./existencias";
import type { InventarioFila } from "@/lib/types";

export default async function InventarioPage() {
  await requireAdmin();
  await requireModulo("inventario");
  const supabase = await createClient();

  const { data } = await supabase.from("v_inventario").select("*");
  const filas = ((data ?? []) as InventarioFila[]).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const activos = filas.filter((f) => f.activo);

  const valorTotal = filas.reduce((s, f) => s + Number(f.valor_costo), 0);
  const enAlerta = activos.filter((f) => f.alerta);
  const agotados = activos.filter((f) => f.stock <= 0);

  return (
    <>
      <PageHeader
        title="Inventario"
        description="Stock en tiempo real y ajuste por conteo físico"
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Productos" value={filas.length} icon="box" hint={`${activos.length} activos`} />
        <StatTile label="Valor del inventario" value={fmtMoney(valorTotal)} icon="layers" hint="A precio de costo" />
        <StatTile
          label="En alerta de stock"
          value={enAlerta.length}
          tone={enAlerta.length > 0 ? "warn" : "good"}
          hint={enAlerta.length > 0 ? "En o por debajo de su mínimo" : "Todo en orden"}
        />
        <StatTile
          label="Agotados"
          value={agotados.length}
          tone={agotados.length > 0 ? "warn" : "good"}
          icon={agotados.length > 0 ? "alert" : "check"}
          hint={agotados.length > 0 ? "No se pueden vender" : "Ninguno sin stock"}
        />
      </div>

      <Card title="Existencias" description="Busca un producto y ajusta su stock cuando hagas un conteo físico">
        <Existencias filas={filas} />
      </Card>

      <Card title="Stock vs. mínimo" description="Barra clara = mínimo definido">
        {activos.length === 0 ? (
          <Empty icon="chart">No hay productos activos.</Empty>
        ) : (
          <StockChart data={activos} />
        )}
      </Card>
    </>
  );
}
