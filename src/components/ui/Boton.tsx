'use client';

import type { ButtonHTMLAttributes } from 'react';

type Variante = 'principal' | 'secundario' | 'fantasma' | 'peligro';

const ESTILOS: Record<Variante, string> = {
  principal:
    'bg-espuma text-casco hover:bg-white disabled:bg-cubierta disabled:text-acero',
  secundario:
    'bg-cubierta text-slate-100 hover:bg-mar disabled:bg-abismo disabled:text-acero',
  fantasma:
    'border border-cubierta text-acero hover:border-espuma hover:text-espuma disabled:opacity-40',
  peligro: 'bg-fuego/90 text-white hover:bg-fuego',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
}

export function Boton({ variante = 'secundario', className = '', ...props }: Props) {
  return (
    <button
      {...props}
      className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${ESTILOS[variante]} ${className}`}
    />
  );
}
