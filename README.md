# ⚓ Batalla Naval

Batalla Naval clásica contra una IA con tres niveles de dificultad. Tablero de 10 × 10, flota de cinco barcos y estética naval sobria. Todo en español.

> **Estado**: Fase 1 completa — un jugador contra la máquina. El multijugador online es la Fase 2 y aún no está implementado; ver [Hacia el online](#hacia-el-online).

## Ejecutar con Docker

Sin instalar nada más (ni siquiera Node):

```bash
docker compose up --build
```

El juego queda en `http://localhost:3000`. Para desarrollo con recarga en caliente:

```bash
docker compose --profile dev up
```

## Ejecutar sin Docker

**Node 20 o superior** (hay un `.nvmrc`). El `node` global de esta máquina es la v14, que no puede ejecutar Next 15:

```bash
nvm use 20.18.0
```

```bash
npm install
npm run dev
```

El juego queda en `http://localhost:3000`.

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Compilación de producción |
| `npm test` | 42 pruebas del motor (Vitest) |
| `npm run lint` | Comprobación de tipos (`tsc --noEmit`) |

## Cómo se juega

Cada bando esconde cinco barcos —Portaaviones (5), Acorazado (4), Crucero (3), Submarino (3) y Destructor (2)— en un tablero de 10 × 10. Gana quien primero acierta a las **17 casillas** de la flota rival.

Coloca tus barcos a mano (clic para colocar, `R` para girar) o pulsa **Flota al azar**. En combate, eliges una casilla del tablero enemigo: te dirá si es agua, si has tocado un barco o si lo has hundido. Repetir una casilla no gasta el turno.

**Variantes** (en el menú):

- **Disparo extra al acertar** — quien acierta vuelve a disparar. Desactivado por defecto: la regla clásica alterna el turno pase lo que pase.
- **Barcos separados** — los barcos no pueden tocarse ni en diagonal (variante rusa). Desactivado por defecto.

### Los tres niveles

| Nivel | Estrategia | Disparos por partida |
| --- | --- | --- |
| **Grumete** | Dispara al azar entre las casillas vírgenes. | ~95 |
| **Oficial** | Busca en damero y remata lo que hiere. | ~64 |
| **Almirante** | Mapa de probabilidad sobre las colocaciones aún posibles. | ~44 |

El **damero** del Oficial se apoya en que el barco más pequeño mide dos casillas: revisar una de cada dos no puede saltarse ninguno y reduce a la mitad el espacio de búsqueda. El **Almirante** cuenta, para cada barco a flote, todas las posiciones compatibles con lo observado y dispara donde más se acumulan; con un barco herido solo considera las colocaciones que lo cubren.

## La imagen de Docker

Multietapa, ~300 MB finales sobre `node:20-alpine`:

| Etapa | Para qué |
| --- | --- |
| `deps` | `npm ci` a partir del manifiesto solo, para que editar código no reinstale nada |
| `dev` | Servidor de desarrollo; el código llega por bind mount desde compose |
| `builder` | `npm test && npm run build` — **si el motor falla, no se genera imagen** |
| `runner` | Salida `standalone` de Next: el servidor y sus estáticos, nada más |

El contenedor final corre como usuario sin privilegios (`nextjs`) y trae `HEALTHCHECK`. En el perfil `dev`, `node_modules` y `.next` viven en volúmenes propios para que el bind mount del código (Windows) no pise lo instalado dentro de la imagen (Linux).

## Arquitectura

```
src/
├─ app/            Next.js App Router: página única + /como-jugar
├─ components/     Tablero, Celda, despliegue, combate, fin de partida
└─ lib/
   ├─ juego/       ← EL MOTOR: TypeScript puro
   ├─ estado/      Store de Zustand que envuelve el motor
   ├─ sonido.ts    Efectos sintetizados con Web Audio (sin archivos)
   └─ textos.ts    Todos los textos, en un solo sitio
tests/             42 pruebas del motor
```

Tres decisiones que explican el resto:

**El motor no sabe que existe React.** `lib/juego` es TypeScript puro: sin componentes, sin DOM, sin red y sin llamar a `Math.random`. Recibe un `Rng` inyectable, así que con una semilla fija la IA y el despliegue aleatorio son reproducibles y se pueden probar de verdad. El precio es una capa de indirección; la ventaja es que el mismo código puede correr en un servidor sin tocar una línea.

**La IA no puede hacer trampa aunque quiera.** No recibe el tablero del jugador sino una `VistaRival`: sus propios disparos y los barcos que ya hundió. Las posiciones de los barcos a flote sencillamente no están en la estructura que ve. Es una garantía de tipos, no de disciplina.

**El flujo vive en el estado, no en la ruta.** La partida está en memoria; darle una URL a cada fase solo serviría para perderla al recargar. `/` conmuta entre menú, despliegue y combate según el store.

Detalle de reglas: al tocar un barco el juego dice «¡Tocado!» sin nombrarlo. El tipo solo se anuncia al hundirlo, como en el juego de mesa. El motor sí conoce el barco impactado, pero ni la interfaz ni la IA reciben ese dato.

## Accesibilidad

Cada casilla es un botón con su coordenada naval y su estado (`"C4, tocado"`). Las flechas del teclado recorren la rejilla sin tener que tabular por cien botones. Los cambios de turno, la bitácora y los avisos se anuncian con `aria-live`. Quien tenga activado «reducir movimiento» en su sistema no ve ninguna animación.

## Hacia el online

La Fase 1 está construida para no cerrar esa puerta: un servidor Node + Socket.IO puede importar `lib/juego` tal cual y actuar de árbitro autoritativo, con salas por código de invitación. Como el tablero de cada jugador viviría solo en el servidor y por la red únicamente viajarían resultados de disparo, hacer trampa desde el cliente sería estructuralmente imposible — la misma propiedad que ya tiene `VistaRival` frente a la IA.

## Notas

`npm audit` señala tres avisos en dependencias internas de Next (su `postcss` y `sharp`). El único arreglo que ofrece npm es bajar a `next@9`, así que se quedan hasta que Next publique una versión que los cierre.
