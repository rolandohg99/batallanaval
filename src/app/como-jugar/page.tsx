import Link from 'next/link';
import { FLOTA } from '@/lib/juego/constantes';
import { T } from '@/lib/textos';

export const metadata = { title: `${T.comoJugar.titulo} · ${T.app.titulo}` };

export default function ComoJugar() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10">
      <h1 className="text-3xl font-bold text-espuma">{T.comoJugar.titulo}</h1>

      <div className="mt-6 space-y-5">
        {T.comoJugar.secciones.map((seccion) => (
          <section key={seccion.titulo} className="panel p-4">
            <h2 className="mb-1 font-semibold text-slate-100">{seccion.titulo}</h2>
            <p className="text-sm leading-relaxed text-acero">{seccion.cuerpo}</p>
          </section>
        ))}

        <section className="panel p-4">
          <h2 className="mb-3 font-semibold text-slate-100">La flota</h2>
          <ul className="space-y-2">
            {FLOTA.map((barco) => (
              <li key={barco.tipo} className="flex items-center justify-between text-sm">
                <span className="text-slate-200">{barco.nombre}</span>
                <span className="flex items-center gap-2 text-acero">
                  <span className="flex gap-[2px]" aria-hidden>
                    {Array.from({ length: barco.tamano }, (_, i) => (
                      <span key={i} className="h-3 w-3 rounded-[2px] bg-acero/70" />
                    ))}
                  </span>
                  {barco.tamano} casillas
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Link
        href="/"
        className="mt-8 inline-block text-sm text-acero underline-offset-4 hover:text-espuma hover:underline"
      >
        ← {T.menu.volver}
      </Link>
    </main>
  );
}
