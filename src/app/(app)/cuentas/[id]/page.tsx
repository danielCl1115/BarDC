import { notFound } from "next/navigation";
import { getBarActual } from "@/lib/modulos";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Empty, PageHeader } from "@/components/ui";
import { fmtFecha } from "@/lib/format";
import { ProductGrid } from "./product-grid";
import { CuentaProvider } from "./cuenta-provider";
import { Ticket } from "./ticket";
import { Receipt } from "./receipt";
import { ReabrirCuenta } from "./reabrir-cuenta";
import type { Cuenta, CuentaItem, Producto } from "@/lib/types";

export default async function CuentaDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  // Todo se pide a la vez (un solo viaje a la base en vez de tres seguidos).
  // Los productos solo se usan si la cuenta sigue abierta; pedirlos igual
  // cuesta menos que esperar a saberlo.
  const [{ perfil, barNombre }, { data: cuentaData }, { data: itemsData }, productosRes] =
    await Promise.all([
      getBarActual(),
      supabase.from("cuentas").select("*").eq("id", id).maybeSingle(),
      supabase.from("cuenta_items").select("*").eq("cuenta_id", id).order("created_at"),
      supabase.from("productos").select("id, nombre, precio, stock, categoria").eq("activo", true).order("nombre"),
    ]);

  // Red de seguridad: si la columna de categorías aún no existiera, la venta sigue funcionando sin ellas.
  const productosData = productosRes.error
    ? (
        await supabase
          .from("productos")
          .select("id, nombre, precio, stock")
          .eq("activo", true)
          .order("nombre")
      ).data
    : productosRes.data;

  const cuenta = cuentaData as Cuenta | null;
  if (!cuenta) notFound();

  const abierta = cuenta.estado === "abierta";
  const items = (itemsData ?? []) as CuentaItem[];
  const productos = (abierta ? (productosData ?? []) : []) as Pick<
    Producto,
    "id" | "nombre" | "precio" | "stock" | "categoria"
  >[];

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={cuenta.nombre_cliente}
          description={
            abierta
              ? `Abierta ${fmtFecha(cuenta.abierta_en)}`
              : `Cerrada ${fmtFecha(cuenta.cerrada_en)}`
          }
        >
          <Button href="/cuentas" variant="secondary" icon="arrowLeft">
            Volver
          </Button>
        </PageHeader>
      </div>

      {abierta ? (
        <CuentaProvider items={items}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="order-2 min-w-0 flex-1 lg:order-1">
              <Card title="Toca un producto para agregarlo">
                {productos.length === 0 ? (
                  <Empty>No hay productos activos. Créalos en Productos.</Empty>
                ) : (
                  <ProductGrid cuentaId={id} productos={productos} />
                )}
              </Card>
            </div>
            <div className="order-1 lg:order-2 lg:w-[360px] lg:shrink-0">
              <Ticket cuentaId={id} nombreCliente={cuenta.nombre_cliente} />
            </div>
          </div>
        </CuentaProvider>
      ) : (
        <>
          <Receipt cuenta={cuenta} items={items} barNombre={barNombre} />
          {perfil.rol === "admin" ? (
            <div className="mx-auto mt-4 flex w-full max-w-sm justify-end print:hidden">
              {cuenta.cierre_id ? (
                <p className="text-right text-xs text-ink-3">
                  Esta cuenta ya quedó dentro de un cierre del día y no se puede reabrir.
                </p>
              ) : (
                <ReabrirCuenta cuentaId={id} nombreCliente={cuenta.nombre_cliente} />
              )}
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
