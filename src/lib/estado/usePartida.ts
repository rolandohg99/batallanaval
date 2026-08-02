'use client';

import { create } from 'zustand';
import { flotaAleatoria } from '@/lib/juego/colocacion';
import { FLOTA, REGLAS_POR_DEFECTO } from '@/lib/juego/constantes';
import { elegirDisparo } from '@/lib/juego/ia';
import { crearPartida, disparoDe, flotaCompleta } from '@/lib/juego/partida';
import { rngDelReloj } from '@/lib/juego/rng';
import {
  colocarBarco,
  crearTablero,
  puedeColocar,
  quitarBarco,
  reiniciarTablero,
  vistaDe,
  yaDisparado,
} from '@/lib/juego/tablero';
import type {
  Coord,
  EstadoPartida,
  NivelIA,
  Orientacion,
  ReglasPartida,
  ResultadoDisparo,
  Tablero,
  TipoBarco,
} from '@/lib/juego/tipos';
import { activarSonido, reproducir } from '@/lib/sonido';
import { T } from '@/lib/textos';

const rng = rngDelReloj();

export type Pantalla = 'menu' | 'despliegue' | 'combate';

function siguienteSinColocar(tablero: Tablero): TipoBarco | null {
  const colocados = new Set(tablero.barcos.map((barco) => barco.tipo));
  return FLOTA.find((definicion) => !colocados.has(definicion.tipo))?.tipo ?? null;
}

function sonarResultado(resultado: ResultadoDisparo): void {
  if (resultado.tipo === 'agua') reproducir('agua');
  else if (resultado.tipo === 'tocado') reproducir('tocado');
  else if (resultado.tipo === 'hundido') reproducir('hundido');
}

interface Tienda {
  pantalla: Pantalla;
  nivel: NivelIA;
  reglas: ReglasPartida;
  sonido: boolean;

  /** Despliegue */
  tableroJugador: Tablero;
  barcoActivo: TipoBarco | null;
  orientacion: Orientacion;
  aviso: string | null;

  /** Combate */
  partida: EstadoPartida | null;

  irAlMenu: () => void;
  irADespliegue: () => void;
  elegirNivel: (nivel: NivelIA) => void;
  alternarRegla: (clave: keyof ReglasPartida) => void;
  alternarSonido: () => void;

  seleccionarBarco: (tipo: TipoBarco) => void;
  rotar: () => void;
  colocarEn: (coord: Coord) => void;
  retirarBarco: (tipo: TipoBarco) => void;
  desplegarAlAzar: () => void;
  limpiarDespliegue: () => void;
  comenzarCombate: () => void;

  dispararEn: (coord: Coord) => void;
  jugadaIA: () => void;
  revancha: () => void;
  volverADesplegar: () => void;
  limpiarAviso: () => void;
}

export const usePartida = create<Tienda>((set, get) => ({
  pantalla: 'menu',
  nivel: 'oficial',
  reglas: REGLAS_POR_DEFECTO,
  sonido: true,

  tableroJugador: crearTablero(),
  barcoActivo: FLOTA[0]?.tipo ?? null,
  orientacion: 'horizontal',
  aviso: null,

  partida: null,

  irAlMenu: () => set({ pantalla: 'menu', partida: null, aviso: null }),

  irADespliegue: () => {
    reproducir('clic');
    const tablero = crearTablero();
    set({
      pantalla: 'despliegue',
      tableroJugador: tablero,
      barcoActivo: siguienteSinColocar(tablero),
      partida: null,
      aviso: null,
    });
  },

  elegirNivel: (nivel) => {
    reproducir('clic');
    set({ nivel });
  },

  alternarRegla: (clave) => {
    reproducir('clic');
    const { reglas, tableroJugador } = get();
    const siguientes = { ...reglas, [clave]: !reglas[clave] };
    // Endurecer la separación puede invalidar un despliegue ya hecho: se limpia.
    const invalidaDespliegue =
      clave === 'prohibirAdyacencia' && siguientes.prohibirAdyacencia;
    const tablero = invalidaDespliegue ? crearTablero() : tableroJugador;

    set({
      reglas: siguientes,
      tableroJugador: tablero,
      barcoActivo: siguienteSinColocar(tablero),
    });
  },

  alternarSonido: () => {
    const siguiente = !get().sonido;
    activarSonido(siguiente);
    set({ sonido: siguiente });
    if (siguiente) reproducir('clic');
  },

  seleccionarBarco: (tipo) => {
    reproducir('clic');
    set({ barcoActivo: tipo, aviso: null });
  },

  rotar: () =>
    set((estado) => ({
      orientacion: estado.orientacion === 'horizontal' ? 'vertical' : 'horizontal',
    })),

  colocarEn: (coord) => {
    const { tableroJugador, barcoActivo, orientacion, reglas } = get();
    if (!barcoActivo) return;

    const definicion = FLOTA.find((barco) => barco.tipo === barcoActivo);
    if (!definicion) return;

    if (!puedeColocar(tableroJugador, coord, definicion.tamano, orientacion, reglas)) {
      set({ aviso: T.despliegue.noCabe });
      return;
    }

    const tablero = colocarBarco(tableroJugador, definicion, coord, orientacion, reglas);
    reproducir('colocar');
    set({
      tableroJugador: tablero,
      barcoActivo: siguienteSinColocar(tablero),
      aviso: null,
    });
  },

  retirarBarco: (tipo) => {
    reproducir('clic');
    const tablero = quitarBarco(get().tableroJugador, tipo);
    set({ tableroJugador: tablero, barcoActivo: tipo, aviso: null });
  },

  desplegarAlAzar: () => {
    reproducir('colocar');
    const tablero = flotaAleatoria(rng, get().reglas);
    set({ tableroJugador: tablero, barcoActivo: null, aviso: null });
  },

  limpiarDespliegue: () => {
    reproducir('clic');
    const tablero = crearTablero();
    set({ tableroJugador: tablero, barcoActivo: siguienteSinColocar(tablero), aviso: null });
  },

  comenzarCombate: () => {
    const { tableroJugador, nivel, reglas } = get();
    if (!flotaCompleta(tableroJugador)) {
      set({ aviso: T.despliegue.faltan(FLOTA.length - tableroJugador.barcos.length) });
      return;
    }
    reproducir('clic');
    set({
      pantalla: 'combate',
      aviso: null,
      partida: crearPartida({
        tableroJugador,
        tableroIA: flotaAleatoria(rng, reglas),
        nivel,
        reglas,
      }),
    });
  },

  dispararEn: (coord) => {
    const { partida } = get();
    if (!partida || partida.fase !== 'jugando' || partida.turno !== 'jugador') return;

    if (yaDisparado(partida.tableroIA, coord)) {
      set({ aviso: T.combate.yaDisparaste });
      return;
    }

    const siguiente = disparoDe(partida, 'jugador', coord);
    const ultima = siguiente.bitacora[siguiente.bitacora.length - 1];
    if (ultima) sonarResultado(ultima.resultado);
    if (siguiente.fase === 'fin') reproducir('victoria');

    set({ partida: siguiente, aviso: null });
  },

  jugadaIA: () => {
    const { partida, nivel } = get();
    if (!partida || partida.fase !== 'jugando' || partida.turno !== 'ia') return;

    // La IA solo ve la proyección del tablero: sus disparos y lo que ya hundió.
    const coord = elegirDisparo(vistaDe(partida.tableroJugador), nivel, rng);
    const siguiente = disparoDe(partida, 'ia', coord);
    const ultima = siguiente.bitacora[siguiente.bitacora.length - 1];
    if (ultima) sonarResultado(ultima.resultado);
    if (siguiente.fase === 'fin') reproducir('derrota');

    set({ partida: siguiente });
  },

  revancha: () => {
    const { tableroJugador, nivel, reglas } = get();
    reproducir('clic');
    set({
      partida: crearPartida({
        tableroJugador: reiniciarTablero(tableroJugador),
        tableroIA: flotaAleatoria(rng, reglas),
        nivel,
        reglas,
      }),
      aviso: null,
    });
  },

  volverADesplegar: () => {
    reproducir('clic');
    const tablero = reiniciarTablero(get().tableroJugador);
    set({
      pantalla: 'despliegue',
      partida: null,
      tableroJugador: tablero,
      barcoActivo: siguienteSinColocar(tablero),
      aviso: null,
    });
  },

  limpiarAviso: () => set({ aviso: null }),
}));
