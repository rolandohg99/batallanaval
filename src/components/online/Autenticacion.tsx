'use client';

import { useState, type FormEvent } from 'react';
import { Boton } from '../ui/Boton';
import { usePartida } from '@/lib/estado/usePartida';
import { useSesion } from '@/lib/estado/useSesion';
import { T } from '@/lib/textos';

export function Autenticacion() {
  const [modoRegistro, setModoRegistro] = useState(false);
  const [apodo, setApodo] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');

  const cargando = useSesion((e) => e.cargando);
  const error = useSesion((e) => e.error);
  const registrar = useSesion((e) => e.registrar);
  const iniciarSesion = useSesion((e) => e.iniciarSesion);
  const limpiarError = useSesion((e) => e.limpiarError);
  const irAlMenu = usePartida((e) => e.irAlMenu);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (modoRegistro) await registrar(apodo, correo, contrasena);
    else await iniciarSesion(correo, contrasena);
  }

  function cambiarModo() {
    setModoRegistro((valor) => !valor);
    limpiarError();
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-5 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-black text-espuma">{T.online.jugarOnline}</h1>
        <p className="mt-1 text-sm text-acero">
          {modoRegistro ? T.online.registrarse : T.online.entrar}
        </p>
      </header>

      <form onSubmit={enviar} className="panel flex flex-col gap-3 p-4">
        {modoRegistro && (
          <Campo
            etiqueta={T.online.apodo}
            tipo="text"
            valor={apodo}
            onCambiar={setApodo}
            autoComplete="nickname"
            requerido
          />
        )}
        <Campo
          etiqueta={T.online.correo}
          tipo="email"
          valor={correo}
          onCambiar={setCorreo}
          autoComplete="email"
          requerido
        />
        <Campo
          etiqueta={T.online.contrasena}
          tipo="password"
          valor={contrasena}
          onCambiar={setContrasena}
          autoComplete={modoRegistro ? 'new-password' : 'current-password'}
          requerido
        />

        <div aria-live="polite" className="min-h-[1.25rem] text-sm text-fuego">
          {error}
        </div>

        <Boton type="submit" variante="principal" disabled={cargando} className="py-3">
          {cargando ? '…' : modoRegistro ? T.online.registrarse : T.online.entrar}
        </Boton>
      </form>

      <div className="flex flex-col gap-2 text-center">
        <button
          type="button"
          onClick={cambiarModo}
          className="text-sm text-acero underline-offset-4 hover:text-espuma hover:underline"
        >
          {modoRegistro ? T.online.yaTengoCuenta : T.online.noTengoCuenta}
        </button>
        <button
          type="button"
          onClick={irAlMenu}
          className="text-sm text-acero underline-offset-4 hover:text-espuma hover:underline"
        >
          {T.menu.volver}
        </button>
      </div>
    </main>
  );
}

function Campo({
  etiqueta,
  tipo,
  valor,
  onCambiar,
  autoComplete,
  requerido,
}: {
  etiqueta: string;
  tipo: 'text' | 'email' | 'password';
  valor: string;
  onCambiar: (valor: string) => void;
  autoComplete: string;
  requerido?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-acero">{etiqueta}</span>
      <input
        type={tipo}
        value={valor}
        onChange={(evento) => onCambiar(evento.target.value)}
        autoComplete={autoComplete}
        required={requerido}
        className="rounded-lg border border-cubierta bg-casco px-3 py-2 text-slate-100 outline-none focus:border-espuma"
      />
    </label>
  );
}
