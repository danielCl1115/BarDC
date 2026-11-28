import { requireSuperAdmin } from "@/lib/super-admin";
import { logout } from "@/app/login/actions";
import { LogoMark } from "@/components/logo";
import { Icon } from "@/components/icons";
import { ToastProvider } from "@/components/toast";
import { PanelNavTabs } from "./nav-tabs";

export default async function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireSuperAdmin();

  return (
    <ToastProvider>
      <div className="flex min-h-dvh flex-col">
        <div className="relative overflow-hidden bg-night text-white">
          <div
            className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full opacity-25 blur-[90px]"
            style={{ background: "#22d3ee" }}
          />
          <div
            className="pointer-events-none absolute -right-20 -top-28 h-64 w-64 rounded-full opacity-20 blur-[90px]"
            style={{ background: "#7c3aed" }}
          />
          <header className="relative mx-auto flex max-w-6xl items-center justify-between px-4 pb-3 pt-5 sm:px-6 lg:px-10">
            <div className="flex items-center gap-3">
              <span className="flex rounded-xl bg-white/[0.07] p-1 ring-1 ring-inset ring-white/10">
                <LogoMark size={32} />
              </span>
              <div>
                <div className="font-display text-[15px] font-bold leading-tight">Stockeo</div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-300">
                  Panel del dueño
                </div>
              </div>
            </div>
            <form action={logout}>
              <button
                type="submit"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Icon name="logout" size={18} />
              </button>
            </form>
          </header>
          <PanelNavTabs />
        </div>
        <main className="flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-10">
          <div className="mx-auto max-w-6xl space-y-7">{children}</div>
        </main>
      </div>
    </ToastProvider>
  );
}
