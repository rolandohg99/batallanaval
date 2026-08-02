import { describe, expect, it } from 'vitest';
import { flotaAleatoria } from '@/lib/juego/colocacion';
import { CELDAS_FLOTA, FLOTA } from '@/lib/juego/constantes';
import { elegirDisparo } from '@/lib/juego/ia';
import { mulberry32 } from '@/lib/juego/rng';
import {
  clave,
  colocarBarco,
  crearTablero,
  disparar,
  flotaHundida,
  nombreCoord,
  vistaDe,
} from '@/lib/juego/tablero';
import type { Coord, NivelIA, Tablero } from '@/lib/juego/tipos';

const NIVELES: NivelIA[] = ['grumete', 'oficial', 'almirante'];

/** Deja que la IA hunda una flota entera y devuelve cuántos disparos necesitó. */
function partidaCompleta(nivel: NivelIA, semilla: number): number {
  const rng = mulberry32(semilla);
  let tablero = flotaAleatoria(mulberry32(semilla + 100_000));
  const usadas = new Set<string>();
  let disparos = 0;

  while (!flotaHundida(tablero)) {
    const coord = elegirDisparo(vistaDe(tablero), nivel, rng);
    const k = clave(coord);

    expect(usadas.has(k), `${nivel} repitió el disparo ${nombreCoord(coord)}`).toBe(false);
    usadas.add(k);

    tablero = disparar(tablero, coord).tablero;
    disparos++;

    // Con 100 casillas y 17 objetivos, pasar de 100 significa un bucle infinito.
    expect(disparos).toBeLessThanOrEqual(100);
  }
  return disparos;
}

function promedioDisparos(nivel: NivelIA, partidas: number): number {
  let total = 0;
  for (let semilla = 0; semilla < partidas; semilla++) {
    total += partidaCompleta(nivel, semilla);
  }
  return total / partidas;
}

/** Tablero con un solo crucero horizontal en (4,4)–(4,6), con los impactos dados. */
function cruceroTocado(impactos: Coord[]): Tablero {
  let tablero = colocarBarco(
    crearTablero(),
    FLOTA.find((barco) => barco.tipo === 'crucero')!,
    { fila: 4, col: 4 },
    'horizontal',
  );
  for (const coord of impactos) {
    tablero = disparar(tablero, coord).tablero;
  }
  return tablero;
}

describe('reglas que cumplen los tres niveles', () => {
  for (const nivel of NIVELES) {
    it(`${nivel}: nunca repite disparo y siempre termina la partida`, () => {
      for (let semilla = 0; semilla < 30; semilla++) {
        const disparos = partidaCompleta(nivel, semilla);
        expect(disparos).toBeGreaterThanOrEqual(CELDAS_FLOTA);
        expect(disparos).toBeLessThanOrEqual(100);
      }
    });

    it(`${nivel}: remata un barco herido en vez de dispersarse`, () => {
      const tablero = cruceroTocado([{ fila: 4, col: 5 }]);
      const contiguas = new Set(
        [
          { fila: 3, col: 5 },
          { fila: 5, col: 5 },
          { fila: 4, col: 4 },
          { fila: 4, col: 6 },
        ].map(clave),
      );

      for (let semilla = 0; semilla < 20; semilla++) {
        const coord = elegirDisparo(vistaDe(tablero), nivel, mulberry32(semilla));
        // El grumete dispara al azar: solo se le exige no repetir casilla.
        if (nivel === 'grumete') {
          expect(clave(coord)).not.toBe('4,5');
        } else {
          expect(contiguas.has(clave(coord))).toBe(true);
        }
      }
    });
  }
});

describe('niveles con estrategia', () => {
  for (const nivel of ['oficial', 'almirante'] as const) {
    it(`${nivel}: con dos impactos alineados prolonga la línea, no la abandona`, () => {
      const tablero = cruceroTocado([
        { fila: 4, col: 4 },
        { fila: 4, col: 5 },
      ]);
      const extremos = new Set([{ fila: 4, col: 3 }, { fila: 4, col: 6 }].map(clave));

      for (let semilla = 0; semilla < 20; semilla++) {
        const coord = elegirDisparo(vistaDe(tablero), nivel, mulberry32(semilla));
        expect(extremos.has(clave(coord))).toBe(true);
      }
    });
  }

  it('el oficial busca en damero mientras no tiene rastro', () => {
    const vacio = vistaDe(flotaAleatoria(mulberry32(7)));
    for (let semilla = 0; semilla < 40; semilla++) {
      const coord = elegirDisparo(vacio, 'oficial', mulberry32(semilla));
      expect((coord.fila + coord.col) % 2).toBe(0);
    }
  });
});

describe('la dificultad se nota', () => {
  it('almirante gana en menos disparos que oficial, y oficial que grumete', () => {
    const partidas = 200;
    const grumete = promedioDisparos('grumete', partidas);
    const oficial = promedioDisparos('oficial', partidas);
    const almirante = promedioDisparos('almirante', partidas);

    expect(oficial).toBeLessThan(grumete);
    expect(almirante).toBeLessThan(oficial);

    // Referencias conocidas de esta estrategia: ~95 al azar, ~65 cazando, ~45 con mapa.
    expect(grumete).toBeGreaterThan(85);
    expect(almirante).toBeLessThan(55);
  });
});
