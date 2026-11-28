import { requireAdmin } from "@/lib/auth";
import { requireModulo } from "@/lib/modulos";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatTile } from "@/components/ui";
import { fmtMoney } from "@/lib/format";
import { CATEGORIAS_SUGERIDAS, categoriasDe, claveCategoria } from "@/lib/categorias";
import { NuevoProducto } from "./forms";
import { Catalogo } from "./catalogo";
import type { Producto } from "@/lib/types";

export default async function ProductosPage() {
  await requireAdmin();
  await requireModulo("productos");
  const supabase = await createClient();

  const { data } = await supabase.from("productos").select("*").order("nombre");
  const todos = (data ?? []) as Producto[];

  const activos = todos.filter((p) => p.activo);
  const enAlerta = activos.filter((p) => p.stock <= p.stock_minimo);
  const valorCosto = todos.reduce((s, p) => s + p.stock * p.costo, 0);
  const valorVenta = todos.reduce((s, p) => s + p.stock * p.precio, 0);

  // Categorías que ya usa el negocio; si no hay ninguna, se sugieren las más comunes
  const categorias = categoriasDe(todos);
  const opciones = categorias.length > 0 ? categorias.map((c) => c.nombre) : CATEGORIAS_SUGERIDAS.slice(0, 8);
  // Para autocompletar al escribir: las del negocio primero y luego las sugeridas
  const autocompletar = [
    ...categorias.map((c) => c.nombre),
    ...CATEGORIAS_SUGERIDAS.filter((n) => !categorias.some((c) => c.clave === claveCategoria(n))),
  ];

  return (
    <>
      <PageHeader title="Productos" description="Tu catálogo: precios, costos, stock y categorías">
        <NuevoProducto categorias={opciones} />
      </PageHeader>

      <datalist id="categorias-lista">
        {autocompletar.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile
          label="Productos activos"
          value={activos.length}
          icon="box"
          hint={todos.length !== activos.length ? `${todos.length} en total` : "En el catálogo"}
        />
        <StatTile
          label="Inventario a costo"
          value={fmtMoney(valorCosto)}
          icon="layers"
          hint={`A precio de venta: ${fmtMoney(valorVenta)}`}
        />
        <StatTile
          label="En alerta de stock"
          value={enAlerta.length}
          tone={enAlerta.length > 0 ? "warn" : "good"}
          hint={enAlerta.length > 0 ? "En o por debajo de su mínimo" : "Todo con stock suficiente"}
        />
        <StatTile
          label="Categorías"
          value={categorias.length}
          icon="tag"
          hint={categorias.length > 0 ? "Para encontrar productos más rápido" : "Aún no usas categorías"}
        />
      </div>

      <Catalogo productos={todos} opciones={opciones} />
    </>
  );
}
