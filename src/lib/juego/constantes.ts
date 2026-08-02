import type { DefinicionBarco, ReglasPartida } from './tipos';

export const TAMANO_TABLERO = 10;

/** Flota clásica: 5 barcos, 17 celdas en total. */
export const FLOTA: readonly DefinicionBarco[] = [
  { tipo: 'portaaviones', nombre: 'Portaaviones', tamano: 5 },
  { tipo: 'acorazado', nombre: 'Acorazado', tamano: 4 },
  { tipo: 'crucero', nombre: 'Crucero', tamano: 3 },
  { tipo: 'submarino', nombre: 'Submarino', tamano: 3 },
  { tipo: 'destructor', nombre: 'Destructor', tamano: 2 },
] as const;

/** Suma de los tamaños de FLOTA: impactos necesarios para ganar. */
export const CELDAS_FLOTA = FLOTA.reduce((suma, barco) => suma + barco.tamano, 0);

/** El barco más pequeño. Determina la paridad que usa la IA para cazar. */
export const TAMANO_MINIMO = Math.min(...FLOTA.map((barco) => barco.tamano));

export const COLUMNAS = 'ABCDEFGHIJ';

export const REGLAS_POR_DEFECTO: ReglasPartida = {
  disparoExtraAlAcertar: false,
  prohibirAdyacencia: false,
};
