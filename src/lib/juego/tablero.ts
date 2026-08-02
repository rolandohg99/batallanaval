import { COLUMNAS, REGLAS_POR_DEFECTO, TAMANO_TABLERO } from './constantes';
import type {
  Barco,
  Coord,
  DefinicionBarco,
  Orientacion,
  ReglasPartida,
  ResultadoDisparo,
  Tablero,
  VistaRival,
} from './tipos';

/** Clave estable para indexar disparos. */
export function clave(coord: Coord): string {
  return `${coord.fila},${coord.col}`;
}

export function desdeClave(k: string): Coord {
  const [fila, col] = k.split(',').map(Number);
  return { fila: fila ?? 0, col: col ?? 0 };
}

export function mismaCoord(a: Coord, b: Coord): boolean {
  return a.fila === b.fila && a.col === b.col;
}

export function dentro(coord: Coord): boolean {
  return (
    coord.fila >= 0 &&
    coord.fila < TAMANO_TABLERO &&
    coord.col >= 0 &&
    coord.col < TAMANO_TABLERO
  );
}

/** Nombre naval de una casilla: {fila:3, col:2} → "C4". */
export function nombreCoord(coord: Coord): string {
  return `${COLUMNAS[coord.col] ?? '?'}${coord.fila + 1}`;
}

/** Todas las casillas del tablero, en orden de lectura. */
export function todasLasCoords(): Coord[] {
  const coords: Coord[] = [];
  for (let fila = 0; fila < TAMANO_TABLERO; fila++) {
    for (let col = 0; col < TAMANO_TABLERO; col++) {
      coords.push({ fila, col });
    }
  }
  return coords;
}

/** Casillas que ocuparía un barco de este tamaño en esta posición. */
export function celdasDeColocacion(
  origen: Coord,
  tamano: number,
  orientacion: Orientacion,
): Coord[] {
  const celdas: Coord[] = [];
  for (let i = 0; i < tamano; i++) {
    celdas.push(
      orientacion === 'horizontal'
        ? { fila: origen.fila, col: origen.col + i }
        : { fila: origen.fila + i, col: origen.col },
    );
  }
  return celdas;
}

export function celdasDe(barco: Barco): Coord[] {
  return celdasDeColocacion(barco.origen, barco.tamano, barco.orientacion);
}

/** Las 8 casillas que rodean a una dada, recortadas al tablero. */
function vecinasOcho(coord: Coord): Coord[] {
  const vecinas: Coord[] = [];
  for (let df = -1; df <= 1; df++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (df === 0 && dc === 0) continue;
      const vecina = { fila: coord.fila + df, col: coord.col + dc };
      if (dentro(vecina)) vecinas.push(vecina);
    }
  }
  return vecinas;
}

/** Las 4 casillas ortogonalmente adyacentes, recortadas al tablero. */
export function vecinasCuatro(coord: Coord): Coord[] {
  return [
    { fila: coord.fila - 1, col: coord.col },
    { fila: coord.fila + 1, col: coord.col },
    { fila: coord.fila, col: coord.col - 1 },
    { fila: coord.fila, col: coord.col + 1 },
  ].filter(dentro);
}

export function crearTablero(): Tablero {
  return { barcos: [], disparos: {} };
}

/**
 * ¿Cabe aquí un barco de este tamaño? Comprueba límites, solapes y —si las
 * reglas lo piden— que no toque a otro barco ni en diagonal.
 */
export function puedeColocar(
  tablero: Tablero,
  origen: Coord,
  tamano: number,
  orientacion: Orientacion,
  reglas: ReglasPartida = REGLAS_POR_DEFECTO,
): boolean {
  const celdas = celdasDeColocacion(origen, tamano, orientacion);
  if (!celdas.every(dentro)) return false;

  const ocupadas = new Set<string>();
  for (const barco of tablero.barcos) {
    for (const celda of celdasDe(barco)) ocupadas.add(clave(celda));
  }

  if (celdas.some((celda) => ocupadas.has(clave(celda)))) return false;

  if (reglas.prohibirAdyacencia) {
    const propias = new Set(celdas.map(clave));
    for (const celda of celdas) {
      for (const vecina of vecinasOcho(celda)) {
        const k = clave(vecina);
        if (!propias.has(k) && ocupadas.has(k)) return false;
      }
    }
  }

  return true;
}

/**
 * Devuelve un tablero nuevo con el barco añadido. Lanza si la posición no es
 * válida — el llamador debe consultar `puedeColocar` antes.
 */
export function colocarBarco(
  tablero: Tablero,
  definicion: DefinicionBarco,
  origen: Coord,
  orientacion: Orientacion,
  reglas: ReglasPartida = REGLAS_POR_DEFECTO,
): Tablero {
  if (!puedeColocar(tablero, origen, definicion.tamano, orientacion, reglas)) {
    throw new Error(
      `No se puede colocar ${definicion.nombre} en ${nombreCoord(origen)} (${orientacion})`,
    );
  }
  const barco: Barco = {
    id: definicion.tipo,
    tipo: definicion.tipo,
    tamano: definicion.tamano,
    origen,
    orientacion,
    impactos: new Array<boolean>(definicion.tamano).fill(false),
  };
  return { ...tablero, barcos: [...tablero.barcos, barco] };
}

/** Quita un barco por id. Útil al recolocar durante la fase de despliegue. */
export function quitarBarco(tablero: Tablero, id: string): Tablero {
  return { ...tablero, barcos: tablero.barcos.filter((barco) => barco.id !== id) };
}

/** Mismo despliegue, sin impactos ni disparos: para la revancha. */
export function reiniciarTablero(tablero: Tablero): Tablero {
  return {
    barcos: tablero.barcos.map((barco) => ({
      ...barco,
      impactos: barco.impactos.map(() => false),
    })),
    disparos: {},
  };
}

export function estaHundido(barco: Barco): boolean {
  return barco.impactos.every(Boolean);
}

export function barcoEn(tablero: Tablero, coord: Coord): Barco | undefined {
  return tablero.barcos.find((barco) =>
    celdasDe(barco).some((celda) => mismaCoord(celda, coord)),
  );
}

export function yaDisparado(tablero: Tablero, coord: Coord): boolean {
  return clave(coord) in tablero.disparos;
}

/** Toda la flota colocada y hundida. */
export function flotaHundida(tablero: Tablero): boolean {
  return tablero.barcos.length > 0 && tablero.barcos.every(estaHundido);
}

/**
 * Dispara contra una casilla. Devuelve un tablero nuevo y el resultado.
 * Repetir una casilla no cambia nada y se señala como `repetido`, para que la
 * capa superior pueda avisar sin consumir el turno.
 */
export function disparar(
  tablero: Tablero,
  coord: Coord,
): { tablero: Tablero; resultado: ResultadoDisparo } {
  if (!dentro(coord)) {
    throw new Error(`Coordenada fuera del tablero: ${JSON.stringify(coord)}`);
  }
  if (yaDisparado(tablero, coord)) {
    return { tablero, resultado: { tipo: 'repetido', coord } };
  }

  const objetivo = barcoEn(tablero, coord);

  if (!objetivo) {
    return {
      tablero: { ...tablero, disparos: { ...tablero.disparos, [clave(coord)]: 'agua' } },
      resultado: { tipo: 'agua', coord },
    };
  }

  const indice = celdasDe(objetivo).findIndex((celda) => mismaCoord(celda, coord));
  const impactos = [...objetivo.impactos];
  impactos[indice] = true;
  const tocado: Barco = { ...objetivo, impactos };

  const siguiente: Tablero = {
    barcos: tablero.barcos.map((barco) => (barco.id === tocado.id ? tocado : barco)),
    disparos: { ...tablero.disparos, [clave(coord)]: 'tocado' },
  };

  const resultado: ResultadoDisparo = estaHundido(tocado)
    ? { tipo: 'hundido', coord, barcoId: tocado.id, celdas: celdasDe(tocado) }
    : { tipo: 'tocado', coord, barcoId: tocado.id };

  return { tablero: siguiente, resultado };
}

/**
 * Proyecta un tablero a lo que su rival puede saber: sus disparos y los barcos
 * ya hundidos. Las posiciones de los barcos a flote no aparecen. La IA solo
 * consume esta vista.
 */
export function vistaDe(tablero: Tablero): VistaRival {
  const hundidos = tablero.barcos.filter(estaHundido).map((barco) => ({
    tipo: barco.tipo,
    tamano: barco.tamano,
    celdas: celdasDe(barco),
  }));
  const tamanosAFlote = tablero.barcos
    .filter((barco) => !estaHundido(barco))
    .map((barco) => barco.tamano)
    .sort((a, b) => b - a);

  return { disparos: { ...tablero.disparos }, hundidos, tamanosAFlote };
}
