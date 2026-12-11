'use client';

import { T } from '@/lib/textos';

export interface EntradaVisual {
  clave: string | number;
  /** Quién disparó: "Tú", "Enemigo" o el apodo del rival. */
  autor: string;
  texto: string;
  tipo: 'agua' | 'tocado' | 'hundido' | 'repetido';
}

const COLOR: Record<EntradaVisual['tipo'], string> = {
  agua: 'text-acero',
  tocado: 'text-baliza',
  hundido: 'text-fuego',
  repetido: 'text-acero',
};

/**
 * Bitácora de disparos. Recibe entradas ya formateadas porque los dos modos
 * de juego describen sus resultados de forma distinta: contra la máquina se
 * usa el resultado del motor, y online el resultado público del servidor.
 */
export function RegistroDisparos({ entradas }: { entradas: EntradaVisual[] }) {
  // La más reciente arriba: es la que interesa mirar.
  const recientes = [...entradas].reverse();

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
          {recientes.map((entrada) => (
            <li key={entrada.clave} className="flex items-baseline justify-between gap-2">
              <span className="shrink-0 text-acero/60">{entrada.autor}</span>
              <span className={COLOR[entrada.tipo]}>{entrada.texto}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
