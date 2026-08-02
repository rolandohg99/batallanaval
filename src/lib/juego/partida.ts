import { FLOTA, REGLAS_POR_DEFECTO } from './constantes';
import { disparar, flotaHundida } from './tablero';
import type {
  Bando,
  Coord,
  EstadoPartida,
  NivelIA,
  ReglasPartida,
  ResultadoDisparo,
  Tablero,
} from './tipos';

export function otroBando(bando: Bando): Bando {
  return bando === 'jugador' ? 'ia' : 'jugador';
}

export function esAcierto(resultado: ResultadoDisparo): boolean {
  return resultado.tipo === 'tocado' || resultado.tipo === 'hundido';
}

export interface OpcionesPartida {
  tableroJugador: Tablero;
  tableroIA: Tablero;
  nivel: NivelIA;
  reglas?: ReglasPartida;
  /** Quién abre fuego. Por defecto el jugador. */
  turnoInicial?: Bando;
}

/** Crea una partida ya lista para combatir. */
export function crearPartida(opciones: OpcionesPartida): EstadoPartida {
  return {
    fase: 'jugando',
    turno: opciones.turnoInicial ?? 'jugador',
    nivel: opciones.nivel,
    reglas: opciones.reglas ?? REGLAS_POR_DEFECTO,
    tableroJugador: opciones.tableroJugador,
    tableroIA: opciones.tableroIA,
    bitacora: [],
    ganador: null,
  };
}

export function flotaCompleta(tablero: Tablero): boolean {
  return tablero.barcos.length === FLOTA.length;
}

/**
 * Aplica un disparo del bando indicado.
 *
 * Devuelve el estado sin tocar cuando la jugada no procede (partida terminada,
 * turno ajeno o casilla repetida). Eso deja a la interfaz libre de comparar
 * `estado === anterior` para saber si debe avisar, sin lógica de reglas propia.
 */
export function disparoDe(
  estado: EstadoPartida,
  bando: Bando,
  coord: Coord,
): EstadoPartida {
  if (estado.fase !== 'jugando' || estado.turno !== bando) return estado;

  const contraIA = bando === 'jugador';
  const objetivo = contraIA ? estado.tableroIA : estado.tableroJugador;
  const { tablero, resultado } = disparar(objetivo, coord);

  if (resultado.tipo === 'repetido') return estado;

  const gana = flotaHundida(tablero);
  const repite = estado.reglas.disparoExtraAlAcertar && esAcierto(resultado);

  return {
    ...estado,
    tableroIA: contraIA ? tablero : estado.tableroIA,
    tableroJugador: contraIA ? estado.tableroJugador : tablero,
    bitacora: [...estado.bitacora, { bando, resultado }],
    fase: gana ? 'fin' : 'jugando',
    ganador: gana ? bando : null,
    turno: gana || repite ? bando : otroBando(bando),
  };
}

export interface Estadisticas {
  disparos: number;
  aciertos: number;
  hundidos: number;
  /** Porcentaje entero de 0 a 100. */
  precision: number;
}

export function estadisticas(estado: EstadoPartida, bando: Bando): Estadisticas {
  const propios = estado.bitacora.filter((entrada) => entrada.bando === bando);
  const aciertos = propios.filter((entrada) => esAcierto(entrada.resultado)).length;
  const hundidos = propios.filter((entrada) => entrada.resultado.tipo === 'hundido').length;

  return {
    disparos: propios.length,
    aciertos,
    hundidos,
    precision: propios.length === 0 ? 0 : Math.round((aciertos / propios.length) * 100),
  };
}
