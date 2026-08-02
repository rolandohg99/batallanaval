import { FLOTA, REGLAS_POR_DEFECTO, TAMANO_TABLERO } from './constantes';
import type { Rng } from './rng';
import { elegir } from './rng';
import { colocarBarco, crearTablero, puedeColocar } from './tablero';
import type { Coord, Orientacion, ReglasPartida, Tablero } from './tipos';

export interface Colocacion {
  origen: Coord;
  orientacion: Orientacion;
}

/** Todas las posiciones donde cabe un barco de este tamaño en el tablero actual. */
export function colocacionesValidas(
  tablero: Tablero,
  tamano: number,
  reglas: ReglasPartida = REGLAS_POR_DEFECTO,
): Colocacion[] {
  const validas: Colocacion[] = [];
  const orientaciones: Orientacion[] = ['horizontal', 'vertical'];

  for (const orientacion of orientaciones) {
    for (let fila = 0; fila < TAMANO_TABLERO; fila++) {
      for (let col = 0; col < TAMANO_TABLERO; col++) {
        const origen = { fila, col };
        if (puedeColocar(tablero, origen, tamano, orientacion, reglas)) {
          validas.push({ origen, orientacion });
        }
      }
    }
  }
  return validas;
}

/**
 * Despliega la flota completa al azar.
 *
 * En lugar de probar posiciones a ciegas hasta acertar, enumera las
 * colocaciones válidas de cada barco y elige una: así no hay bucles que puedan
 * quedarse girando, y si un barco no cabe se reinicia el despliegue entero
 * (algo que solo puede pasar con la regla de no-adyacencia muy apretada).
 */
export function flotaAleatoria(
  rng: Rng,
  reglas: ReglasPartida = REGLAS_POR_DEFECTO,
): Tablero {
  const MAX_INTENTOS = 100;

  for (let intento = 0; intento < MAX_INTENTOS; intento++) {
    let tablero = crearTablero();
    let completo = true;

    // De mayor a menor: los barcos grandes son los que menos hueco encuentran.
    for (const definicion of [...FLOTA].sort((a, b) => b.tamano - a.tamano)) {
      const opciones = colocacionesValidas(tablero, definicion.tamano, reglas);
      if (opciones.length === 0) {
        completo = false;
        break;
      }
      const { origen, orientacion } = elegir(rng, opciones);
      tablero = colocarBarco(tablero, definicion, origen, orientacion, reglas);
    }

    if (completo) return tablero;
  }

  throw new Error('No se pudo desplegar la flota con estas reglas');
}
