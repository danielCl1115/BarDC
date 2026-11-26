"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { requireModulo } from "@/lib/modulos";
import { createClient } from "@/lib/supabase/server";
import { mensajeDeError, type ActionState } from "@/lib/action";

/** Cierra el día: junta todo lo cobrado desde el cierre anterior y lo deja guardado (solo admin). */
export async function cerrarDia(): Promise<ActionState> {
  await requireAdmin();
  await requireModulo("cierres");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cerrar_dia");
  if (error) return { error: mensajeDeError(error) };

  revalidatePath("/cierres");
  revalidatePath("/dashboard");
  revalidatePath("/reportes");
  revalidatePath("/cuentas");
  redirect(`/cierres/${data as string}?nuevo=1`);
}
