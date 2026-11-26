import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { requireModulo } from "@/lib/modulos";
import { createClient } from "@/lib/supabase/server";
import { Card, Empty, PageHeader, Badge, StatTile } from "@/components/ui";
import { ToggleSwitch } from "@/components/toggle-switch";
import { StockGlass } from "@/components/stock-glass";
import { fmtMoney } from "@/lib/format";
import { NuevoProducto, EditarProducto, EliminarProducto, AsignarCategoria, SeleccionarTodos } from "./forms";
import {
  CATEGORIAS_SUGERIDAS,
  SIN_CATEGORIA,
  categoriasDe,
  claveCategoria,
  limpiarCategoria,
} from "@/lib/categorias";
import { toggleActivo } from "./actions";
import type { Producto } from "@/lib/types";

const chip = (activo: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors ${
    activo
      ? "border-brand-500 bg-brand-500 text-white"
      : "border-ink/15 bg-surface text-ink-2 hover:bg-plane"
  }`;

export default async function ProductosPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string }>;
}) {
  await requireAdmin();
  await requireModulo("productos");
  const sp = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from("productos")
    .select("*")
    .order("nombre");
  const todos = (data ?? []) as Producto[];

  // Categorías que ya usa el negocio y filtro elegido (?categoria=...)
  const categorias = categoriasDe(todos);
  const sinCategoria = todos.filter((p) => !limpiarCategoria(p.categoria)).length;
  const filtro =
    sp.categoria === SIN_CATEGORIA
      ? SIN_CATEGORIA
      : categorias.find((c) => c.clave === claveCategoria(sp.categoria ?? ""))?.clave ?? null;
  const productos =
    filtro === null
      ? todos
      : filtro === SIN_CATEGORIA
        ? todos.filter((p) => !limpiarCategoria(p.categoria))
        : todos.filter((p) => claveCategoria(p.categoria ?? "") === filtro);

  // Opciones al escribir una categoría: las del negocio primero, luego las sugeridas
  const opcionesCategoria = [
    ...categorias.map((c) => c.nombre),
    ...CATEGORIAS_SUGERIDAS.filter((n) => !categorias.some((c) => c.clave === claveCategoria(n))),
  ];

  const activos = todos.filter((p) => p.activo);
  const enAlerta = activos.filter((p) => p.stock <= p.stock_minimo);
  const valorInventario = todos.reduce((s, p) => s + p.stock * p.costo, 0);

  return (
    <>
      <PageHeader
        title="Productos"
        description="Catálogo con costo, precio y stock mínimo"
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Productos" value={todos.length} icon="box" />
        <StatTile label="Valor del inventario (costo)" value={fmtMoney(valorInventario)} />
        <StatTile
          label="En alerta de stock"
          value={enAlerta.length}
          tone={enAlerta.length > 0 ? "warn" : "good"}
        />
      </div>

      <datalist id="categorias-lista">
        {opcionesCategoria.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <Card title="Nuevo producto">
        <NuevoProducto />
      </Card>

      <Card
        title="Catálogo"
        action={
          <Badge tone={productos.length > 0 ? "brand" : "neutral"}>
            {productos.length}
          </Badge>
        }
      >
        {todos.length > 0 ? (
          <div className="mb-4 flex flex-wrap gap-2">
            <Link href="/productos" className={chip(filtro === null)}>
              Todas ({todos.length})
            </Link>
            {categorias.map((c) => (
              <Link key={c.clave} href={`/productos?categoria=${encodeURIComponent(c.nombre)}`} className={chip(filtro === c.clave)}>
                {c.nombre} ({c.cantidad})
              </Link>
            ))}
            {sinCategoria > 0 ? (
              <Link href={`/productos?categoria=${SIN_CATEGORIA}`} className={chip(filtro === SIN_CATEGORIA)}>
                Sin categoría ({sinCategoria})
              </Link>
            ) : null}
          </div>
        ) : null}

        {todos.length > 0 ? <AsignarCategoria /> : null}

        {todos.length === 0 ? (
          <Empty>Todavía no hay productos.</Empty>
        ) : productos.length === 0 ? (
          <Empty>No hay productos en esta categoría.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <colgroup>
                <col className="w-10" />
                <col />
                <col className="w-36" />
                <col className="w-24" />
                <col className="w-24" />
                <col className="w-16" />
                <col className="w-16" />
                <col className="w-32" />
                <col className="w-28" />
                <col className="w-20" />
              </colgroup>
              <thead>
                <tr className="text-left text-ink-3">
                  <th className="pb-2 pr-2 font-medium">
                    <SeleccionarTodos />
                  </th>
                  <th className="pb-2 pr-4 font-medium">Nombre</th>
                  <th className="pb-2 pr-4 font-medium">Categoría</th>
                  <th className="pb-2 pr-4 text-right font-medium">Costo</th>
                  <th className="pb-2 pr-4 text-right font-medium">Precio</th>
                  <th className="pb-2 pr-4 text-right font-medium">Stock</th>
                  <th className="pb-2 pr-4 text-right font-medium">Mínimo</th>
                  <th className="pb-2 pr-4 font-medium">Estado</th>
                  <th className="pb-2 pr-4 font-medium">Activo</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody>
                {productos.map((p) => (
                  <tr key={p.id} className="border-t border-ink/6 align-top">
                    <td className="py-3 pr-2">
                      <input
                        type="checkbox"
                        name="ids"
                        value={p.id}
                        form="form-categoria"
                        aria-label={`Marcar ${p.nombre}`}
                        className="h-4 w-4 cursor-pointer accent-brand-500"
                      />
                    </td>
                    <td className="truncate py-3 pr-4 font-medium text-ink">
                      {p.nombre}
                    </td>
                    <td className="py-3 pr-4">
                      {limpiarCategoria(p.categoria) ? (
                        <Badge tone="brand">{limpiarCategoria(p.categoria)}</Badge>
                      ) : (
                        <span className="text-xs text-ink-3">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(p.costo)}</td>
                    <td className="py-3 pr-4 text-right">{fmtMoney(p.precio)}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center justify-end gap-2">
                        <StockGlass stock={p.stock} minimo={p.stock_minimo} />
                        <span>{p.stock}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right">{p.stock_minimo}</td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      {p.stock <= p.stock_minimo ? (
                        <Badge tone="warn">Stock bajo</Badge>
                      ) : (
                        <Badge tone="good">OK</Badge>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <form action={toggleActivo} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="activo" value={String(p.activo)} />
                        <ToggleSwitch
                          checked={p.activo}
                          label={p.activo ? "Desactivar" : "Activar"}
                        />
                        <span className={p.activo ? "text-ink-2" : "text-ink-3"}>
                          {p.activo ? "Activo" : "Inactivo"}
                        </span>
                      </form>
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-0.5">
                        <EditarProducto producto={p} />
                        <EliminarProducto producto={p} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
