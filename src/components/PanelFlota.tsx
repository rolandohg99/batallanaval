'use client';

import { FLOTA } from '@/lib/juego/constantes';
import { estaHundido } from '@/lib/juego/tablero';
import type { Tablero } from '@/lib/juego/tipos';

interface Props {
  tablero: Tablero;
  titulo: string;
  /**
   * Muestra los impactos encajados barco a barco. Solo para el tablero propio:
   * en el enemigo, saber qué barco has tocado sería información que el juego no
   * da — solo se anuncia el hundimiento.
   */
  revelarDanos: boolean;
}

export function PanelFlota({ tablero, titulo, revelarDanos }: Props) {
  return (
    <section className="panel p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-acero">
        {titulo}
      </h3>
      <ul className="space-y-1.5">
        {FLOTA.map((definicion) => {
          const barco = tablero.barcos.find((b) => b.tipo === definicion.tipo);
          const hundido = barco ? estaHundido(barco) : false;
          const impactos = barco?.impactos.filter(Boolean).length ?? 0;

          return (
            <li
              key={definicion.tipo}
              className={`flex items-center justify-between gap-2 text-sm ${
                hundido ? 'text-acero/50 line-through' : 'text-slate-200'
              }`}
            >
              <span>{definicion.nombre}</span>
              <span className="flex gap-[2px]" aria-hidden>
                {Array.from({ length: definicion.tamano }, (_, i) => (
                  <span
                    key={i}
                    className={`h-2.5 w-2.5 rounded-[2px] ${
                      hundido
                        ? 'bg-fuego/70'
                        : revelarDanos && i < impactos
                          ? 'bg-fuego'
                          : barco
                            ? 'bg-acero/70'
                            : 'bg-cubierta'
                    }`}
                  />
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
