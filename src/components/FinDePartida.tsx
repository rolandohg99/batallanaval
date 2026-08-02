'use client';

import { Boton } from './ui/Boton';
import { usePartida } from '@/lib/estado/usePartida';
import { estadisticas } from '@/lib/juego/partida';
import type { EstadoPartida } from '@/lib/juego/tipos';
import { T } from '@/lib/textos';

export function FinDePartida({ partida }: { partida: EstadoPartida }) {
  const revancha = usePartida((e) => e.revancha);
  const irAlMenu = usePartida((e) => e.irAlMenu);
  const volverADesplegar = usePartida((e) => e.volverADesplegar);

  const gano = partida.ganador === 'jugador';
  const propias = estadisticas(partida, 'jugador');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-fin"
      className="fixed inset-0 z-50 flex items-center justify-center bg-casco/85 p-4 backdrop-blur-sm"
    >
      <div className="panel w-full max-w-sm p-6 text-center">
        <h2
          id="titulo-fin"
          className={`text-3xl font-black ${gano ? 'text-espuma' : 'text-fuego'}`}
        >
          {gano ? T.fin.victoria : T.fin.derrota}
        </h2>
        <p className="mt-1 text-sm text-acero">
          {gano ? T.fin.victoriaDetalle : T.fin.derrotaDetalle}
        </p>

        <dl className="my-6 grid grid-cols-3 gap-2">
          <Dato titulo={T.fin.disparos} valor={String(propias.disparos)} />
          <Dato titulo={T.fin.aciertos} valor={String(propias.aciertos)} />
          <Dato titulo={T.fin.precision} valor={`${propias.precision}%`} />
        </dl>

        <div className="flex flex-col gap-2">
          <Boton variante="principal" onClick={revancha} className="py-3">
            {T.fin.revancha}
          </Boton>
          <Boton onClick={volverADesplegar}>{T.despliegue.titulo}</Boton>
          <Boton variante="fantasma" onClick={irAlMenu}>
            {T.fin.alMenu}
          </Boton>
        </div>
      </div>
    </div>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-lg border border-cubierta py-2">
      <dt className="text-[0.65rem] uppercase tracking-wider text-acero">{titulo}</dt>
      <dd className="text-lg font-bold text-slate-100">{valor}</dd>
    </div>
  );
}
