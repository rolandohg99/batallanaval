'use client';

import { useEffect, useState } from 'react';
import { Boton } from '../ui/Boton';
import { llamarApi } from '@/lib/api';
import { usePartida } from '@/lib/estado/usePartida';
import { useSalaOnline } from '@/lib/estado/useSalaOnline';
import { useSesion } from '@/lib/estado/useSesion';
import { T } from '@/lib/textos';

interface ResumenPartida {
  id: string;
  codigo: string;
  rival: string;
  ganada: boolean;
  disparos: number;
  precision: number;
  terminadaEn: string;
}

interface FilaRanking {
  usuarioId: string;
  apodo: string;
  jugadas: number;
  ganadas: number;
  porcentaje: number;
}

export function Lobby() {
  const usuario = useSesion((e) => e.usuario);
  const token = useSesion((e) => e.token);
  const cerrarSesion = useSesion((e) => e.cerrarSesion);

  const conectado = useSalaOnline((e) => e.conectado);
  const error = useSalaOnline((e) => e.error);
  const codigo = useSalaOnline((e) => e.codigoPendiente);
  const ponerCodigo = useSalaOnline((e) => e.ponerCodigo);
  const crearSala = useSalaOnline((e) => e.crearSala);
  const unirse = useSalaOnline((e) => e.unirse);
  const desconectar = useSalaOnline((e) => e.desconectar);

  const reglas = usePartida((e) => e.reglas);
  const irAlMenu = usePartida((e) => e.irAlMenu);

  const [historial, setHistorial] = useState<ResumenPartida[]>([]);
  const [ranking, setRanking] = useState<FilaRanking[]>([]);

  useEffect(() => {
    if (!token) return;
    void llamarApi<ResumenPartida[]>('/partidas/mias', { token })
      .then(setHistorial)
      .catch(() => setHistorial([]));
    void llamarApi<FilaRanking[]>('/partidas/ranking')
      .then(setRanking)
      .catch(() => setRanking([]));
  }, [token]);

  function salir() {
    desconectar();
    cerrarSesion();
    irAlMenu();
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-espuma">{T.online.lobby}</h1>
          <p className="text-sm text-acero">
            {usuario?.apodo} ·{' '}
            <span className={conectado ? 'text-espuma' : 'text-baliza'}>
              {conectado ? 'conectado' : T.online.conectando}
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <Boton variante="fantasma" onClick={irAlMenu}>
            {T.menu.volver}
          </Boton>
          <Boton variante="fantasma" onClick={salir}>
            {T.online.cerrarSesion}
          </Boton>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="panel flex flex-col gap-3 p-4">
          <h2 className="text-sm font-semibold text-slate-100">{T.online.crearSala}</h2>
          <p className="text-xs text-acero">
            Se genera un código que puedes pasarle a quien quieras.
          </p>
          <Boton
            variante="principal"
            onClick={() => crearSala(reglas)}
            disabled={!conectado}
            className="py-3"
          >
            {T.online.crearSala}
          </Boton>
        </section>

        <section className="panel flex flex-col gap-3 p-4">
          <h2 className="text-sm font-semibold text-slate-100">{T.online.unirseSala}</h2>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-acero">{T.online.codigo}</span>
            <input
              value={codigo}
              onChange={(evento) => ponerCodigo(evento.target.value)}
              placeholder="ABC123"
              inputMode="text"
              className="rounded-lg border border-cubierta bg-casco px-3 py-2 text-center font-mono text-lg tracking-[0.3em] text-slate-100 outline-none focus:border-espuma"
            />
          </label>
          <p className="text-xs text-acero">{T.online.codigoAyuda}</p>
          <Boton
            onClick={() => unirse(codigo)}
            disabled={!conectado || codigo.length < 6}
            className="py-3"
          >
            {T.online.entrar}
          </Boton>
        </section>
      </div>

      <div aria-live="polite" className="mt-3 min-h-[1.25rem] text-center text-sm text-baliza">
        {error}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <section className="panel p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-acero">
            {T.online.historial}
          </h2>
          {historial.length === 0 ? (
            <p className="text-sm text-acero/70">{T.online.sinPartidas}</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {historial.map((partida) => (
                <li key={partida.id} className="flex items-center justify-between gap-2">
                  <span className={partida.ganada ? 'text-espuma' : 'text-fuego'}>
                    {partida.ganada ? T.online.ganada : T.online.perdida}
                  </span>
                  <span className="text-acero">
                    {T.online.contra} {partida.rival} · {partida.disparos} disparos ·{' '}
                    {partida.precision}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-acero">
            {T.online.ranking}
          </h2>
          {ranking.length === 0 ? (
            <p className="text-sm text-acero/70">{T.online.sinRanking}</p>
          ) : (
            <ol className="space-y-2 text-sm">
              {ranking.map((fila, indice) => (
                <li key={fila.usuarioId} className="flex items-center justify-between gap-2">
                  <span className="text-slate-200">
                    {indice + 1}. {fila.apodo}
                  </span>
                  <span className="text-acero">
                    {fila.ganadas}/{fila.jugadas} · {fila.porcentaje}%
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}
