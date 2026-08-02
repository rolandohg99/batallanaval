import type { NivelIA, ResultadoDisparo } from './juego/tipos';
import { nombreCoord } from './juego/tablero';

/**
 * Todos los textos de la interfaz, en un solo sitio.
 *
 * La Fase 1 es solo en español, pero centralizarlos aquí deja la traducción
 * como un cambio local en vez de una cacería por todos los componentes.
 */
export const T = {
  app: {
    titulo: 'Batalla Naval',
    lema: 'Hunde la flota enemiga antes de que hundan la tuya',
  },
  menu: {
    jugar: 'Zarpar',
    dificultad: 'Dificultad',
    reglas: 'Variantes',
    comoJugar: 'Cómo se juega',
    volver: 'Volver',
  },
  niveles: {
    grumete: {
      nombre: 'Grumete',
      descripcion: 'Dispara al azar. Ideal para aprender.',
    },
    oficial: {
      nombre: 'Oficial',
      descripcion: 'Busca en damero y remata lo que hiere.',
    },
    almirante: {
      nombre: 'Almirante',
      descripcion: 'Calcula dónde es más probable que estés. Sin piedad.',
    },
  } satisfies Record<NivelIA, { nombre: string; descripcion: string }>,
  reglas: {
    disparoExtra: 'Disparo extra al acertar',
    disparoExtraDetalle: 'Quien acierta vuelve a disparar.',
    prohibirAdyacencia: 'Barcos separados',
    prohibirAdyacenciaDetalle: 'Los barcos no pueden tocarse, ni en diagonal.',
  },
  despliegue: {
    titulo: 'Despliega tu flota',
    ayuda: 'Elige un barco y haz clic en el mar. Pulsa R o el botón para girarlo.',
    ayudaTactil: 'Elige un barco y toca el mar para colocarlo.',
    orientacion: 'Orientación',
    horizontal: 'Horizontal',
    vertical: 'Vertical',
    rotar: 'Girar (R)',
    alAzar: 'Flota al azar',
    limpiar: 'Empezar de cero',
    listo: 'Listo para el combate',
    faltan: (n: number) => (n === 1 ? 'Falta 1 barco' : `Faltan ${n} barcos`),
    quitar: 'Quitar',
    colocado: 'Colocado',
    noCabe: 'Ahí no cabe',
  },
  combate: {
    tuFlota: 'Tu flota',
    flotaEnemiga: 'Flota enemiga',
    tuTurno: 'Tu turno: elige dónde disparar',
    turnoRival: 'El enemigo apunta…',
    bitacora: 'Bitácora',
    bitacoraVacia: 'Aún no se ha disparado un solo cañón.',
    yaDisparaste: 'Ya disparaste ahí. Elige otra casilla.',
    rendirse: 'Abandonar',
    barcosRestantes: 'Barcos a flote',
  },
  resultados: {
    agua: 'Agua',
    tocado: '¡Tocado!',
    hundido: (nombre: string) => `¡${nombre} hundido!`,
  },
  fin: {
    victoria: '¡Victoria!',
    derrota: 'Derrota',
    victoriaDetalle: 'Has hundido toda la flota enemiga.',
    derrotaDetalle: 'Tu flota descansa en el fondo del mar.',
    disparos: 'Disparos',
    aciertos: 'Aciertos',
    precision: 'Precisión',
    revancha: 'Revancha',
    alMenu: 'Volver al puerto',
  },
  comoJugar: {
    titulo: 'Cómo se juega',
    secciones: [
      {
        titulo: 'El objetivo',
        cuerpo:
          'Cada bando esconde cinco barcos en un tablero de 10 × 10. Gana quien primero acierta a las 17 casillas que ocupa la flota rival.',
      },
      {
        titulo: 'Desplegar la flota',
        cuerpo:
          'Coloca tus barcos en horizontal o en vertical. Pueden tocarse entre sí, salvo que actives la variante «Barcos separados».',
      },
      {
        titulo: 'Disparar',
        cuerpo:
          'En tu turno eliges una casilla del tablero enemigo. Te dirán si ha sido agua, si has tocado un barco o si lo has hundido. Repetir una casilla no gasta el turno.',
      },
      {
        titulo: 'Los turnos',
        cuerpo:
          'El turno cambia de bando después de cada disparo. Con la variante «Disparo extra al acertar», quien acierta repite.',
      },
    ],
  },
  accesibilidad: {
    tableroPropio: 'Tu tablero. Aquí dispara el enemigo.',
    tableroEnemigo: 'Tablero enemigo. Elige una casilla para disparar.',
    celdaVirgen: (coord: string) => `${coord}, sin explorar`,
    celdaAgua: (coord: string) => `${coord}, agua`,
    celdaTocado: (coord: string) => `${coord}, tocado`,
    celdaHundido: (coord: string) => `${coord}, hundido`,
    celdaBarco: (coord: string, barco: string) => `${coord}, ${barco}`,
  },
} as const;

const NOMBRES_BARCO: Record<string, string> = {
  portaaviones: 'Portaaviones',
  acorazado: 'Acorazado',
  crucero: 'Crucero',
  submarino: 'Submarino',
  destructor: 'Destructor',
};

export function nombreBarco(tipo: string): string {
  return NOMBRES_BARCO[tipo] ?? tipo;
}

/** Línea de bitácora: "C4 — ¡Tocado!". */
export function describirDisparo(resultado: ResultadoDisparo): string {
  const casilla = nombreCoord(resultado.coord);
  switch (resultado.tipo) {
    case 'agua':
      return `${casilla} — ${T.resultados.agua}`;
    case 'tocado':
      return `${casilla} — ${T.resultados.tocado}`;
    case 'hundido':
      return `${casilla} — ${T.resultados.hundido(nombreBarco(resultado.barcoId))}`;
    case 'repetido':
      return `${casilla} — ${T.combate.yaDisparaste}`;
  }
}
