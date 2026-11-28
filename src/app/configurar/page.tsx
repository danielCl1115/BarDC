import { isSupabaseConfigured } from "@/lib/supabase/config";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/logo";

const PASOS: { titulo: string; texto: React.ReactNode }[] = [
  {
    titulo: "Crea el proyecto",
    texto: (
      <>
        Entra a <span className="font-mono text-ink">supabase.com</span> y crea un proyecto (plan Free).
      </>
    ),
  },
  {
    titulo: "Crea las tablas",
    texto: (
      <>
        Abre <span className="font-semibold text-ink">SQL Editor</span> y ejecuta todo el archivo{" "}
        <span className="font-mono text-ink">supabase/schema.sql</span>.
      </>
    ),
  },
  {
    titulo: "Copia las claves",
    texto: (
      <>
        En <span className="font-semibold text-ink">Project Settings → API</span> copia la{" "}
        <span className="font-mono text-ink">URL</span>, la <span className="font-mono text-ink">anon key</span> y la{" "}
        <span className="font-mono text-ink">service_role key</span>.
      </>
    ),
  },
  {
    titulo: "Pégalas y reinicia",
    texto: (
      <>
        Ponlas en el archivo <span className="font-mono text-ink">.env.local</span> y reinicia{" "}
        <span className="font-mono text-ink">npm run dev</span>.
      </>
    ),
  },
];

export default function ConfigurarPage() {
  if (isSupabaseConfigured) redirect("/dashboard");

  return (
    <main className="flex min-h-dvh flex-1 items-start justify-center bg-plane px-4 py-12 sm:items-center">
      <div className="w-full max-w-xl">
        <div className="flex items-center gap-3">
          <LogoMark size={44} />
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Falta conectar Supabase</h1>
            <p className="text-[14px] text-ink-2">La app arranca cuando le des las claves de tu proyecto.</p>
          </div>
        </div>

        <ol className="mt-8 space-y-3">
          {PASOS.map((p, i) => (
            <li
              key={p.titulo}
              className="flex gap-4 rounded-2xl border border-line/80 bg-surface p-4 shadow-card sm:p-5"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 font-display text-sm font-bold text-brand-700">
                {i + 1}
              </span>
              <div className="min-w-0">
                <div className="font-display text-[15px] font-semibold text-ink">{p.titulo}</div>
                <div className="mt-0.5 text-[14px] leading-relaxed text-ink-2">{p.texto}</div>
              </div>
            </li>
          ))}
        </ol>

        <pre className="mt-6 overflow-x-auto rounded-2xl bg-night p-5 text-[12.5px] leading-relaxed text-brand-100">
{`NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...`}
        </pre>
      </div>
    </main>
  );
}
