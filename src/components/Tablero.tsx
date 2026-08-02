'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { Celda, type AspectoCelda } from './Celda';
import { COLUMNAS, TAMANO_TABLERO } from '@/lib/juego/constantes';
import {
  barcoEn,
  clave,
  dentro,
  estaHundido,
  nombreCoord,
  todasLasCoords,
} from '@/lib/juego/tablero';
import type { Coord, Tablero as TableroJuego } from '@/lib/juego/tipos';
import { T, nombreBarco } from '@/lib/textos';

/**
 * Qué se muestra en una casilla. Los barcos hundidos se ven en ambos tableros:
 * el hundimiento se canta en voz alta, así que no es información oculta.
 */
function aspectoDe(
  tablero: TableroJuego,
  coord: Coord,
  revelarBarcos: boolean,
): AspectoCelda {
  const barco = barcoEn(tablero, coord);
  if (barco && estaHundido(barco)) return 'hundido';

  const marca = tablero.disparos[clave(coord)];
  if (marca === 'tocado') return 'tocado';
  if (marca === 'agua') return 'agua';

  return revelarBarcos && barco ? 'barco' : 'mar';
}

function etiquetaDe(
  tablero: TableroJuego,
  coord: Coord,
  aspecto: AspectoCelda,
): string {
  const casilla = nombreCoord(coord);
  switch (aspecto) {
    case 'agua':
      return T.accesibilidad.celdaAgua(casilla);
    case 'tocado':
      return T.accesibilidad.celdaTocado(casilla);
    case 'hundido':
      return T.accesibilidad.celdaHundido(casilla);
    case 'barco': {
      const barco = barcoEn(tablero, coord);
      return T.accesibilidad.celdaBarco(casilla, nombreBarco(barco?.tipo ?? ''));
    }
    default:
      return T.accesibilidad.celdaVirgen(casilla);
  }
}

interface Props {
  tablero: TableroJuego;
  /** true en el tablero propio; en el enemigo solo se ve lo ya descubierto. */
  revelarBarcos: boolean;
  interactivo: boolean;
  etiqueta: string;
  previsualizacion?: { claves: Set<string>; valida: boolean } | null;
  onCelda?: (coord: Coord) => void;
  onEntrarCelda?: (coord: Coord | null) => void;
}

export function Tablero({
  tablero,
  revelarBarcos,
  interactivo,
  etiqueta,
  previsualizacion = null,
  onCelda,
  onEntrarCelda,
}: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const [foco, setFoco] = useState<Coord>({ fila: 0, col: 0 });

  /** Flechas para recorrer la rejilla sin tener que tabular por 100 casillas. */
  function alPulsarTecla(evento: KeyboardEvent<HTMLDivElement>) {
    const saltos: Record<string, Coord> = {
      ArrowUp: { fila: -1, col: 0 },
      ArrowDown: { fila: 1, col: 0 },
      ArrowLeft: { fila: 0, col: -1 },
      ArrowRight: { fila: 0, col: 1 },
    };
    const salto = saltos[evento.key];
    if (!salto) return;

    const destino = { fila: foco.fila + salto.fila, col: foco.col + salto.col };
    if (!dentro(destino)) return;

    evento.preventDefault();
    setFoco(destino);
    contenedor.current
      ?.querySelector<HTMLButtonElement>(`[data-coord="${clave(destino)}"]`)
      ?.focus();
  }

  return (
    <div
      ref={contenedor}
      role="grid"
      aria-label={etiqueta}
      onKeyDown={alPulsarTecla}
      onMouseLeave={() => onEntrarCelda?.(null)}
      className="select-none"
    >
      <div
        className="grid gap-[2px] text-[0.6rem] font-mono text-acero sm:text-xs"
        style={{ gridTemplateColumns: `1.4em repeat(${TAMANO_TABLERO}, minmax(0, 1fr))` }}
      >
        {/* Cabecera de columnas */}
        <div aria-hidden />
        {COLUMNAS.split('').map((letra) => (
          <div key={letra} aria-hidden className="flex items-end justify-center pb-[2px]">
            {letra}
          </div>
        ))}

        {todasLasCoords().map((coord) => {
          const aspecto = aspectoDe(tablero, coord, revelarBarcos);
          const resaltado = previsualizacion?.claves.has(clave(coord))
            ? previsualizacion.valida
              ? ('valido' as const)
              : ('invalido' as const)
            : null;

          return (
            <Fragmento key={clave(coord)} coord={coord}>
              <Celda
                aspecto={aspecto}
                etiqueta={etiquetaDe(tablero, coord, aspecto)}
                interactiva={interactivo}
                resaltado={resaltado}
                dataCoord={clave(coord)}
                tabIndex={foco.fila === coord.fila && foco.col === coord.col ? 0 : -1}
                onSeleccionar={() => onCelda?.(coord)}
                onEntrar={() => onEntrarCelda?.(coord)}
              />
            </Fragmento>
          );
        })}
      </div>
    </div>
  );
}

/** Inserta el número de fila antes de la primera casilla de cada fila. */
function Fragmento({ coord, children }: { coord: Coord; children: React.ReactNode }) {
  return (
    <>
      {coord.col === 0 && (
        <div aria-hidden className="flex items-center justify-end pr-[4px]">
          {coord.fila + 1}
        </div>
      )}
      {children}
    </>
  );
}
