import { describe, expect, it } from 'vitest';
import { colocacionesValidas, flotaAleatoria } from '@/lib/juego/colocacion';
import { CELDAS_FLOTA, FLOTA } from '@/lib/juego/constantes';
import { mulberry32 } from '@/lib/juego/rng';
import { celdasDe, clave, colocarBarco, crearTablero, dentro } from '@/lib/juego/tablero';
import type { Coord, ReglasPartida, Tablero } from '@/lib/juego/tipos';

const SIN_ADYACENCIA: ReglasPartida = {
  disparoExtraAlAcertar: false,
  prohibirAdyacencia: true,
};

function celdasOcupadas(tablero: Tablero): Coord[] {
  return tablero.barcos.flatMap(celdasDe);
}

function seTocan(a: Coord, b: Coord): boolean {
  return Math.abs(a.fila - b.fila) <= 1 && Math.abs(a.col - b.col) <= 1;
}

describe('colocacionesValidas', () => {
  it('cuenta todas las posiciones de un barco en el tablero vacío', () => {
    // Un barco de 3 cabe en 8 posiciones por fila y por columna, en 2 orientaciones.
    expect(colocacionesValidas(crearTablero(), 3)).toHaveLength(8 * 10 * 2);
  });

  it('se queda sin opciones cuando el barco no cabe', () => {
    const tablero = colocarBarco(
      crearTablero(),
      FLOTA.find((b) => b.tipo === 'crucero')!,
      { fila: 0, col: 0 },
      'horizontal',
    );
    const opciones = colocacionesValidas(tablero, 3);
    const solapan = opciones.some(({ origen, orientacion }) =>
      orientacion === 'horizontal' && origen.fila === 0 && origen.col < 3,
    );
    expect(solapan).toBe(false);
  });
});

describe('flotaAleatoria', () => {
  it('produce 500 flotas legales con 500 semillas distintas', () => {
    for (let semilla = 0; semilla < 500; semilla++) {
      const tablero = flotaAleatoria(mulberry32(semilla));
      const ocupadas = celdasOcupadas(tablero);

      expect(tablero.barcos).toHaveLength(FLOTA.length);
      expect(ocupadas).toHaveLength(CELDAS_FLOTA);
      expect(new Set(ocupadas.map(clave)).size).toBe(CELDAS_FLOTA); // sin solapes
      expect(ocupadas.every(dentro)).toBe(true);
      expect(tablero.disparos).toEqual({});
    }
  });

  it('despliega la flota completa sin barcos en contacto con la regla estricta', () => {
    for (let semilla = 0; semilla < 100; semilla++) {
      const tablero = flotaAleatoria(mulberry32(semilla), SIN_ADYACENCIA);
      expect(tablero.barcos).toHaveLength(FLOTA.length);

      for (const barco of tablero.barcos) {
        for (const otro of tablero.barcos) {
          if (barco.id === otro.id) continue;
          for (const a of celdasDe(barco)) {
            for (const b of celdasDe(otro)) {
              expect(seTocan(a, b)).toBe(false);
            }
          }
        }
      }
    }
  });

  it('es reproducible: la misma semilla da la misma flota', () => {
    const a = flotaAleatoria(mulberry32(1234));
    const b = flotaAleatoria(mulberry32(1234));
    expect(a).toEqual(b);
    expect(a).not.toEqual(flotaAleatoria(mulberry32(1235)));
  });
});
