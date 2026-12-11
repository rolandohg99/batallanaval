'use client';

import { useEffect } from 'react';
import { FinDePartida } from './FinDePartida';
import { PanelFlota } from './PanelFlota';
import { RegistroDisparos } from './RegistroDisparos';
import { Tablero } from './Tablero';
import { Boton } from './ui/Boton';
import { usePartida } from '@/lib/estado/usePartida';
import { T, describirDisparo } from '@/lib/textos';

/** Pausa antes de que responda la IA: sin ella los disparos se atropellan. */
const PAUSA_IA_MS = 700;

export function Combate() {
  const partida = usePartida((e) => e.partida);
  const aviso = usePartida((e) => e.aviso);
  const dispararEn = usePartida((e) => e.dispararEn);
  const jugadaIA = usePartida((e) => e.jugadaIA);
  const irAlMenu = usePartida((e) => e.irAlMenu);

  const esperandoIA = partida?.fase === 'jugando' && partida.turno === 'ia';

  useEffect(() => {
    if (!esperandoIA) return;
    const temporizador = setTimeout(jugadaIA, PAUSA_IA_MS);
    return () => clearTimeout(temporizador);
  }, [esperandoIA, partida, jugadaIA]);

  if (!partida) return null;

  const enJuego = partida.fase === 'jugando';

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p
          aria-live="polite"
          className={`text-base font-semibold ${
            esperandoIA ? 'animate-pulso text-baliza' : 'text-espuma'
          }`}
        >
          {enJuego && (esperandoIA ? T.combate.turnoRival : T.combate.tuTurno)}
        </p>
        <Boton variante="fantasma" onClick={irAlMenu}>
          {T.combate.rendirse}
        </Boton>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_16rem]">
        <section>
          <h2 className="mb-2 text-sm font-semibold text-acero">
            {T.combate.flotaEnemiga}
          </h2>
          <div className="panel p-3">
            <Tablero
              tablero={partida.tableroIA}
              revelarBarcos={false}
              interactivo={enJuego && !esperandoIA}
              etiqueta={T.accesibilidad.tableroEnemigo}
              onCelda={dispararEn}
            />
          </div>
          <div aria-live="polite" className="mt-1 min-h-[1.25rem] text-sm text-baliza">
            {aviso}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-acero">{T.combate.tuFlota}</h2>
          <div className="panel p-3">
            <Tablero
              tablero={partida.tableroJugador}
              revelarBarcos
              interactivo={false}
              etiqueta={T.accesibilidad.tableroPropio}
            />
          </div>
        </section>

        <aside className="flex flex-col gap-3">
          <PanelFlota
            tablero={partida.tableroIA}
            titulo={T.combate.flotaEnemiga}
            revelarDanos={false}
          />
          <PanelFlota
            tablero={partida.tableroJugador}
            titulo={T.combate.tuFlota}
            revelarDanos
          />
          <RegistroDisparos
            entradas={partida.bitacora.map((entrada, indice) => ({
              clave: indice,
              autor: entrada.bando === 'jugador' ? 'Tú' : 'Enemigo',
              texto: describirDisparo(entrada.resultado),
              tipo: entrada.resultado.tipo,
            }))}
          />
        </aside>
      </div>

      {partida.fase === 'fin' && <FinDePartida partida={partida} />}
    </main>
  );
}
