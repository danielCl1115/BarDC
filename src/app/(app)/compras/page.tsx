import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { requireModulo } from "@/lib/modulos";
import { createClient } from "@/lib/supabase/server";
import { Card, Empty, PageHeader, StatTile, Field, inputClass, btn, chip } from "@/components/ui";
import { Icon } from "@/components/icons";
import { fmtMoney, fmtFecha, fmtDiaYMD, fmtCantidad } from "@/lib/format";
import { hoyYMD, diasEntre, sumarDias, inicioDiaUTC } from "@/lib/tz";
import { PERIODOS, MAX_DIAS_EXPORTAR, type Periodo, calcularRango } from "@/lib/periodos";
import { CompraForm } from "./compra-form";
import type { Compra, Producto } from "@/lib/types";

function qs(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export default async function ComprasPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; desde?: string; hasta?: string }>;
}) {
  await requireAdmin();
  await requireModulo("compras");
  const sp = await searchParams;
  const supabase = await createClient();

  const periodo: Periodo = PERIODOS.some((p) => p.valor === sp.periodo)
    ? (sp.periodo as Periodo)
    : "mes";
  const hoy = hoyYMD();
  const { desde, hasta } = calcularRango(periodo, hoy, sp.desde, sp.hasta);
  const dias = diasEntre(desde, hasta);
  const puedeExportar = dias <= MAX_DIAS_EXPORTAR;
  const rangoTexto = desde === hasta ? fmtDiaYMD(desde) : `${fmtDiaYMD(desde)} – ${fmtDiaYMD(hasta)}`;

  const [{ data: productosData }, { data: comprasData }] = await Promise.all([
    supabase
      .from("productos")
      .select("id, nombre, costo")
      .eq("activo", true)
      .order("nombre"),
    supabase
      .from("compras")
      .select("*")
      .gte("created_at", inicioDiaUTC(desde).toISOString())
      .lt("created_at", inicioDiaUTC(sumarDias(hasta, 1)).toISOString())
      .order("created_at", { ascending: false })
      .limit(2000),
  ]);

  const productos = (productosData ?? []) as Pick<
    Producto,
    "id" | "nombre" | "costo"
  >[];
  const compras = (comprasData ?? []) as Compra[];
  const totalPeriodo = compras.reduce((s, c) => s + Number(c.total), 0);

  // Para que ninguna fila se vea vacía cuando proveedor y nota quedan en blanco:
  // siempre mostramos qué productos trajo esa compra.
  const idsCompras = compras.map((c) => c.id);
  const [{ data: itemsData }, { data: todosProductosData }] = await Promise.all([
    idsCompras.length > 0
      ? supabase
          .from("compra_items")
          .select("compra_id, producto_id, cantidad")
          .in("compra_id", idsCompras)
      : Promise.resolve({ data: [] as { compra_id: string; producto_id: string; cantidad: number }[] }),
    supabase.from("productos").select("id, nombre"),
  ]);
  const nombrePorProducto = new Map(
    (todosProductosData ?? []).map((p) => [p.id as string, p.nombre as string]),
  );
  const productosPorCompra = new Map<string, string[]>();
  for (const it of itemsData ?? []) {
    const nombre = nombrePorProducto.get(it.producto_id) ?? "Producto eliminado";
    const arr = productosPorCompra.get(it.compra_id) ?? [];
    arr.push(`${nombre} ×${fmtCantidad(it.cantidad)}`);
    productosPorCompra.set(it.compra_id, arr);
  }

  return (
    <>
      <PageHeader
        title="Compras"
        description="Registrar entradas de inventario. Suma stock y actualiza el costo."
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatTile label="Compras del periodo" value={compras.length} icon="truck" hint={rangoTexto} />
        <StatTile label="Invertido en el periodo" value={fmtMoney(totalPeriodo)} icon="trend" hint="Suma de las compras" />
      </div>

      <Card title="Nueva compra" description="Suma el stock de los productos y actualiza su costo">
        {productos.length === 0 ? (
          <Empty icon="box">Primero crea productos en la pantalla de Productos.</Empty>
        ) : (
          <CompraForm productos={productos} />
        )}
      </Card>

      <Card title="Filtros">
        <div className="flex flex-wrap gap-2">
          {PERIODOS.map((p) => (
            <Link key={p.valor} href={`/compras${qs({ periodo: p.valor })}`} className={chip(periodo === p.valor)}>
              {p.etiqueta}
            </Link>
          ))}
        </div>

        {periodo === "personalizado" ? (
          <form method="get" className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
            <input type="hidden" name="periodo" value="personalizado" />
            <Field label="Desde">
              <input type="date" name="desde" defaultValue={desde} className={inputClass} />
            </Field>
            <Field label="Hasta">
              <input type="date" name="hasta" defaultValue={hasta} className={inputClass} />
            </Field>
            <button
              type="submit"
              className={btn("primary")}
            >
              Aplicar
            </button>
          </form>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-end border-t border-line pt-4">
          {puedeExportar ? (
            <a
              href={`/compras/exportar${qs({ periodo, desde, hasta })}`}
              className={btn("secondary")}
            >
              <Icon name="download" size={16} />
              Exportar a Excel
            </a>
          ) : (
            <span className="text-xs text-ink-3">
              Para exportar, elige un periodo de máximo {MAX_DIAS_EXPORTAR} días.
            </span>
          )}
        </div>
      </Card>

      <Card title="Compras" description={`Periodo: ${rangoTexto}`}>
        {compras.length === 0 ? (
          <Empty icon="truck">No hay compras registradas en este periodo.</Empty>
        ) : (
          <ul className="-my-1 divide-y divide-line/70">
            {compras.map((c) => (
              <li key={c.id} className="flex items-start gap-4 py-4">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                  <Icon name="truck" size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="font-semibold text-ink">{c.proveedor ?? "Sin proveedor"}</span>
                    <span className="text-xs text-ink-3">{fmtFecha(c.created_at)}</span>
                  </div>
                  <div className="mt-1 text-[13px] leading-snug text-ink-2">
                    {(productosPorCompra.get(c.id) ?? []).join(", ") || "—"}
                  </div>
                  {c.nota ? <div className="mt-0.5 text-xs text-ink-3">{c.nota}</div> : null}
                </div>
                <div className="num shrink-0 font-display text-[16px] font-bold tracking-tight text-ink">
                  {fmtMoney(c.total)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
