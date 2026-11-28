"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/app/login/actions";
import { Icon, type IconName } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import type { ModuloId } from "@/lib/modulos-catalogo";
import type { Rol } from "@/lib/types";

type Enlace = { href: string; label: string; icon: IconName; roles: Rol[]; modulo?: ModuloId };

const GRUPOS: { titulo: string; enlaces: Enlace[] }[] = [
  {
    titulo: "Operación",
    enlaces: [
      { href: "/dashboard", label: "Inicio", icon: "home", roles: ["admin", "operador"] },
      { href: "/cuentas", label: "Cuentas", icon: "receipt", roles: ["admin", "operador"] },
    ],
  },
  {
    titulo: "Catálogo",
    enlaces: [
      { href: "/productos", label: "Productos", icon: "box", roles: ["admin"], modulo: "productos" },
      { href: "/compras", label: "Compras", icon: "truck", roles: ["admin"], modulo: "compras" },
      { href: "/inventario", label: "Inventario", icon: "layers", roles: ["admin"], modulo: "inventario" },
    ],
  },
  {
    titulo: "Análisis",
    enlaces: [
      { href: "/reportes", label: "Reportes", icon: "chart", roles: ["admin"], modulo: "reportes" },
      { href: "/ganancias", label: "Ganancias", icon: "trend", roles: ["admin"], modulo: "ganancias" },
      { href: "/cierres", label: "Cierre de día", icon: "lock", roles: ["admin"], modulo: "cierres" },
      { href: "/historial", label: "Historial", icon: "clock", roles: ["admin"], modulo: "historial" },
    ],
  },
  {
    titulo: "Equipo",
    enlaces: [{ href: "/usuarios", label: "Usuarios", icon: "users", roles: ["admin"], modulo: "usuarios" }],
  },
];

export function Nav({
  nombre,
  rol,
  barNombre,
  modulos,
}: {
  nombre: string;
  rol: Rol;
  barNombre: string;
  modulos: ModuloId[];
}) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const inicial = nombre.trim().charAt(0).toUpperCase() || "?";

  const grupos = GRUPOS.map((g) => ({
    ...g,
    enlaces: g.enlaces.filter((l) => l.roles.includes(rol) && (!l.modulo || modulos.includes(l.modulo))),
  })).filter((g) => g.enlaces.length > 0);

  // Esc cierra el menú del celular
  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [abierto]);

  const contenido = (
    <>
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <span className="flex shrink-0 rounded-xl bg-white/[0.07] p-1 ring-1 ring-inset ring-white/10">
          <LogoMark size={34} />
        </span>
        <div className="min-w-0">
          <div className="truncate font-display text-[15px] font-bold leading-tight tracking-tight text-white">
            {barNombre}
          </div>
          <div className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-brand-300">
            Stockeo
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Principal">
        {grupos.map((g) => (
          <div key={g.titulo}>
            <div className="px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/35">
              {g.titulo}
            </div>
            <div className="space-y-0.5">
              {g.enlaces.map((l) => {
                const activo = pathname === l.href || pathname.startsWith(l.href + "/");
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setAbierto(false)}
                    aria-current={activo ? "page" : undefined}
                    className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors ${
                      activo
                        ? "bg-white/[0.09] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]"
                        : "text-white/60 hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    {activo ? (
                      <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-brand-400 shadow-[0_0_12px_rgb(34_211_238/0.8)]" />
                    ) : null}
                    <Icon
                      name={l.icon}
                      size={18}
                      className={activo ? "text-brand-300" : "text-white/45 group-hover:text-white/80"}
                    />
                    {l.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="m-3 flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3 ring-1 ring-inset ring-white/[0.07]">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-accent2 font-display text-sm font-bold text-white">
          {inicial}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-white">{nombre}</div>
          <div className="text-xs text-white/50">{rol === "admin" ? "Administrador" : "Operador"}</div>
        </div>
        <form action={logout}>
          <button
            type="submit"
            title="Cerrar sesión"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/50 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Icon name="logout" size={18} />
          </button>
        </form>
      </div>
    </>
  );

  return (
    <>
      {/* Escritorio: barra lateral fija */}
      <aside className="relative hidden w-[17rem] shrink-0 flex-col overflow-hidden bg-night text-white md:sticky md:top-0 md:flex md:h-dvh print:hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(50rem_26rem_at_-20%_-8%,rgb(8_145_178/0.22),transparent),radial-gradient(30rem_22rem_at_120%_105%,rgb(124_58_237/0.16),transparent)]"
        />
        <div className="relative flex h-full flex-col">{contenido}</div>
      </aside>

      {/* Celular: barra superior + menú que se despliega */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-night px-4 text-white md:hidden print:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex shrink-0 rounded-xl bg-white/[0.07] p-1 ring-1 ring-inset ring-white/10">
            <LogoMark size={26} />
          </span>
          <span className="truncate font-display text-[15px] font-bold tracking-tight">{barNombre}</span>
        </div>
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label="Abrir menú"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] text-white transition-colors active:bg-white/15"
        >
          <Icon name="menu" size={20} />
        </button>
      </header>

      {abierto ? (
        <div className="fixed inset-0 z-50 md:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setAbierto(false)}
            className="absolute inset-0 animate-fade-in bg-night/65 backdrop-blur-[3px]"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[19rem] max-w-[86%] animate-pop-in flex-col overflow-hidden bg-night text-white shadow-pop">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_22rem_at_-20%_-8%,rgb(8_145_178/0.24),transparent)]"
            />
            <div className="relative flex h-full flex-col">
              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Cerrar menú"
                className="absolute right-3 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
              >
                <Icon name="close" size={18} />
              </button>
              {contenido}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
