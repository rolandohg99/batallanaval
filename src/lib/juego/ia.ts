import { TAMANO_TABLERO } from './constantes';
import type { Rng } from './rng';
import { elegir } from './rng';
import {
  celdasDeColocacion,
  clave,
  dentro,
  desdeClave,
  todasLasCoords,
  vecinasCuatro,
} from './tablero';
import type { Coord, NivelIA, Orientacion, VistaRival } from './tipos';

const ORIENTACIONES: Orientacion[] = ['horizontal', 'vertical'];

function yaDisparada(vista: VistaRival, coord: Coord): boolean {
  return clave(coord) in vista.disparos;
}

function sinDisparar(vista: VistaRival): Coord[] {
  return todasLasCoords().filter((coord) => !yaDisparada(vista, coord));
}

/** Claves de casillas donde ya se sabe que no puede haber un barco a flote. */
function casillasBloqueadas(vista: VistaRival): Set<string> {
  const bloqueadas = new Set<string>();
  for (const [k, marca] of Object.entries(vista.disparos)) {
    if (marca === 'agua') bloqueadas.add(k);
  }
  for (const hundido of vista.hundidos) {
    for (const celda of hundido.celdas) bloqueadas.add(clave(celda));
  }
  return bloqueadas;
}

/**
 * Impactos que aún no pertenecen a ningún barco hundido: son las heridas
 * abiertas de barcos que siguen a flote, y por tanto el rastro a seguir.
 */
function impactosPendientes(vista: VistaRival): Coord[] {
  const hundidas = new Set<string>();
  for (const hundido of vista.hundidos) {
    for (const celda of hundido.celdas) hundidas.add(clave(celda));
  }
  return Object.entries(vista.disparos)
    .filter(([k, marca]) => marca === 'tocado' && !hundidas.has(k))
    .map(([k]) => desdeClave(k));
}

/** Agrupa impactos pendientes en rachas contiguas: cada grupo es un barco herido. */
function agruparContiguos(coords: Coord[]): Coord[][] {
  const pendientes = new Map(coords.map((coord) => [clave(coord), coord]));
  const grupos: Coord[][] = [];

  while (pendientes.size > 0) {
    const [primeraClave] = pendientes.keys();
    const inicio = pendientes.get(primeraClave as string) as Coord;
    pendientes.delete(primeraClave as string);

    const grupo: Coord[] = [inicio];
    const cola: Coord[] = [inicio];

    while (cola.length > 0) {
      const actual = cola.pop() as Coord;
      for (const vecina of vecinasCuatro(actual)) {
        const k = clave(vecina);
        if (pendientes.has(k)) {
          const encontrada = pendientes.get(k) as Coord;
          pendientes.delete(k);
          grupo.push(encontrada);
          cola.push(encontrada);
        }
      }
    }
    grupos.push(grupo);
  }
  return grupos;
}

/**
 * Casillas a las que tiene sentido disparar para rematar un barco herido.
 * Con un solo impacto, los cuatro vecinos. Con dos o más ya se conoce la
 * orientación, así que solo se prolonga la línea por sus dos extremos.
 */
function candidatasDeRemate(vista: VistaRival, grupo: Coord[]): Coord[] {
  if (grupo.length === 1) {
    const unico = grupo[0] as Coord;
    return vecinasCuatro(unico).filter((coord) => !yaDisparada(vista, coord));
  }

  const primera = grupo[0] as Coord;
  const horizontal = grupo.every((coord) => coord.fila === primera.fila);

  const extremos: Coord[] = horizontal
    ? [
        { fila: primera.fila, col: Math.min(...grupo.map((c) => c.col)) - 1 },
        { fila: primera.fila, col: Math.max(...grupo.map((c) => c.col)) + 1 },
      ]
    : [
        { fila: Math.min(...grupo.map((c) => c.fila)) - 1, col: primera.col },
        { fila: Math.max(...grupo.map((c) => c.fila)) + 1, col: primera.col },
      ];

  return extremos.filter((coord) => dentro(coord) && !yaDisparada(vista, coord));
}

/** Grumete: dispara al azar entre las casillas vírgenes. */
function disparoGrumete(vista: VistaRival, rng: Rng): Coord {
  return elegir(rng, sinDisparar(vista));
}

/**
 * Oficial: cazar y rematar.
 *
 * Sin rastro, busca en damero — como el barco más pequeño mide 2 casillas,
 * revisar una de cada dos no puede saltarse ninguno y reduce a la mitad el
 * espacio de búsqueda. Con un barco herido, lo persigue hasta hundirlo.
 */
function disparoOficial(vista: VistaRival, rng: Rng): Coord {
  const grupos = agruparContiguos(impactosPendientes(vista));

  if (grupos.length > 0) {
    // El grupo más largo es el barco del que más se sabe: conviene terminarlo.
    const ordenados = [...grupos].sort((a, b) => b.length - a.length);
    for (const grupo of ordenados) {
      const candidatas = candidatasDeRemate(vista, grupo);
      if (candidatas.length > 0) return elegir(rng, candidatas);
    }
  }

  const libres = sinDisparar(vista);
  const enDamero = libres.filter((coord) => (coord.fila + coord.col) % 2 === 0);
  return elegir(rng, enDamero.length > 0 ? enDamero : libres);
}

/**
 * Almirante: mapa de probabilidad.
 *
 * Para cada barco a flote cuenta todas las colocaciones que siguen siendo
 * compatibles con lo observado y acumula una puntuación por casilla. Cuando hay
 * impactos sin rematar, solo considera las colocaciones que los cubren y las
 * pondera con fuerza, de modo que el remate siempre gana a la exploración.
 */
function disparoAlmirante(vista: VistaRival, rng: Rng): Coord {
  const bloqueadas = casillasBloqueadas(vista);
  const pendientes = impactosPendientes(vista);
  const pendientesClaves = new Set(pendientes.map(clave));
  const modoRemate = pendientes.length > 0;

  const mapa = new Map<string, number>();

  for (const tamano of vista.tamanosAFlote) {
    for (const orientacion of ORIENTACIONES) {
      for (let fila = 0; fila < TAMANO_TABLERO; fila++) {
        for (let col = 0; col < TAMANO_TABLERO; col++) {
          const celdas = celdasDeColocacion({ fila, col }, tamano, orientacion);
          if (!celdas.every(dentro)) continue;
          if (celdas.some((celda) => bloqueadas.has(clave(celda)))) continue;

          const cubiertos = celdas.filter((celda) =>
            pendientesClaves.has(clave(celda)),
          ).length;
          if (modoRemate && cubiertos === 0) continue;

          const peso = modoRemate ? Math.pow(50, cubiertos) : 1;
          for (const celda of celdas) {
            const k = clave(celda);
            if (k in vista.disparos) continue; // no se dispara dos veces
            mapa.set(k, (mapa.get(k) ?? 0) + peso);
          }
        }
      }
    }
  }

  if (mapa.size === 0) {
    // Ninguna colocación encaja con lo observado (tableros manipulados o
    // estados límite). Mejor seguir jugando que romper la partida.
    return disparoOficial(vista, rng);
  }

  const maximo = Math.max(...mapa.values());
  const mejores = [...mapa.entries()]
    .filter(([, peso]) => peso === maximo)
    .map(([k]) => desdeClave(k));

  return elegir(rng, mejores);
}

/**
 * Elige la siguiente casilla a la que disparar.
 *
 * Recibe una `VistaRival`, no el tablero: la IA solo conoce sus propios
 * disparos y los barcos que ya hundió, así que no puede hacer trampa aunque
 * quisiera.
 */
export function elegirDisparo(vista: VistaRival, nivel: NivelIA, rng: Rng): Coord {
  switch (nivel) {
    case 'grumete':
      return disparoGrumete(vista, rng);
    case 'oficial':
      return disparoOficial(vista, rng);
    case 'almirante':
      return disparoAlmirante(vista, rng);
  }
}
