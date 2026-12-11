'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  celdasDeColocacion,
  clave,
  colocarBarco,
  crearTablero,
  flotaAleatoria,
  FLOTA,
  puedeColocar,
  quitarBarco,
  rngDelReloj,
  tableroDesdeVista,
  type Coord,
  type EstadoSala,
  type Orientacion,
  type Tablero as TableroJuego,
  type TipoBarco,
} from 'naval-core';
import { PanelFlota } from '../PanelFlota';
import { RegistroDisparos } from '../RegistroDisparos';
import { Tablero } from '../Tablero';
import { Boton } from '../ui/Boton';
import { useSalaOnline } from '@/lib/estado/useSalaOnline';
import { T, describirResultadoPublico } from '@/lib/textos';

const rng = rngDelReloj();

export function SalaOnline({ estado }: { estado: EstadoSala }) {
  if (estado.fase === 'esperando') return <EsperandoRival estado={estado} />;
  if (estado.fase === 'desplegando') return <DespliegueOnline estado={estado} />;
  return <CombateOnline estado={estado} />;
}

// ---------------------------------------------------------------------------

function EsperandoRival({ estado }: { estado: EstadoSala }) {
  const salir = useSalaOnline((e) => e.salirDeSala);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-5 text-center">
      <h1 className="text-2xl font-bold text-espuma">{T.online.esperandoRival}</h1>
      <div className="panel p-6">
        <p className="text-sm text-acero">{T.online.comparteCodigo}</p>
        <p className="mt-2 font-mono text-4xl font-black tracking-[0.4em] text-espuma">
          {estado.codigo}
        </p>
      </div>
      <p className="animate-pulso text-sm text-acero">{T.online.codigoAyuda}</p>
      <Boton variante="fantasma" onClick={salir}>
        {T.online.volverAlLobby}
      </Boton>
    </main>
  );
}

// ---------------------------------------------------------------------------

/**
 * Despliegue online.
 *
 * Mantiene su propio tablero en estado local hasta pulsar «Listo»: el servidor
 * solo recibe la flota completa, y hasta entonces no hay nada que sincronizar.
 */
function DespliegueOnline({ estado }: { estado: EstadoSala }) {
  const desplegar = useSalaOnline((e) => e.desplegar);
  const abandonar = useSalaOnline((e) => e.abandonar);
  const salir = useSalaOnline((e) => e.salirDeSala);

  const [tablero, setTablero] = useState<TableroJuego>(crearTablero);
  const [orientacion, setOrientacion] = useState<Orientacion>('horizontal');
  const [sobre, setSobre] = useState<Coord | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const activo: TipoBarco | null = useMemo(() => {
    const colocados = new Set(tablero.barcos.map((b) => b.tipo));
    return FLOTA.find((d) => !colocados.has(d.tipo))?.tipo ?? null;
  }, [tablero]);

  const [seleccionado, setSeleccionado] = useState<TipoBarco | null>(null);
  const barcoActivo = seleccionado ?? activo;

  useEffect(() => {
    function alPulsar(evento: KeyboardEvent) {
      if (evento.key === 'r' || evento.key === 'R') {
        setOrientacion((o) => (o === 'horizontal' ? 'vertical' : 'horizontal'));
      }
    }
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, []);

  const definicion = FLOTA.find((b) => b.tipo === barcoActivo);
  const previsualizacion =
    definicion && sobre
      ? {
          claves: new Set(
            celdasDeColocacion(sobre, definicion.tamano, orientacion).map(clave),
          ),
          valida: puedeColocar(
            tablero,
            sobre,
            definicion.tamano,
            orientacion,
            estado.reglas,
          ),
        }
      : null;

  function colocar(coord: Coord) {
    if (!definicion) return;
    if (!puedeColocar(tablero, coord, definicion.tamano, orientacion, estado.reglas)) {
      setAviso(T.despliegue.noCabe);
      return;
    }
    setTablero(colocarBarco(tablero, definicion, coord, orientacion, estado.reglas));
    setSeleccionado(null);
    setAviso(null);
  }

  const faltan = FLOTA.length - tablero.barcos.length;
  const yaEnviada = estado.tu.flotaLista;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-espuma">{T.despliegue.titulo}</h1>
          <p className="text-sm text-acero">
            Sala <span className="font-mono text-espuma">{estado.codigo}</span> ·{' '}
            {T.online.contra} {estado.rival?.apodo}
          </p>
        </div>
        <Boton
          variante="fantasma"
          onClick={() => {
            abandonar();
            salir();
          }}
        >
          {T.combate.rendirse}
        </Boton>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="panel p-3">
          <Tablero
            tablero={tablero}
            revelarBarcos
            interactivo={!yaEnviada}
            etiqueta={T.accesibilidad.tableroPropio}
            previsualizacion={previsualizacion}
            onCelda={colocar}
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
                return (
                  <li key={barco.tipo} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSeleccionado(barco.tipo)}
                      aria-pressed={barcoActivo === barco.tipo}
                      disabled={yaEnviada}
                      className={`flex flex-1 items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors disabled:opacity-60 ${
                        barcoActivo === barco.tipo
                          ? 'border-espuma bg-mar/30'
                          : 'border-cubierta hover:border-mar'
                      }`}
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
                    {colocado && !yaEnviada && (
                      <Boton
                        variante="fantasma"
                        className="px-2 py-1 text-xs"
                        aria-label={`${T.despliegue.quitar} ${barco.nombre}`}
                        onClick={() => {
                          setTablero(quitarBarco(tablero, barco.tipo));
                          setSeleccionado(barco.tipo);
                        }}
                      >
                        ✕
                      </Boton>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {!yaEnviada && (
            <div className="grid grid-cols-2 gap-2">
              <Boton
                onClick={() =>
                  setOrientacion((o) => (o === 'horizontal' ? 'vertical' : 'horizontal'))
                }
              >
                {orientacion === 'horizontal' ? '↔' : '↕'} {T.despliegue.rotar}
              </Boton>
              <Boton onClick={() => setTablero(flotaAleatoria(rng, estado.reglas))}>
                {T.despliegue.alAzar}
              </Boton>
              <Boton
                variante="fantasma"
                className="col-span-2"
                onClick={() => setTablero(crearTablero())}
              >
                {T.despliegue.limpiar}
              </Boton>
            </div>
          )}

          <div aria-live="polite" className="min-h-[1.25rem] text-center text-sm">
            {aviso ? (
              <span className="text-baliza">{aviso}</span>
            ) : yaEnviada ? (
              <span className="animate-pulso text-acero">
                {T.online.esperandoDespliegue}
              </span>
            ) : faltan > 0 ? (
              <span className="text-acero">{T.despliegue.faltan(faltan)}</span>
            ) : null}
          </div>

          <Boton
            variante="principal"
            className="py-3 text-base"
            disabled={faltan > 0 || yaEnviada}
            onClick={() => desplegar(tablero)}
          >
            {T.despliegue.listo}
          </Boton>
        </aside>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------

function CombateOnline({ estado }: { estado: EstadoSala }) {
  const disparar = useSalaOnline((e) => e.disparar);
  const abandonar = useSalaOnline((e) => e.abandonar);
  const salir = useSalaOnline((e) => e.salirDeSala);
  const error = useSalaOnline((e) => e.error);

  // El tablero enemigo se reconstruye desde la proyección que manda el
  // servidor, así que los mismos componentes valen para los dos modos.
  const tableroRival = useMemo(
    () => tableroDesdeVista(estado.vistaRival),
    [estado.vistaRival],
  );

  const miTurno = estado.turno === estado.tuBando;
  const enJuego = estado.fase === 'jugando';
  const rival = estado.rival?.apodo ?? 'Rival';

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p
            aria-live="polite"
            className={`text-base font-semibold ${
              miTurno ? 'text-espuma' : 'animate-pulso text-baliza'
            }`}
          >
            {enJuego &&
              (miTurno ? T.online.tuTurnoOnline : T.online.turnoRivalOnline(rival))}
          </p>
          {estado.rival && !estado.rival.conectado && (
            <p className="text-xs text-baliza">{T.online.rivalDesconectado}</p>
          )}
        </div>
        <Boton
          variante="fantasma"
          onClick={() => {
            abandonar();
            salir();
          }}
        >
          {T.combate.rendirse}
        </Boton>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_16rem]">
        <section>
          <h2 className="mb-2 text-sm font-semibold text-acero">
            {T.combate.flotaEnemiga} · {rival}
          </h2>
          <div className="panel p-3">
            <Tablero
              tablero={tableroRival}
              revelarBarcos={false}
              interactivo={enJuego && miTurno}
              etiqueta={T.accesibilidad.tableroEnemigo}
              onCelda={disparar}
            />
          </div>
          <div aria-live="polite" className="mt-1 min-h-[1.25rem] text-sm text-baliza">
            {error}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-acero">{T.combate.tuFlota}</h2>
          <div className="panel p-3">
            <Tablero
              tablero={estado.tuTablero}
              revelarBarcos
              interactivo={false}
              etiqueta={T.accesibilidad.tableroPropio}
            />
          </div>
        </section>

        <aside className="flex flex-col gap-3">
          <PanelFlota
            tablero={tableroRival}
            titulo={T.combate.flotaEnemiga}
            revelarDanos={false}
          />
          <PanelFlota tablero={estado.tuTablero} titulo={T.combate.tuFlota} revelarDanos />
          <RegistroDisparos
            entradas={estado.bitacora.map((entrada, indice) => ({
              clave: indice,
              autor: entrada.bando === estado.tuBando ? 'Tú' : rival,
              texto: describirResultadoPublico(entrada.resultado),
              tipo: entrada.resultado.tipo,
            }))}
          />
        </aside>
      </div>

      {estado.fase === 'fin' && <FinOnline estado={estado} />}
    </main>
  );
}

// ---------------------------------------------------------------------------

function FinOnline({ estado }: { estado: EstadoSala }) {
  const salir = useSalaOnline((e) => e.salirDeSala);
  const gano = estado.ganador === estado.tuBando;

  const mios = estado.bitacora.filter((e) => e.bando === estado.tuBando);
  const aciertos = mios.filter((e) => e.resultado.tipo !== 'agua').length;
  const precision = mios.length === 0 ? 0 : Math.round((aciertos / mios.length) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-fin-online"
      className="fixed inset-0 z-50 flex items-center justify-center bg-casco/85 p-4 backdrop-blur-sm"
    >
      <div className="panel w-full max-w-sm p-6 text-center">
        <h2
          id="titulo-fin-online"
          className={`text-3xl font-black ${gano ? 'text-espuma' : 'text-fuego'}`}
        >
          {gano ? T.fin.victoria : T.fin.derrota}
        </h2>
        <p className="mt-1 text-sm text-acero">
          {T.online.contra} {estado.rival?.apodo}
        </p>

        <dl className="my-6 grid grid-cols-3 gap-2">
          <Dato titulo={T.fin.disparos} valor={String(mios.length)} />
          <Dato titulo={T.fin.aciertos} valor={String(aciertos)} />
          <Dato titulo={T.fin.precision} valor={`${precision}%`} />
        </dl>

        <Boton variante="principal" onClick={salir} className="w-full py-3">
          {T.online.volverAlLobby}
        </Boton>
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
