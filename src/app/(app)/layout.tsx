import { getBarActual } from "@/lib/modulos";
import { Nav } from "@/components/nav";
import { ToastProvider } from "@/components/toast";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { perfil, barNombre, modulos } = await getBarActual();

  return (
    <ToastProvider>
      <div className="flex min-h-dvh flex-col md:flex-row">
        <Nav nombre={perfil.nombre} rol={perfil.rol} barNombre={barNombre} modulos={modulos} />
        <main className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-7 lg:px-10 lg:pt-9">
          <div className="mx-auto max-w-6xl space-y-7">{children}</div>
        </main>
      </div>
    </ToastProvider>
  );
}
