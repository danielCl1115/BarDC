import { requireAdmin } from "@/lib/auth";
import { requireModulo } from "@/lib/modulos";
import { esSuperAdmin } from "@/lib/super-admin";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import { Card, Empty, PageHeader, Badge } from "@/components/ui";
import { ToggleSwitch } from "@/components/toggle-switch";
import { Icon } from "@/components/icons";
import { NuevoUsuario } from "./nuevo-usuario";
import { ResetearPassword } from "./reset-password";
import { cambiarRol, toggleUsuarioActivo } from "./actions";
import type { Perfil } from "@/lib/types";

export default async function UsuariosPage() {
  const yo = await requireAdmin();
  await requireModulo("usuarios");
  const supabase = await createClient();

  const { data: perfilesData } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at");

  // Correos: solo disponibles con la service_role key
  const emails = new Map<string, string>();
  if (isAdminClientConfigured) {
    const { data } = await createAdminClient().auth.admin.listUsers({
      perPage: 200,
    });
    for (const u of data?.users ?? []) emails.set(u.id, u.email ?? "");
  }

  // El super-usuario de la plataforma nunca aparece en el equipo de un bar.
  const perfiles = ((perfilesData ?? []) as Perfil[]).filter(
    (p) => !esSuperAdmin(emails.get(p.id)),
  );

  return (
    <>
      <PageHeader title="Usuarios" description="Las personas que usan tu negocio: administradores y operadores">
        {isAdminClientConfigured ? <NuevoUsuario /> : null}
      </PageHeader>

      {!isAdminClientConfigured ? (
        <Empty icon="key">
          Agrega <span className="font-mono">SUPABASE_SERVICE_ROLE_KEY</span> a{" "}
          <span className="font-mono">.env.local</span> para poder crear usuarios desde aquí.
        </Empty>
      ) : null}

      <Card
        title="Equipo"
        description="El operador abre y cobra cuentas; el administrador además ve reportes, productos y usuarios"
        action={
          <Badge tone={perfiles.length > 0 ? "brand" : "neutral"}>
            {perfiles.length}
          </Badge>
        }
      >
        {perfiles.length === 0 ? (
          <Empty icon="users">Todavía no hay usuarios.</Empty>
        ) : (
          <ul className="-my-2 divide-y divide-line/70">
            {perfiles.map((p) => {
              const soyYo = p.id === yo.id;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-accent2 font-display text-base font-bold text-white">
                    {p.nombre.trim().charAt(0).toUpperCase() || "?"}
                  </span>

                  <div className="min-w-0 flex-1 basis-48">
                    <div className="flex items-center gap-2">
                      <span className={`truncate font-semibold ${p.activo ? "text-ink" : "text-ink-3"}`}>{p.nombre}</span>
                      {soyYo ? <Badge tone="neutral">Tú</Badge> : null}
                    </div>
                    <div className="truncate text-[13px] text-ink-3">{emails.get(p.id) ?? "—"}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    {soyYo ? (
                      <Badge tone="brand">Administrador</Badge>
                    ) : (
                      <form action={cambiarRol} className="flex items-center gap-1.5">
                        <input type="hidden" name="id" value={p.id} />
                        <select
                          name="rol"
                          defaultValue={p.rol}
                          aria-label={`Rol de ${p.nombre}`}
                          className="h-9 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-medium text-ink shadow-xs outline-none transition hover:border-baseline focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
                        >
                          <option value="operador">Operador</option>
                          <option value="admin">Administrador</option>
                        </select>
                        <button
                          type="submit"
                          title="Guardar rol"
                          aria-label={`Guardar el rol de ${p.nombre}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-brand-600 text-white transition-colors hover:bg-brand-700"
                        >
                          <Icon name="check" size={15} />
                        </button>
                      </form>
                    )}

                    {soyYo ? (
                      <Badge tone="good">Activo</Badge>
                    ) : (
                      <form action={toggleUsuarioActivo} className="flex items-center gap-2.5">
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="activo" value={String(p.activo)} />
                        <ToggleSwitch checked={p.activo} label={p.activo ? "Desactivar" : "Activar"} />
                        <span className={`text-[13px] font-medium ${p.activo ? "text-ink-2" : "text-ink-3"}`}>
                          {p.activo ? "Activo" : "Inactivo"}
                        </span>
                      </form>
                    )}

                    {isAdminClientConfigured ? <ResetearPassword id={p.id} nombre={p.nombre} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
