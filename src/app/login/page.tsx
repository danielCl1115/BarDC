import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";
import { LogoMark } from "@/components/logo";
import { Icon, type IconName } from "@/components/icons";

const VENTAJAS: { icon: IconName; titulo: string; texto: string }[] = [
  { icon: "receipt", titulo: "Cuentas y cobro rápido", texto: "Abre una cuenta, agrega productos y cóbrala en efectivo, transferencia o mixto." },
  { icon: "layers", titulo: "Inventario siempre al día", texto: "El stock se descuenta solo con cada venta y te avisa cuando algo se va a acabar." },
  { icon: "lock", titulo: "Cierre de día en Excel", texto: "Cierra el turno cuando quieras y descarga el reporte completo con cada medio de pago." },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ inactivo?: string; bar_inactivo?: string }>;
}) {
  const sp = await searchParams;
  const mensaje = sp.bar_inactivo
    ? "Este negocio no tiene acceso activo. Contacta al administrador."
    : sp.inactivo
      ? "Tu usuario está desactivado. Contacta al administrador."
      : null;

  const supabase = await createClient();
  const { data: bares } = await supabase
    .from("bares")
    .select("id, nombre")
    .eq("activo", true)
    .order("nombre");

  return (
    <main className="flex min-h-dvh flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Marca. En el celular es una franja compacta; en pantalla grande, el panel completo. */}
      <aside className="relative overflow-hidden bg-night px-6 pb-14 pt-8 text-white lg:flex lg:flex-col lg:justify-between lg:px-16 lg:py-14">
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full opacity-30 blur-[100px]"
          style={{ background: "#22d3ee" }}
        />
        <div
          className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full opacity-25 blur-[110px]"
          style={{ background: "#7c3aed" }}
        />

        <div className="relative flex items-center gap-3">
          <span className="flex rounded-2xl bg-white/[0.07] p-1.5 ring-1 ring-inset ring-white/10">
            <LogoMark size={40} />
          </span>
          <div>
            <div className="font-display text-xl font-bold tracking-tight">Stockeo</div>
            <div className="text-[12px] font-medium text-white/55">Inventario y ventas para tu negocio</div>
          </div>
        </div>

        <div className="relative hidden lg:block">
          <h2 className="font-display text-[44px] font-bold leading-[1.08] tracking-tight">
            Tu negocio bajo control,
            <span className="bg-gradient-to-r from-[#22d3ee] to-[#a78bfa] bg-clip-text text-transparent">
              {" "}
              cuenta por cuenta.
            </span>
          </h2>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/65">
            Ventas, inventario y reportes en un solo lugar. Funciona en el computador y en el celular.
          </p>

          <ul className="mt-10 space-y-6">
            {VENTAJAS.map((v) => (
              <li key={v.titulo} className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-brand-300 ring-1 ring-inset ring-white/10">
                  <Icon name={v.icon} size={20} />
                </span>
                <div>
                  <div className="font-display text-[15px] font-semibold">{v.titulo}</div>
                  <div className="mt-0.5 max-w-sm text-[13.5px] leading-relaxed text-white/55">{v.texto}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative hidden text-[12px] text-white/35 lg:block">© Stockeo</p>
      </aside>

      {/* Formulario. En el celular sube sobre la franja con las esquinas redondeadas. */}
      <section className="relative -mt-6 flex flex-1 items-start justify-center rounded-t-[28px] bg-plane px-5 pb-10 pt-9 lg:mt-0 lg:items-center lg:rounded-none lg:px-10 lg:py-14">
        <div className="w-full max-w-[400px]">
          <h1 className="font-display text-[28px] font-bold tracking-tight text-ink">Bienvenido</h1>
          <p className="mt-1.5 text-[14.5px] text-ink-2">Ingresa con tu usuario para continuar.</p>

          {mensaje ? (
            <p
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-crit/20 bg-crit/10 px-3.5 py-3 text-[13.5px] text-crit"
            >
              <Icon name="alert" size={17} className="mt-0.5 shrink-0" />
              {mensaje}
            </p>
          ) : null}

          <div className="mt-7 rounded-2xl border border-line/80 bg-surface p-6 shadow-card sm:p-7">
            <LoginForm bares={bares ?? []} />
          </div>

          <p className="mt-6 text-center text-[13px] text-ink-3">
            ¿Sin usuario? El administrador de tu negocio lo crea desde la pantalla de Usuarios.
          </p>
        </div>
      </section>
    </main>
  );
}
