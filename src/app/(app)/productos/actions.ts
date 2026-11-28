"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { mensajeDeError, type ActionState } from "@/lib/action";
import { parsearPesos } from "@/lib/numero";
import { limpiarCategoria, unificarCategoria } from "@/lib/categorias";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const productoSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio").max(120),
  costo: z.preprocess(parsearPesos, z.number().min(0, "El costo no puede ser negativo")),
  precio: z.preprocess(parsearPesos, z.number().min(0, "El precio no puede ser negativo")),
  stock: z.coerce.number().min(0, "El stock no puede ser negativo"),
  stock_minimo: z.coerce.number().min(0, "El mínimo no puede ser negativo"),
});

/** Categorías que ya usa el negocio (para reutilizar la misma escritura: "Cervezas", no "cervezas"). */
async function categoriasExistentes(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string[]> {
  const { data } = await supabase.from("productos").select("categoria").not("categoria", "is", null);
  return [...new Set((data ?? []).map((f) => String((f as { categoria: string }).categoria)))];
}

export async function crearProducto(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const perfil = await requireAdmin();

  const parsed = productoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const categoria = unificarCategoria(
    limpiarCategoria(formData.get("categoria")),
    await categoriasExistentes(supabase),
  );
  const { error } = await supabase
    .from("productos")
    .insert({ ...parsed.data, categoria, bar_id: perfil.bar_id });
  if (error) {
    return {
      error:
        error.code === "23505"
          ? "Ya existe un producto con ese nombre."
          : mensajeDeError(error),
    };
  }

  revalidatePath("/productos");
  return { ok: true };
}

export async function actualizarProducto(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Falta el producto." };

  const parsed = productoSchema
    .omit({ stock: true })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  // Si el formulario no trae la categoría (una pantalla abierta de antes de este cambio), no se toca la que ya tiene.
  const cambios: Record<string, unknown> = { ...parsed.data };
  if (formData.has("categoria")) {
    cambios.categoria = unificarCategoria(
      limpiarCategoria(formData.get("categoria")),
      await categoriasExistentes(supabase),
    );
  }
  const { error } = await supabase.from("productos").update(cambios).eq("id", id);
  if (error) return { error: mensajeDeError(error) };

  revalidatePath("/productos");
  return { ok: true };
}

/** Pone (o quita) la categoría de varios productos a la vez: los que se marcaron en la lista. */
export async function asignarCategoria(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const ids = [...new Set(formData.getAll("ids").map(String))].filter((id) => UUID_RE.test(id));
  if (ids.length === 0) return { error: "Marca al menos un producto de la lista." };
  if (ids.length > 500) return { error: "Son demasiados productos a la vez (máximo 500)." };

  const quitar = String(formData.get("accion") ?? "") === "quitar";
  const supabase = await createClient();
  let categoria: string | null = null;
  if (!quitar) {
    // La categoría llega de un botón de sugerencia ("categoria") o de lo que se escribió ("nueva")
    categoria = unificarCategoria(
      limpiarCategoria(formData.get("categoria") ?? formData.get("nueva")),
      await categoriasExistentes(supabase),
    );
    if (!categoria) return { error: "Escribe o elige la categoría." };
  }

  const { error } = await supabase.from("productos").update({ categoria }).in("id", ids);
  if (error) return { error: mensajeDeError(error) };

  revalidatePath("/productos");
  return { ok: true };
}

export async function eliminarProducto(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Falta el producto." };

  const supabase = await createClient();
  const { error } = await supabase.from("productos").delete().eq("id", id);

  if (error) {
    // 23503 = viola llave foránea: el producto ya aparece en compras/cuentas/movimientos.
    if (error.code === "23503") {
      return {
        error:
          "No se puede eliminar: este producto ya tiene compras o ventas registradas. Desactívalo en vez de eliminarlo.",
      };
    }
    return { error: mensajeDeError(error) };
  }

  revalidatePath("/productos");
  return { ok: true };
}

export async function toggleActivo(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const activo = String(formData.get("activo") ?? "") === "true";
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("productos").update({ activo: !activo }).eq("id", id);
  revalidatePath("/productos");
}
