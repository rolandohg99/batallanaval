'use client';

import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import {
  EVENTOS,
  FLOTA,
  type BarcoDesplegado,
  type Coord,
  type ErrorSala,
  type EstadoSala,
  type ReglasPartida,
  type Tablero,
} from 'naval-core';
import { URL_API } from '@/lib/api';
import { reproducir } from '@/lib/sonido';

/**
 * Conexión con la sala online.
 *
 * El servidor manda el estado completo en cada cambio, así que aquí no hay
 * lógica de juego: solo se guarda lo último que llegó. Cualquier regla que se
 * reimplementase en el cliente podría discrepar de la del servidor, y el
 * servidor es quien manda.
 */
interface SalaOnline {
  socket: Socket | null;
  conectado: boolean;
  estado: EstadoSala | null;
  error: string | null;
  /** Código tecleado por el usuario antes de entrar. */
  codigoPendiente: string;

  conectar: (token: string) => void;
  desconectar: () => void;
  crearSala: (reglas?: ReglasPartida) => void;
  unirse: (codigo: string) => void;
  desplegar: (tablero: Tablero) => void;
  disparar: (coord: Coord) => void;
  abandonar: () => void;
  salirDeSala: () => void;
  ponerCodigo: (codigo: string) => void;
  limpiarError: () => void;
}

/** Traduce el tablero local al formato que espera el servidor. */
function aDespliegue(tablero: Tablero): BarcoDesplegado[] {
  return tablero.barcos.map((barco) => ({
    tipo: barco.tipo,
    origen: barco.origen,
    orientacion: barco.orientacion,
  }));
}

export const useSalaOnline = create<SalaOnline>((set, get) => ({
  socket: null,
  conectado: false,
  estado: null,
  error: null,
  codigoPendiente: '',

  conectar: (token) => {
    if (get().socket) return;

    const socket = io(URL_API, {
      auth: { token },
      transports: ['websocket'],
    });

    socket.on('connect', () => {
      set({ conectado: true, error: null });
      // Si veníamos de una sala, la reanudamos tras una reconexión.
      const codigo = get().estado?.codigo;
      if (codigo) socket.emit(EVENTOS.REANUDAR, { codigo });
    });

    socket.on('disconnect', () => set({ conectado: false }));

    socket.on('connect_error', () =>
      set({ error: 'No se pudo conectar con el servidor', conectado: false }),
    );

    socket.on(EVENTOS.ESTADO, (estado: EstadoSala) => {
      const anterior = get().estado;
      sonarCambio(anterior, estado);
      set({ estado, error: null });
    });

    socket.on(EVENTOS.ERROR, (error: ErrorSala) => set({ error: error.mensaje }));

    set({ socket });
  },

  desconectar: () => {
    get().socket?.disconnect();
    set({ socket: null, conectado: false, estado: null, error: null });
  },

  crearSala: (reglas) => get().socket?.emit(EVENTOS.CREAR, { reglas }),

  unirse: (codigo) =>
    get().socket?.emit(EVENTOS.UNIRSE, { codigo: codigo.trim().toUpperCase() }),

  desplegar: (tablero) => {
    const codigo = get().estado?.codigo;
    if (!codigo) return;
    if (tablero.barcos.length !== FLOTA.length) return;
    get().socket?.emit(EVENTOS.DESPLEGAR, { codigo, barcos: aDespliegue(tablero) });
  },

  disparar: (coord) => {
    const codigo = get().estado?.codigo;
    if (!codigo) return;
    get().socket?.emit(EVENTOS.DISPARAR, { codigo, coord });
  },

  abandonar: () => {
    const codigo = get().estado?.codigo;
    if (codigo) get().socket?.emit(EVENTOS.ABANDONAR, { codigo });
  },

  salirDeSala: () => set({ estado: null, error: null, codigoPendiente: '' }),

  ponerCodigo: (codigo) =>
    set({ codigoPendiente: codigo.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) }),

  limpiarError: () => set({ error: null }),
}));

/** Suena solo lo que ha cambiado respecto al estado anterior. */
function sonarCambio(anterior: EstadoSala | null, actual: EstadoSala): void {
  if (!anterior) return;

  if (actual.bitacora.length > anterior.bitacora.length) {
    const ultima = actual.bitacora[actual.bitacora.length - 1];
    if (ultima?.resultado.tipo === 'agua') reproducir('agua');
    else if (ultima?.resultado.tipo === 'tocado') reproducir('tocado');
    else if (ultima?.resultado.tipo === 'hundido') reproducir('hundido');
  }

  if (anterior.fase !== 'fin' && actual.fase === 'fin') {
    reproducir(actual.ganador === actual.tuBando ? 'victoria' : 'derrota');
  }
}
