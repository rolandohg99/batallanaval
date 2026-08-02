'use client';

export type AspectoCelda = 'mar' | 'barco' | 'agua' | 'tocado' | 'hundido';

const FONDOS: Record<AspectoCelda, string> = {
  mar: 'bg-mar/20',
  barco: 'bg-acero/80',
  agua: 'bg-mar/20',
  tocado: 'bg-fuego/30',
  hundido: 'bg-fuego/70',
};

interface Props {
  aspecto: AspectoCelda;
  etiqueta: string;
  interactiva: boolean;
  resaltado?: 'valido' | 'invalido' | null;
  tabIndex?: number;
  /** Clave "fila,col": permite al tablero mover el foco con las flechas. */
  dataCoord?: string;
  onSeleccionar?: () => void;
  onEntrar?: () => void;
}

/** Marca dibujada dentro de la casilla según lo que se sabe de ella. */
function Marca({ aspecto }: { aspecto: AspectoCelda }) {
  if (aspecto === 'agua') {
    return (
      <span className="block h-1/4 w-1/4 animate-salpicadura rounded-full bg-espuma/70" />
    );
  }
  if (aspecto === 'tocado' || aspecto === 'hundido') {
    return (
      <span
        className={`block h-2/3 w-2/3 animate-impacto ${
          aspecto === 'hundido' ? 'text-white' : 'text-fuego'
        }`}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5}>
          <path d="M5 5 L19 19 M19 5 L5 19" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  return null;
}

export function Celda({
  aspecto,
  etiqueta,
  interactiva,
  resaltado = null,
  tabIndex,
  dataCoord,
  onSeleccionar,
  onEntrar,
}: Props) {
  const borde =
    resaltado === 'valido'
      ? 'ring-2 ring-espuma bg-espuma/30'
      : resaltado === 'invalido'
        ? 'ring-2 ring-fuego bg-fuego/30'
        : '';

  const base = `relative flex aspect-square items-center justify-center rounded-[3px] border border-cubierta/60 transition-colors ${FONDOS[aspecto]} ${borde}`;

  if (!interactiva) {
    return (
      <div role="gridcell" aria-label={etiqueta} className={base}>
        <Marca aspecto={aspecto} />
      </div>
    );
  }

  return (
    <button
      type="button"
      role="gridcell"
      aria-label={etiqueta}
      tabIndex={tabIndex}
      data-coord={dataCoord}
      onClick={onSeleccionar}
      onMouseEnter={onEntrar}
      onFocus={onEntrar}
      className={`${base} hover:border-espuma hover:bg-mar/50`}
    >
      <Marca aspecto={aspecto} />
    </button>
  );
}
