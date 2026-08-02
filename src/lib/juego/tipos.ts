/**
 * Tipos del motor de juego.
 *
 * Este módulo (y todo `lib/juego`) es TypeScript puro: sin React, sin DOM y sin
 * `Math.random`. Así se puede probar de forma determinista y, en la Fase 2,
 * ejecutar el mismo motor en el servidor como árbitro autoritativo.
 */

export type Orientacion = 'horizontal' | 'vertical';

/** Posición en el tablero. Ambos índices van de 0 a TAMANO_TABLERO - 1. */
export interface Coord {
  fila: number;
  col: number;
}

export type TipoBarco =
  | 'portaaviones'
  | 'acorazado'
  | 'crucero'
  | 'submarino'
  | 'destructor';

export interface DefinicionBarco {
  tipo: TipoBarco;
  nombre: string;
  tamano: number;
}

export interface Barco {
  id: string;
  tipo: TipoBarco;
  tamano: number;
  origen: Coord;
  orientacion: Orientacion;
  /** Paralelo a las celdas del barco, desde el origen hacia el final. */
  impactos: boolean[];
}

export type MarcaDisparo = 'agua' | 'tocado';

export interface Tablero {
  barcos: Barco[];
  /** Clave "fila,col" → marca. Solo contiene celdas ya disparadas. */
  disparos: Record<string, MarcaDisparo>;
}

export type ResultadoDisparo =
  | { tipo: 'repetido'; coord: Coord }
  | { tipo: 'agua'; coord: Coord }
  | { tipo: 'tocado'; coord: Coord; barcoId: string }
  | { tipo: 'hundido'; coord: Coord; barcoId: string; celdas: Coord[] };

export type Bando = 'jugador' | 'ia';
export type Fase = 'colocando' | 'jugando' | 'fin';
export type NivelIA = 'grumete' | 'oficial' | 'almirante';

export interface ReglasPartida {
  /** Variante: acertar concede otro disparo. Por defecto false (turno alterno). */
  disparoExtraAlAcertar: boolean;
  /** Variante rusa: los barcos no pueden tocarse ni en diagonal. Por defecto false. */
  prohibirAdyacencia: boolean;
}

export interface EntradaBitacora {
  bando: Bando;
  resultado: ResultadoDisparo;
}

export interface EstadoPartida {
  fase: Fase;
  turno: Bando;
  nivel: NivelIA;
  reglas: ReglasPartida;
  /** Flota del jugador. La IA dispara contra este tablero. */
  tableroJugador: Tablero;
  /** Flota de la IA. El jugador dispara contra este tablero. */
  tableroIA: Tablero;
  bitacora: EntradaBitacora[];
  ganador: Bando | null;
}

/**
 * Proyección de un tablero con **solo lo que el rival puede saber legítimamente**:
 * sus propios disparos y los barcos que ya hundió. Nunca incluye posiciones de
 * barcos a flote. La IA recibe exclusivamente esta vista, de modo que hacer
 * trampa es imposible por construcción, no por disciplina.
 */
export interface VistaRival {
  disparos: Record<string, MarcaDisparo>;
  hundidos: { tipo: TipoBarco; tamano: number; celdas: Coord[] }[];
  /** Tamaños de los barcos que siguen a flote, de mayor a menor. */
  tamanosAFlote: number[];
}
