'use client';

import { useEffect, useState } from 'react';
import { Tablero } from './Tablero';
import { Boton } from './ui/Boton';
import { usePartida } from '@/lib/estado/usePartida';
import { FLOTA } from '@/lib/juego/constantes';
import { celdasDeColocacion, clave, puedeColocar } from '@/lib/juego/tablero';
import type { Coord } from '@/lib/juego/tipos';
import { T } from '@/lib/textos';

export function ColocarFlota() {
  const tablero = usePartida((e) => e.tableroJugador);
  const barcoActivo = usePartida((e) => e.barcoActivo);
  const orientacion = usePartida((e) => e.orientacion);
  const reglas = usePartida((e) => e.reglas);
  const aviso = usePartida((e) => e.aviso);
  const seleccionarBarco = usePartida((e) => e.seleccionarBarco);
  const rotar = usePartida((e) => e.rotar);
  const colocarEn = usePartida((e) => e.colocarEn);
  const retirarBarco = usePartida((e) => e.retirarBarco);
  const desplegarAlAzar = usePartida((e) => e.desplegarAlAzar);
  const limpiarDespliegue = usePartida((e) => e.limpiarDespliegue);
  const comenzarCombate = usePartida((e) => e.comenzarCombate);
  const irAlMenu = usePartida((e) => e.irAlMenu);

  const [sobre, setSobre] = useState<Coord | null>(null);

  useEffect(() => {
    function alPulsar(evento: KeyboardEvent) {
      if (evento.key === 'r' || evento.key === 'R') rotar();
    }
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [rotar]);

  const definicion = FLOTA.find((barco) => barco.tipo === barcoActivo);
  const previsualizacion =
    definicion && sobre
      ? {
          claves: new Set(
            celdasDeColocacion(sobre, definicion.tamano, orientacion).map(clave),
          ),
          valida: puedeColocar(tablero, sobre, definicion.tamano, orientacion, reglas),
        }
      : null;

  const faltan = FLOTA.length - tablero.barcos.length;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-espuma">{T.despliegue.titulo}</h1>
          <p className="text-sm text-acero">
            <span className="hidden sm:inline">{T.despliegue.ayuda}</span>
            <span className="sm:hidden">{T.despliegue.ayudaTactil}</span>
          </p>
        </div>
        <Boton variante="fantasma" onClick={irAlMenu}>
          {T.menu.volver}
        </Boton>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="panel p-3">
          <Tablero
            tablero={tablero}
            revelarBarcos
            interactivo
            etiqueta={T.accesibilidad.tableroPropio}
            previsualizacion={previsualizacion}
            onCelda={colocarEn}
            onEntrarCelda={setSobre}
          />
        </div>

        <aside className="flex flex-col gap-3">
          <section className="panel p-3">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-acero">
              {T.combate.tuFlota}
            </h2>
            <ul className="space-y-1.5">
              {FLOTA.map((barco) => {
                const colocado = tablero.barcos.some((b) => b.tipo === barco.tipo);
                const activo = barcoActivo === barco.tipo;

                return (
                  <li key={barco.tipo} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => seleccionarBarco(barco.tipo)}
                      aria-pressed={activo}
                      className={`flex flex-1 items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors ${
                        activo
                          ? 'border-espuma bg-mar/30'
                          : 'border-cubierta hover:border-mar'
                      } ${colocado ? 'text-acero' : 'text-slate-100'}`}
                    >
                      <span>{barco.nombre}</span>
                      <span className="flex gap-[2px]" aria-hidden>
                        {Array.from({ length: barco.tamano }, (_, i) => (
                          <span
                            key={i}
                            className={`h-2.5 w-2.5 rounded-[2px] ${
                              colocado ? 'bg-espuma/70' : 'bg-cubierta'
                            }`}
                          />
                        ))}
                      </span>
                    </button>
                    {colocado && (
                      <Boton
                        variante="fantasma"
                        onClick={() => retirarBarco(barco.tipo)}
                        className="px-2 py-1 text-xs"
                        aria-label={`${T.despliegue.quitar} ${barco.nombre}`}
                      >
                        ✕
                      </Boton>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="grid grid-cols-2 gap-2">
            <Boton onClick={rotar}>
              {orientacion === 'horizontal' ? '↔' : '↕'} {T.despliegue.rotar}
            </Boton>
            <Boton onClick={desplegarAlAzar}>{T.despliegue.alAzar}</Boton>
            <Boton variante="fantasma" onClick={limpiarDespliegue} className="col-span-2">
              {T.despliegue.limpiar}
            </Boton>
          </div>

          <div aria-live="polite" className="min-h-[1.25rem] text-center text-sm">
            {aviso ? (
              <span className="text-baliza">{aviso}</span>
            ) : faltan > 0 ? (
              <span className="text-acero">{T.despliegue.faltan(faltan)}</span>
            ) : null}
          </div>

          <Boton
            variante="principal"
            onClick={comenzarCombate}
            disabled={faltan > 0}
            className="py-3 text-base"
          >
            {T.despliegue.listo}
          </Boton>
        </aside>
      </div>
    </main>
  );
}
