'use client';

import type { EntradaBitacora } from '@/lib/juego/tipos';
import { T, describirDisparo } from '@/lib/textos';

const COLOR: Record<string, string> = {
  agua: 'text-acero',
  tocado: 'text-baliza',
  hundido: 'text-fuego',
  repetido: 'text-acero',
};

export function RegistroDisparos({ bitacora }: { bitacora: EntradaBitacora[] }) {
  // La más reciente arriba: es la que interesa mirar.
  const recientes = [...bitacora].reverse();

  return (
    <section className="panel flex min-h-0 flex-col p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-acero">
        {T.combate.bitacora}
      </h3>

      {recientes.length === 0 ? (
        <p className="text-sm text-acero/70">{T.combate.bitacoraVacia}</p>
      ) : (
        <ol
          aria-live="polite"
          className="max-h-56 space-y-1 overflow-y-auto pr-1 font-mono text-xs lg:max-h-[22rem]"
        >
          {recientes.map((entrada, indice) => (
            <li
              key={bitacora.length - indice}
              className="flex items-baseline justify-between gap-2"
            >
              <span className="shrink-0 text-acero/60">
                {entrada.bando === 'jugador' ? 'Tú' : 'Enemigo'}
              </span>
              <span className={COLOR[entrada.resultado.tipo] ?? 'text-slate-200'}>
                {describirDisparo(entrada.resultado)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
