import { describe, expect, it } from 'vitest';
import { CELDAS_FLOTA, FLOTA, REGLAS_POR_DEFECTO } from '@/lib/juego/constantes';
import {
  crearPartida,
  disparoDe,
  estadisticas,
  flotaCompleta,
  otroBando,
} from '@/lib/juego/partida';
import { celdasDe, colocarBarco, crearTablero } from '@/lib/juego/tablero';
import type { Coord, EstadoPartida, ReglasPartida, Tablero } from '@/lib/juego/tipos';

/** Flota desplegada en filas pares, para tener coordenadas conocidas en los tests. */
function flotaEnFilas(): Tablero {
  let tablero = crearTablero();
  let fila = 0;
  for (const definicion of FLOTA) {
    tablero = colocarBarco(tablero, definicion, { fila, col: 0 }, 'horizontal');
    fila += 2;
  }
  return tablero;
}

function celdasDeLaFlota(tablero: Tablero): Coord[] {
  return tablero.barcos.flatMap(celdasDe);
}

function nuevaPartida(reglas: ReglasPartida = REGLAS_POR_DEFECTO): EstadoPartida {
  return crearPartida({
    tableroJugador: flotaEnFilas(),
    tableroIA: flotaEnFilas(),
    nivel: 'grumete',
    reglas,
  });
}

const AGUA: Coord = { fila: 9, col: 9 };

describe('creación de la partida', () => {
  it('arranca en combate, con el jugador al mando y sin bitácora', () => {
    const partida = nuevaPartida();
    expect(partida.fase).toBe('jugando');
    expect(partida.turno).toBe('jugador');
    expect(partida.ganador).toBeNull();
    expect(partida.bitacora).toEqual([]);
  });

  it('reconoce una flota completa', () => {
    expect(flotaCompleta(flotaEnFilas())).toBe(true);
    expect(flotaCompleta(crearTablero())).toBe(false);
  });

  it('alterna los bandos', () => {
    expect(otroBando('jugador')).toBe('ia');
    expect(otroBando('ia')).toBe('jugador');
  });
});

describe('turnos', () => {
  it('cede el turno tras disparar, incluso al acertar', () => {
    const partida = nuevaPartida();

    const trasFallo = disparoDe(partida, 'jugador', AGUA);
    expect(trasFallo.turno).toBe('ia');

    const trasAcierto = disparoDe(partida, 'jugador', { fila: 0, col: 0 });
    expect(trasAcierto.bitacora[0]!.resultado.tipo).toBe('tocado');
    expect(trasAcierto.turno).toBe('ia');
  });

  it('conserva el turno al acertar si la variante está activa', () => {
    const partida = nuevaPartida({ ...REGLAS_POR_DEFECTO, disparoExtraAlAcertar: true });

    expect(disparoDe(partida, 'jugador', { fila: 0, col: 0 }).turno).toBe('jugador');
    expect(disparoDe(partida, 'jugador', AGUA).turno).toBe('ia');
  });

  it('ignora el disparo de quien no tiene el turno', () => {
    const partida = nuevaPartida();
    expect(disparoDe(partida, 'ia', AGUA)).toBe(partida);
  });

  it('no consume el turno al repetir casilla', () => {
    const partida = nuevaPartida();
    const primero = disparoDe(partida, 'jugador', AGUA);
    const trasIA = disparoDe(primero, 'ia', AGUA);
    expect(trasIA.turno).toBe('jugador');

    const repetido = disparoDe(trasIA, 'jugador', AGUA);
    expect(repetido).toBe(trasIA);
    expect(repetido.turno).toBe('jugador');
  });
});

describe('final de la partida', () => {
  it('declara ganador al hundir las 17 celdas y congela la partida', () => {
    let partida = nuevaPartida({ ...REGLAS_POR_DEFECTO, disparoExtraAlAcertar: true });
    const objetivos = celdasDeLaFlota(partida.tableroIA);
    expect(objetivos).toHaveLength(CELDAS_FLOTA);

    for (const coord of objetivos) {
      expect(partida.fase).toBe('jugando');
      partida = disparoDe(partida, 'jugador', coord);
    }

    expect(partida.fase).toBe('fin');
    expect(partida.ganador).toBe('jugador');
    expect(partida.bitacora).toHaveLength(CELDAS_FLOTA);

    // Terminada la partida ya no se admite ningún disparo más.
    expect(disparoDe(partida, 'jugador', AGUA)).toBe(partida);
    expect(disparoDe(partida, 'ia', AGUA)).toBe(partida);
  });

  it('deja intacto el tablero del bando que no dispara', () => {
    const partida = nuevaPartida();
    const siguiente = disparoDe(partida, 'jugador', AGUA);
    expect(siguiente.tableroJugador).toBe(partida.tableroJugador);
    expect(siguiente.tableroIA).not.toBe(partida.tableroIA);
  });
});

describe('estadísticas', () => {
  it('cuenta disparos, aciertos, hundidos y precisión por bando', () => {
    let partida = nuevaPartida({ ...REGLAS_POR_DEFECTO, disparoExtraAlAcertar: true });

    // El destructor ocupa (8,0) y (8,1): dos aciertos que lo hunden.
    partida = disparoDe(partida, 'jugador', { fila: 8, col: 0 });
    partida = disparoDe(partida, 'jugador', { fila: 8, col: 1 });
    partida = disparoDe(partida, 'jugador', AGUA);

    const propias = estadisticas(partida, 'jugador');
    expect(propias).toEqual({ disparos: 3, aciertos: 2, hundidos: 1, precision: 67 });

    expect(estadisticas(partida, 'ia')).toEqual({
      disparos: 0,
      aciertos: 0,
      hundidos: 0,
      precision: 0,
    });
  });
});
