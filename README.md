# ⚓ Batalla Naval

Batalla Naval clásica: contra una IA de tres niveles, o en línea contra otra persona. Tablero de 10 × 10, flota de cinco barcos y estética naval sobria. Todo en español.

> **Estado**: completo. Se juega **contra la máquina** (sin cuenta ni conexión) y **online contra otra persona** por código de sala, con cuentas, historial y ranking. El motor vive en [`naval-core`](../naval-core) y el servidor en [`backnaval`](../backnaval).

📚 **Documentación completa**: [Documentación Funcional](docs/DOCUMENTACION-FUNCIONAL.md) (pantallas, reglas, criterios de QA — para producto) · [Documentación Técnica](docs/DOCUMENTACION-TECNICA.md) (arquitectura de los tres proyectos, API, base de datos, operación — para desarrolladores) · [Guía de Despliegue](docs/DESPLIEGUE.md) (poner los tres proyectos en producción).

## Ejecutar con Docker

**Solo el juego** (funciona entero sin backend, porque la IA es local):

```bash
docker compose up --build
```

Queda en `http://localhost:3000`. Para desarrollo con recarga en caliente:

```bash
docker compose --profile dev up
```

**La pila completa** —necesaria para el modo online— se levanta desde el backend:

```bash
cd ../backnaval && docker compose up --build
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
| `npm test` | Pruebas de componentes (las 42 del motor viven en `naval-core`) |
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
| **Grumete** | Dispara al azar entre las casillas vírgenes. | 95,4 |
| **Oficial** | Busca en damero y remata lo que hiere. | 52,3 |
| **Almirante** | Mapa de probabilidad sobre las colocaciones aún posibles. | 44,6 |

Medias reales sobre 1000 partidas por nivel; el máximo posible son 100 disparos.

El **damero** del Oficial se apoya en que el barco más pequeño mide dos casillas: revisar una de cada dos no puede saltarse ninguno y reduce a la mitad el espacio de búsqueda. El **Almirante** cuenta, para cada barco a flote, todas las posiciones compatibles con lo observado y dispara donde más se acumulan; con un barco herido solo considera las colocaciones que lo cubren.

## La imagen de Docker

Multietapa, ~300 MB finales sobre `node:20-alpine`:

| Etapa | Para qué |
| --- | --- |
| `core` | Compila `naval-core` y corre sus 42 pruebas — **si las reglas fallan, no se genera imagen** |
| `deps` | `npm ci` a partir de los manifiestos solo, para que editar código no reinstale nada |
| `dev` | Servidor de desarrollo; el código llega por bind mount desde compose |
| `builder` | Compilación de producción del front |
| `runner` | Salida `standalone` de Next: el servidor y sus estáticos, nada más |

**El contexto de build es la carpeta padre**, no `navalgame/`: el front depende de `../naval-core` y Docker no puede copiar fuera del contexto. `docker-compose.yml` ya lo configura, y `Dockerfile.dockerignore` excluye todo lo que no sean esos dos proyectos. A mano sería `docker build -f navalgame/Dockerfile -t batalla-naval ..`.

Por eso `next.config.mjs` fija `outputFileTracingRoot`: sin ello Next deduce la raíz y la salida `standalone` cambia de sitio según dónde se compile.

El contenedor final corre como usuario sin privilegios (`nextjs`) y trae `HEALTHCHECK`. En el perfil `dev`, `node_modules` y `.next` viven en volúmenes propios para que el bind mount del código (Windows) no pise lo instalado dentro de la imagen (Linux).

## Arquitectura

```
naval-core/          ← EL MOTOR, en su propio paquete (dependencia)
navalgame/
└─ src/
   ├─ app/           Next.js App Router: página única + /como-jugar
   ├─ components/    Tablero, Celda, despliegue, combate, fin de partida
   └─ lib/
      ├─ estado/     Store de Zustand que envuelve el motor
      ├─ sonido.ts   Efectos sintetizados con Web Audio (sin archivos)
      └─ textos.ts   Todos los textos, en un solo sitio
```

Tres decisiones que explican el resto:

**El motor no sabe que existe React**, y ya ni siquiera vive aquí. `naval-core` es TypeScript puro: sin componentes, sin DOM, sin red y sin llamar a `Math.random`. Recibe un `Rng` inyectable, así que con una semilla fija la IA y el despliegue aleatorio son reproducibles y se pueden probar de verdad. Sacarlo a un paquete permite que el servidor de la Fase 2 arbitre con exactamente las mismas reglas que aplica el cliente.

**La IA no puede hacer trampa aunque quiera.** No recibe el tablero del jugador sino una `VistaRival`: sus propios disparos y los barcos que ya hundió. Las posiciones de los barcos a flote sencillamente no están en la estructura que ve. Es una garantía de tipos, no de disciplina.

**El flujo vive en el estado, no en la ruta.** La partida está en memoria; darle una URL a cada fase solo serviría para perderla al recargar. `/` conmuta entre menú, despliegue y combate según el store.

Detalle de reglas: al tocar un barco el juego dice «¡Tocado!» sin nombrarlo. El tipo solo se anuncia al hundirlo, como en el juego de mesa. El motor sí conoce el barco impactado, pero ni la interfaz ni la IA reciben ese dato.

## Accesibilidad

Cada casilla es un botón con su coordenada naval y su estado (`"C4, tocado"`). Las flechas del teclado recorren la rejilla sin tener que tabular por cien botones. Los cambios de turno, la bitácora y los avisos se anuncian con `aria-live`. Quien tenga activado «reducir movimiento» en su sistema no ve ninguna animación.

## Hacia el online

La Fase 1 está construida para no cerrar esa puerta: un servidor Node + Socket.IO puede importar `lib/juego` tal cual y actuar de árbitro autoritativo, con salas por código de invitación. Como el tablero de cada jugador viviría solo en el servidor y por la red únicamente viajarían resultados de disparo, hacer trampa desde el cliente sería estructuralmente imposible — la misma propiedad que ya tiene `VistaRival` frente a la IA.

## Notas

`npm audit` señala tres avisos en dependencias internas de Next (su `postcss` y `sharp`). El único arreglo que ofrece npm es bajar a `next@9`, así que se quedan hasta que Next publique una versión que los cierre.
