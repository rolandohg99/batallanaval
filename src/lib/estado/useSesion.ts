'use client';

import { create } from 'zustand';
import { ErrorApi, llamarApi } from '@/lib/api';

export interface UsuarioSesion {
  id: string;
  apodo: string;
  correo: string;
}

interface RespuestaAuth {
  token: string;
  usuario: UsuarioSesion;
}

/**
 * El token se guarda en `localStorage`.
 *
 * Es vulnerable a XSS, a diferencia de una cookie `HttpOnly`. Se acepta aquí
 * porque el front y la API viven en dominios distintos —lo que complica las
 * cookies— y porque un token robado solo permite jugar partidas: no hay pagos,
 * ni datos personales más allá del correo, ni permisos administrativos.
 */
const CLAVE_TOKEN = 'naval.token';

function leerToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(CLAVE_TOKEN);
}

interface Sesion {
  token: string | null;
  usuario: UsuarioSesion | null;
  cargando: boolean;
  error: string | null;

  restaurar: () => Promise<void>;
  registrar: (apodo: string, correo: string, contrasena: string) => Promise<boolean>;
  iniciarSesion: (correo: string, contrasena: string) => Promise<boolean>;
  cerrarSesion: () => void;
  limpiarError: () => void;
}

export const useSesion = create<Sesion>((set) => ({
  token: null,
  usuario: null,
  cargando: false,
  error: null,

  /** Al abrir la app: si hay token guardado, se comprueba contra la API. */
  restaurar: async () => {
    const token = leerToken();
    if (!token) return;

    set({ cargando: true });
    try {
      const usuario = await llamarApi<UsuarioSesion>('/auth/yo', { token });
      set({ token, usuario, cargando: false });
    } catch {
      // Token caducado o inválido: se descarta sin molestar al usuario.
      window.localStorage.removeItem(CLAVE_TOKEN);
      set({ token: null, usuario: null, cargando: false });
    }
  },

  registrar: async (apodo, correo, contrasena) =>
    autenticar(set, '/auth/registro', { apodo, correo, contrasena }),

  iniciarSesion: async (correo, contrasena) =>
    autenticar(set, '/auth/login', { correo, contrasena }),

  cerrarSesion: () => {
    window.localStorage.removeItem(CLAVE_TOKEN);
    set({ token: null, usuario: null, error: null });
  },

  limpiarError: () => set({ error: null }),
}));

async function autenticar(
  set: (parcial: Partial<Sesion>) => void,
  ruta: string,
  cuerpo: Record<string, string>,
): Promise<boolean> {
  set({ cargando: true, error: null });
  try {
    const { token, usuario } = await llamarApi<RespuestaAuth>(ruta, {
      metodo: 'POST',
      cuerpo,
    });
    window.localStorage.setItem(CLAVE_TOKEN, token);
    set({ token, usuario, cargando: false });
    return true;
  } catch (error) {
    set({
      cargando: false,
      error:
        error instanceof ErrorApi
          ? error.message
          : 'No se pudo conectar con el servidor',
    });
    return false;
  }
}
