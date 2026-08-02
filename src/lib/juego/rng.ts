/**
 * Generador de números aleatorios inyectable.
 *
 * El motor nunca llama a `Math.random` directamente: recibe un `Rng`. En
 * producción se siembra con la hora; en los tests con una semilla fija, lo que
 * hace que la colocación aleatoria y la IA sean 100 % reproducibles.
 */
export type Rng = () => number;

/** mulberry32: PRNG de 32 bits, rápido y con buena distribución para este uso. */
export function mulberry32(semilla: number): Rng {
  let estado = semilla >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** RNG sembrado con la hora actual, para partidas reales. */
export function rngDelReloj(): Rng {
  return mulberry32((Date.now() ^ (Math.random() * 0x100000000)) >>> 0);
}

/** Entero en [0, limite). */
export function enteroHasta(rng: Rng, limite: number): number {
  return Math.floor(rng() * limite);
}

/** Elemento al azar. Lanza si la lista está vacía: eso siempre es un error de lógica. */
export function elegir<T>(rng: Rng, lista: readonly T[]): T {
  if (lista.length === 0) {
    throw new Error('elegir() recibió una lista vacía');
  }
  return lista[enteroHasta(rng, lista.length)] as T;
}

/** Copia barajada (Fisher-Yates). No modifica la lista original. */
export function barajar<T>(rng: Rng, lista: readonly T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = enteroHasta(rng, i + 1);
    const a = copia[i] as T;
    const b = copia[j] as T;
    copia[i] = b;
    copia[j] = a;
  }
  return copia;
}
