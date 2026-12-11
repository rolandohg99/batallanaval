'use client';

import Link from 'next/link';
import { Boton } from './ui/Boton';
import { usePartida } from '@/lib/estado/usePartida';
import type { NivelIA } from 'naval-core';
import { T } from '@/lib/textos';

const NIVELES: NivelIA[] = ['grumete', 'oficial', 'almirante'];

export function Menu() {
  const nivel = usePartida((e) => e.nivel);
  const reglas = usePartida((e) => e.reglas);
  const sonido = usePartida((e) => e.sonido);
  const elegirNivel = usePartida((e) => e.elegirNivel);
  const alternarRegla = usePartida((e) => e.alternarRegla);
  const alternarSonido = usePartida((e) => e.alternarSonido);
  const irADespliegue = usePartida((e) => e.irADespliegue);
  const irAOnline = usePartida((e) => e.irAOnline);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center gap-8 px-5 py-10">
      <header className="text-center">
        <h1 className="text-4xl font-black tracking-tight text-espuma sm:text-5xl">
          {T.app.titulo}
        </h1>
        <p className="mt-2 text-sm text-acero">{T.app.lema}</p>
      </header>

      <section className="panel p-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-acero">
          {T.menu.dificultad}
        </h2>
        <div className="grid gap-2">
          {NIVELES.map((clave) => {
            const activo = nivel === clave;
            return (
              <button
                key={clave}
                type="button"
                onClick={() => elegirNivel(clave)}
                aria-pressed={activo}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  activo
                    ? 'border-espuma bg-mar/30'
                    : 'border-cubierta hover:border-mar hover:bg-mar/10'
                }`}
              >
                <span className="block text-sm font-semibold text-slate-100">
                  {T.niveles[clave].nombre}
                </span>
                <span className="block text-xs text-acero">
                  {T.niveles[clave].descripcion}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-acero">
          {T.menu.reglas}
        </h2>
        <div className="space-y-2">
          <Interruptor
            activo={reglas.disparoExtraAlAcertar}
            titulo={T.reglas.disparoExtra}
            detalle={T.reglas.disparoExtraDetalle}
            onCambiar={() => alternarRegla('disparoExtraAlAcertar')}
          />
          <Interruptor
            activo={reglas.prohibirAdyacencia}
            titulo={T.reglas.prohibirAdyacencia}
            detalle={T.reglas.prohibirAdyacenciaDetalle}
            onCambiar={() => alternarRegla('prohibirAdyacencia')}
          />
          <Interruptor
            activo={sonido}
            titulo="Sonido"
            detalle="Cañones, salpicaduras y cornetas."
            onCambiar={alternarSonido}
          />
        </div>
      </section>

      <div className="flex flex-col gap-3">
        <Boton variante="principal" onClick={irADespliegue} className="py-3 text-base">
          {T.menu.jugar}
        </Boton>
        <Boton onClick={irAOnline} className="py-3 text-base">
          ⚔ {T.online.jugarOnline}
        </Boton>
        <Link
          href="/como-jugar"
          className="text-center text-sm text-acero underline-offset-4 hover:text-espuma hover:underline"
        >
          {T.menu.comoJugar}
        </Link>
      </div>
    </main>
  );
}

function Interruptor({
  activo,
  titulo,
  detalle,
  onCambiar,
}: {
  activo: boolean;
  titulo: string;
  detalle: string;
  onCambiar: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={onCambiar}
      className="flex w-full items-center justify-between gap-3 rounded-lg border border-cubierta p-3 text-left transition-colors hover:border-mar"
    >
      <span>
        <span className="block text-sm font-medium text-slate-100">{titulo}</span>
        <span className="block text-xs text-acero">{detalle}</span>
      </span>
      <span
        aria-hidden
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          activo ? 'bg-espuma' : 'bg-cubierta'
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-casco transition-all ${
            activo ? 'left-6' : 'left-1'
          }`}
        />
      </span>
    </button>
  );
}
