'use client';

import { useEffect } from 'react';
import { Autenticacion } from './Autenticacion';
import { Lobby } from './Lobby';
import { SalaOnline } from './SalaOnline';
import { useSalaOnline } from '@/lib/estado/useSalaOnline';
import { useSesion } from '@/lib/estado/useSesion';
import { T } from '@/lib/textos';

/**
 * Punto de entrada del modo online: restaura la sesión, abre el socket y
 * decide qué pantalla toca. Todo lo que hay debajo asume que ya hay usuario.
 */
export function Online() {
  const usuario = useSesion((e) => e.usuario);
  const token = useSesion((e) => e.token);
  const cargando = useSesion((e) => e.cargando);
  const restaurar = useSesion((e) => e.restaurar);

  const estado = useSalaOnline((e) => e.estado);
  const conectar = useSalaOnline((e) => e.conectar);
  const desconectar = useSalaOnline((e) => e.desconectar);

  // Un token guardado no vale si la API lo ha invalidado: se comprueba siempre.
  useEffect(() => {
    void restaurar();
  }, [restaurar]);

  useEffect(() => {
    if (token) conectar(token);
  }, [token, conectar]);

  // Al salir del modo online se cierra el socket: dejarlo abierto mantendría al
  // jugador ocupando una sala sin que él lo sepa.
  useEffect(() => () => desconectar(), [desconectar]);

  if (cargando && !usuario) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="animate-pulso text-acero">{T.online.conectando}</p>
      </main>
    );
  }

  if (!usuario) return <Autenticacion />;
  if (!estado) return <Lobby />;
  return <SalaOnline estado={estado} />;
}
