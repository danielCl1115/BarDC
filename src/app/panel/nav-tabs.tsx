"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/panel", label: "Tablero" },
  { href: "/panel/usuarios", label: "Usuarios" },
  { href: "/panel/productos", label: "Qué se vende" },
  { href: "/panel/modulos", label: "Módulos" },
];

export function PanelNavTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Secciones del panel"
      className="relative mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none] sm:px-6 lg:px-10 [&::-webkit-scrollbar]:hidden"
    >
      {TABS.map((t) => {
        const active = pathname === t.href || (t.href === "/panel" && pathname.startsWith("/panel/negocio"));
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors ${
              active
                ? "bg-white text-ink shadow-sm"
                : "text-white/65 hover:bg-white/10 hover:text-white"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
