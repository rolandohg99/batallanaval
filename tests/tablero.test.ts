import { describe, expect, it } from 'vitest';
import { CELDAS_FLOTA, FLOTA } from '@/lib/juego/constantes';
import {
  celdasDe,
  celdasDeColocacion,
  clave,
  colocarBarco,
  crearTablero,
  dentro,
  disparar,
  estaHundido,
  flotaHundida,
  nombreCoord,
  puedeColocar,
  quitarBarco,
  todasLasCoords,
  vistaDe,
} from '@/lib/juego/tablero';
import type { DefinicionBarco, Tablero } from '@/lib/juego/tipos';

const def = (tipo: DefinicionBarco['tipo']): DefinicionBarco =>
  FLOTA.find((barco) => barco.tipo === tipo) as DefinicionBarco;

const destructor = def('destructor'); // 2
const crucero = def('crucero'); // 3
const portaaviones = def('portaaviones'); // 5

/** Hunde por completo el barco indicado y devuelve el tablero resultante. */
function hundirBarco(tablero: Tablero, id: string): Tablero {
  const barco = tablero.barcos.find((b) => b.id === id);
  if (!barco) throw new Error(`No existe el barco ${id}`);
  let actual = tablero;
  for (const celda of celdasDe(barco)) {
    actual = disparar(actual, celda).tablero;
  }
  return actual;
}

describe('geometría del tablero', () => {
  it('acepta las casillas del tablero y rechaza las de fuera', () => {
    expect(dentro({ fila: 0, col: 0 })).toBe(true);
    expect(dentro({ fila: 9, col: 9 })).toBe(true);
    expect(dentro({ fila: -1, col: 0 })).toBe(false);
    expect(dentro({ fila: 0, col: 10 })).toBe(false);
  });

  it('nombra las casillas con notación naval', () => {
    expect(nombreCoord({ fila: 0, col: 0 })).toBe('A1');
    expect(nombreCoord({ fila: 3, col: 2 })).toBe('C4');
    expect(nombreCoord({ fila: 9, col: 9 })).toBe('J10');
  });

  it('recorre las 100 casillas sin repetir', () => {
    const todas = todasLasCoords();
    expect(todas).toHaveLength(100);
    expect(new Set(todas.map(clave)).size).toBe(100);
  });

  it('extiende las celdas en la dirección de la orientación', () => {
    expect(celdasDeColocacion({ fila: 2, col: 1 }, 3, 'horizontal')).toEqual([
      { fila: 2, col: 1 },
      { fila: 2, col: 2 },
      { fila: 2, col: 3 },
    ]);
    expect(celdasDeColocacion({ fila: 2, col: 1 }, 3, 'vertical')).toEqual([
      { fila: 2, col: 1 },
      { fila: 3, col: 1 },
      { fila: 4, col: 1 },
    ]);
  });
});

describe('colocación de barcos', () => {
  it('rechaza colocaciones que se salen del tablero', () => {
    const tablero = crearTablero();
    // Un barco de 5 llega justo al borde desde la casilla 5 (ocupa 5,6,7,8,9).
    expect(puedeColocar(tablero, { fila: 0, col: 5 }, 5, 'horizontal')).toBe(true);
    expect(puedeColocar(tablero, { fila: 0, col: 6 }, 5, 'horizontal')).toBe(false);
    expect(puedeColocar(tablero, { fila: 5, col: 0 }, 5, 'vertical')).toBe(true);
    expect(puedeColocar(tablero, { fila: 6, col: 0 }, 5, 'vertical')).toBe(false);
  });

  it('rechaza solapes con un barco ya colocado', () => {
    const tablero = colocarBarco(crearTablero(), crucero, { fila: 4, col: 4 }, 'horizontal');
    expect(puedeColocar(tablero, { fila: 4, col: 5 }, 2, 'vertical')).toBe(false);
    expect(puedeColocar(tablero, { fila: 5, col: 4 }, 2, 'horizontal')).toBe(true);
  });

  it('permite que los barcos se toquen salvo con la regla de no adyacencia', () => {
    const tablero = colocarBarco(crearTablero(), crucero, { fila: 4, col: 4 }, 'horizontal');
    const pegado = { fila: 5, col: 4 };

    expect(puedeColocar(tablero, pegado, 2, 'horizontal')).toBe(true);
    expect(
      puedeColocar(tablero, pegado, 2, 'horizontal', {
        disparoExtraAlAcertar: false,
        prohibirAdyacencia: true,
      }),
    ).toBe(false);
  });

  it('no modifica el tablero original al colocar ni al quitar', () => {
    const vacio = crearTablero();
    const conBarco = colocarBarco(vacio, destructor, { fila: 0, col: 0 }, 'horizontal');

    expect(vacio.barcos).toHaveLength(0);
    expect(conBarco.barcos).toHaveLength(1);
    expect(quitarBarco(conBarco, 'destructor').barcos).toHaveLength(0);
    expect(conBarco.barcos).toHaveLength(1);
  });

  it('lanza si se fuerza una colocación inválida', () => {
    const tablero = colocarBarco(crearTablero(), crucero, { fila: 4, col: 4 }, 'horizontal');
    expect(() =>
      colocarBarco(tablero, destructor, { fila: 4, col: 5 }, 'horizontal'),
    ).toThrow();
  });
});

describe('disparos', () => {
  const conCrucero = colocarBarco(crearTablero(), crucero, { fila: 4, col: 4 }, 'horizontal');

  it('marca agua fuera de los barcos', () => {
    const { tablero, resultado } = disparar(conCrucero, { fila: 0, col: 0 });
    expect(resultado.tipo).toBe('agua');
    expect(tablero.disparos['0,0']).toBe('agua');
  });

  it('marca tocado sin hundir mientras queden celdas', () => {
    const { resultado } = disparar(conCrucero, { fila: 4, col: 4 });
    expect(resultado.tipo).toBe('tocado');
  });

  it('solo hunde cuando todas las celdas están impactadas', () => {
    let tablero = conCrucero;
    expect(disparar(tablero, { fila: 4, col: 4 }).resultado.tipo).toBe('tocado');
    tablero = disparar(tablero, { fila: 4, col: 4 }).tablero;
    expect(disparar(tablero, { fila: 4, col: 5 }).resultado.tipo).toBe('tocado');
    tablero = disparar(tablero, { fila: 4, col: 5 }).tablero;

    const ultimo = disparar(tablero, { fila: 4, col: 6 });
    expect(ultimo.resultado.tipo).toBe('hundido');
    expect(estaHundido(ultimo.tablero.barcos[0]!)).toBe(true);
    expect(flotaHundida(ultimo.tablero)).toBe(true);
  });

  it('señala el repetido y deja el tablero intacto', () => {
    const primero = disparar(conCrucero, { fila: 0, col: 0 });
    const segundo = disparar(primero.tablero, { fila: 0, col: 0 });
    expect(segundo.resultado.tipo).toBe('repetido');
    expect(segundo.tablero).toBe(primero.tablero);
  });

  it('no considera hundida una flota vacía', () => {
    expect(flotaHundida(crearTablero())).toBe(false);
  });

  it('termina exactamente a los 17 impactos', () => {
    let tablero = crearTablero();
    let fila = 0;
    for (const definicion of FLOTA) {
      tablero = colocarBarco(tablero, definicion, { fila, col: 0 }, 'horizontal');
      fila += 2;
    }

    let impactos = 0;
    for (const barco of tablero.barcos) {
      for (const celda of celdasDe(barco)) {
        expect(flotaHundida(tablero)).toBe(false);
        tablero = disparar(tablero, celda).tablero;
        impactos++;
      }
    }
    expect(impactos).toBe(CELDAS_FLOTA);
    expect(flotaHundida(tablero)).toBe(true);
  });
});

describe('vista del rival', () => {
  it('nunca revela la posición de un barco a flote', () => {
    const tablero = colocarBarco(
      colocarBarco(crearTablero(), portaaviones, { fila: 0, col: 0 }, 'horizontal'),
      destructor,
      { fila: 5, col: 5 },
      'horizontal',
    );

    const vista = vistaDe(disparar(tablero, { fila: 9, col: 9 }).tablero);

    expect(vista.hundidos).toHaveLength(0);
    expect(vista.tamanosAFlote).toEqual([5, 2]);
    expect(JSON.stringify(vista)).not.toContain('portaaviones');
    expect(Object.keys(vista.disparos)).toEqual(['9,9']);
  });

  it('revela las celdas de un barco solo cuando se hunde', () => {
    const tablero = colocarBarco(crearTablero(), destructor, { fila: 5, col: 5 }, 'horizontal');
    const vista = vistaDe(hundirBarco(tablero, 'destructor'));

    expect(vista.tamanosAFlote).toEqual([]);
    expect(vista.hundidos).toHaveLength(1);
    expect(vista.hundidos[0]!.celdas).toEqual([
      { fila: 5, col: 5 },
      { fila: 5, col: 6 },
    ]);
  });
});
