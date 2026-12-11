# 🛠 Batalla Naval — Documentación Técnica

> Arquitectura, código, API, base de datos y operación.
> Audiencia: desarrolladores. Para las reglas del producto, ver la [Documentación Funcional](DOCUMENTACION-FUNCIONAL.md). Para poner esto en producción, la [Guía de Despliegue](DESPLIEGUE.md).

---

## 1. Visión general

**Tres proyectos independientes** en carpetas hermanas, no un monorepo:

```
┌──────────────────────────┐  HTTP /api  ┌───────────────────────────┐
│  navalgame  (Next.js 15) │ ──────────► │  backnaval  (NestJS 11)   │
│  puerto 3000             │   JWT       │  puerto 4000              │
│                          │             │  · /api/auth              │
│  · Juego contra la IA    │  WebSocket  │  · /api/partidas          │
│    (100 % en el cliente) │ ◄─────────► │  · Gateway de salas       │
│  · Modo online           │  Socket.IO  │    (Socket.IO)            │
└────────────┬─────────────┘             └────────────┬──────────────┘
             │                                        │ TypeORM 0.3
             │                                        ▼
             │                           ┌───────────────────────────┐
             │                           │  PostgreSQL 16            │
             │                           │  usuarios · partidas      │
             │                           └───────────────────────────┘
             │                                        │
             └──────────────────┬─────────────────────┘
                                ▼
                  ┌───────────────────────────┐
                  │  naval-core               │
                  │  Motor de reglas puro     │
                  │  Sin React, Nest ni DOM   │
                  │  52 pruebas               │
                  └───────────────────────────┘
```

### Por qué tres y no dos

El cliente necesita las reglas para la IA offline y para la vista previa de colocación. El servidor las necesita para arbitrar las partidas online. Si vivieran duplicadas acabarían divergiendo, y **una discrepancia entre lo que el cliente cree y lo que el servidor decide es el fallo más difícil de depurar que puede tener un juego por turnos en red**. `naval-core` es la única fuente de verdad de las reglas, y también del contrato de red.

### Estado

Las dos fases están completas: juego contra la IA, y multijugador online con cuentas, salas, persistencia y ranking.

---

## 2. Estructura de los proyectos

**La disposición y los nombres no son negociables.** Ambos consumidores declaran `"naval-core": "file:../naval-core"`, y los dos Dockerfile usan la carpeta padre como contexto refiriéndose a las carpetas por nombre.

```
personal/
├─ naval-core/                 Motor + contrato de red (librería)
│  ├─ src/
│  │  ├─ index.ts              Reexporta todo el paquete
│  │  ├─ tipos.ts              Coord, Barco, Tablero, EstadoPartida, VistaRival
│  │  ├─ constantes.ts         Tamaño del tablero, flota, reglas por defecto
│  │  ├─ rng.ts                Aleatoriedad inyectable (mulberry32)
│  │  ├─ tablero.ts            Colocar, validar, disparar, proyectar
│  │  ├─ colocacion.ts         Despliegue aleatorio legal
│  │  ├─ partida.ts            Partida contra la IA (bandos jugador/ia)
│  │  ├─ pvp.ts                Partida entre personas (bandos a/b)
│  │  ├─ ia.ts                 Tres niveles de dificultad
│  │  └─ protocolo.ts          Eventos y DTOs del multijugador
│  └─ tests/                   5 archivos, 52 pruebas
│
├─ navalgame/                  Frontend
│  ├─ src/
│  │  ├─ app/                  App Router: page.tsx, layout.tsx, /como-jugar
│  │  ├─ components/
│  │  │  ├─ (Tablero, Celda, ColocarFlota, Combate, PanelFlota…)
│  │  │  └─ online/            Autenticacion, Lobby, SalaOnline, Online
│  │  └─ lib/
│  │     ├─ api.ts             Cliente HTTP de la API
│  │     ├─ estado/usePartida.ts     Store del modo contra la IA
│  │     ├─ estado/useSesion.ts      Store de la cuenta
│  │     ├─ estado/useSalaOnline.ts  Store del socket
│  │     ├─ sonido.ts          Web Audio sintetizado
│  │     └─ textos.ts          Todos los textos
│  └─ docs/                    Este documento y el funcional
│
└─ backnaval/                  Backend
   ├─ src/
   │  ├─ main.ts               Arranque, prefijo /api, CORS, validación
   │  ├─ config/               Configuración por entorno
   │  ├─ base-datos/           Conexión TypeORM + DataSource de la CLI
   │  ├─ migraciones/          Esquema versionado
   │  ├─ usuarios/             Entidad Usuario
   │  ├─ auth/                 Registro, login, JWT, guard
   │  ├─ salas/                Gateway Socket.IO y arbitraje
   │  ├─ partidas/             Persistencia, historial y ranking
   │  └─ salud/                GET /api/salud
   ├─ tests/                   21 pruebas + script E2E
   └─ docker-compose.yml       ← LA PILA COMPLETA: db + api + web
```

### Versiones instaladas

| | Versión |
| --- | --- |
| Node | 20.18.0 (mínimo 20.9) |
| Next.js | 15.5.22 · React 19.2.8 · Zustand 5.0.14 |
| NestJS | 11.1.28 · TypeORM 0.3.31 · pg 8.22.0 |
| Socket.IO | 4.8.3 (servidor y cliente) |
| bcryptjs | 3.0.3 |
| PostgreSQL | 16 (alpine) |
| TypeScript | 5.7 · Vitest 2.1.9 |

> ⚠️ El `node` global de la máquina de desarrollo es la **v14**, que no puede ejecutar Next 15 ni Vitest 2 (falla con `SyntaxError: Unexpected token '??='`). Hay `.nvmrc`: `nvm use 20.18.0`.

---

## 3. `naval-core` — el motor

TypeScript puro: **sin React, sin Nest, sin DOM, sin red y sin `Math.random`**. Compila a **CommonJS** con sus `.d.ts`, para que lo consuman igual de bien Next.js (webpack) y NestJS (Node).

### 3.1 Modelo de datos

```ts
type Coord = { fila: number; col: number }        // 0–9 ambos
type MarcaDisparo = 'agua' | 'tocado'

interface Barco {
  id: string          // coincide con `tipo`: cada barco aparece una vez
  tipo: TipoBarco     // portaaviones | acorazado | crucero | submarino | destructor
  tamano: number
  origen: Coord
  orientacion: Orientacion
  impactos: boolean[] // paralelo a las celdas, desde el origen
}

interface Tablero {
  barcos: Barco[]
  disparos: Record<string, MarcaDisparo>   // clave "fila,col"
}

type ResultadoDisparo =
  | { tipo: 'repetido'; coord: Coord }
  | { tipo: 'agua';     coord: Coord }
  | { tipo: 'tocado';   coord: Coord; barcoId: string }
  | { tipo: 'hundido';  coord: Coord; barcoId: string; celdas: Coord[] }
```

### 3.2 Dos máquinas de partida

| Módulo | Bandos | Para qué |
| --- | --- | --- |
| `partida.ts` | `jugador` / `ia` | Partida contra la máquina |
| `pvp.ts` | `a` / `b` | Partida entre dos personas |

Son máquinas separadas a propósito. Reutilizar la primera llamando `ia` a una persona funcionaría, pero dejaría un nombre mintiendo en cada línea del servidor. La lógica de turnos son quince líneas; el trabajo de verdad —colocar, disparar, hundir— se comparte tal cual.

### 3.3 Inmutabilidad y aleatoriedad

Las funciones **no mutan**: `disparar(tablero, coord)` devuelve `{ tablero, resultado }` con un tablero nuevo. Eso encaja directamente con React y hace triviales el historial y la revancha.

Ninguna función llama a `Math.random`: reciben `rng: () => number`. En producción se siembra con la hora (`rngDelReloj`); en los tests con `mulberry32(semilla)`, de modo que **la IA y el despliegue aleatorio son 100 % reproducibles**.

### 3.4 `vistaDe()` — la frontera de seguridad

```ts
interface VistaRival {
  disparos: Record<string, MarcaDisparo>
  hundidos: { tipo: TipoBarco; tamano: number; celdas: Coord[] }[]
  tamanosAFlote: number[]
}
```

`vistaDe(tablero)` proyecta un tablero a **lo que su rival puede saber legítimamente**. Las posiciones de los barcos a flote no están en la estructura que devuelve.

Esa misma función sirve para dos cosas: la IA la recibe en vez del tablero (no puede hacer trampa aunque el código quisiera), y **el servidor la usa para decidir qué mandar por el socket**. La garantía es de tipos, no de disciplina.

`tableroDesdeVista()` hace el camino inverso en el cliente: envuelve una `VistaRival` en forma de `Tablero` para que los componentes de la interfaz la pinten sin saber si vienen del motor local o de la red.

### 3.5 Los tres niveles de IA

**Grumete** — disparo al azar entre las casillas vírgenes.

**Oficial** — cazar y rematar. Sin rastro busca en **damero** (`(fila+col) % 2 === 0`): como el barco más pequeño mide 2 casillas, revisar una de cada dos no puede saltarse ninguno y reduce a la mitad el espacio de búsqueda. Con impactos sin rematar los agrupa en rachas y ataca los vecinos; con dos alineados solo prolonga la línea.

**Almirante** — mapa de probabilidad. Para cada barco a flote cuenta todas las colocaciones compatibles con lo observado y dispara donde más se acumulan. En modo remate solo considera las que cubren impactos pendientes, ponderadas `50^(cubiertos)`.

Medias reales sobre 1000 partidas: **Grumete 95,4 · Oficial 52,3 · Almirante 44,6** disparos.

---

## 4. El protocolo online

Definido en `naval-core/src/protocolo.ts` y compartido por los dos lados, así que un cambio incompatible rompe la compilación de ambos en vez de aparecer como un error raro en ejecución.

### 4.1 Eventos

| Dirección | Evento | Carga |
| --- | --- | --- |
| C → S | `sala:crear` | `{ reglas? }` |
| C → S | `sala:unirse` | `{ codigo }` |
| C → S | `sala:reanudar` | `{ codigo }` |
| C → S | `sala:desplegar` | `{ codigo, barcos[] }` |
| C → S | `sala:disparar` | `{ codigo, coord }` |
| C → S | `sala:abandonar` | `{ codigo }` |
| S → C | `sala:estado` | `EstadoSala` completo |
| S → C | `sala:error` | `{ codigo, mensaje }` |

### 4.2 Estado completo en cada cambio

El servidor no manda eventos incrementales («fulano disparó a C4»): manda **el estado entero** tras cada acción. Con dos jugadores y cien casillas el mensaje es pequeño, y **elimina de raíz la posibilidad de que cliente y servidor se desincronicen**. El cliente no tiene lógica de juego: solo guarda lo último que llegó.

### 4.3 Por qué no se puede hacer trampa

Tres barreras, todas estructurales:

1. **Cada jugador recibe su propia proyección.** `estadoPara(sala, bando)` construye un `EstadoSala` con `tuTablero` (el propio, completo) y `vistaRival` (la proyección del otro). El servidor **nunca serializa un objeto que contenga los dos tableros completos**, y nunca emite a la sala entera: envía a cada socket por separado.

2. **`ResultadoPublico` omite el barco al tocar.** El `ResultadoDisparo` del motor lleva `barcoId`, que revelaría qué barco has alcanzado antes de hundirlo. El tipo publicado no tiene ese campo; solo el hundimiento anuncia el tipo. La omisión está en el tipo, no en el cuidado de quien escriba el servidor.

3. **El servidor reconstruye y revalida todo.** No acepta un tablero del cliente, solo las posiciones que dice haber elegido, y las coloca una a una con `puedeColocar`. Cada disparo pasa por `disparoPvP`, que comprueba fase, turno y repetición.

### 4.4 Códigos de error

`SALA_NO_EXISTE`, `SALA_LLENA`, `NO_ESTAS_EN_SALA`, `DESPLIEGUE_INVALIDO`, `NO_ES_TU_TURNO`, `FASE_INCORRECTA`, `CASILLA_REPETIDA`, `NO_AUTENTICADO`.

---

## 5. Frontend (`navalgame`)

### 5.1 Enrutado

| Ruta | Qué es |
| --- | --- |
| `/` | Client component que conmuta entre `Menu`, `ColocarFlota`, `Combate` y `Online` según el store |
| `/como-jugar` | Página estática con las reglas |

**El flujo vive en el estado, no en la ruta.** La partida está en memoria; darle una URL a cada fase solo serviría para perderla al recargar.

### 5.2 Los tres stores

| Store | Responsabilidad |
| --- | --- |
| `usePartida` | Modo contra la IA: pantalla actual, dificultad, variantes, despliegue, partida |
| `useSesion` | Cuenta: token, usuario, registro, login, restauración |
| `useSalaOnline` | Socket: conexión, último `EstadoSala` recibido, emisión de eventos |

`useSalaOnline` **no tiene lógica de juego**. Cualquier regla reimplementada en el cliente podría discrepar de la del servidor, y el servidor es quien manda.

### 5.3 Reutilización de componentes entre los dos modos

`Tablero`, `Celda` y `PanelFlota` **no saben si están en una partida local o en red**. Reciben un `Tablero` y un `revelarBarcos`; `aspectoDe()` ya pinta los barcos hundidos aunque los demás no se revelen. En el online, `tableroDesdeVista()` envuelve la proyección del servidor en esa misma forma.

`RegistroDisparos` recibe entradas ya formateadas, porque los dos modos describen sus resultados de forma distinta: el motor devuelve `ResultadoDisparo` y el servidor `ResultadoPublico`.

### 5.4 El token

Se guarda en `localStorage`. Es vulnerable a XSS, a diferencia de una cookie `HttpOnly`. Se acepta porque el front y la API viven en dominios distintos —lo que complica las cookies— y porque un token robado **solo permite jugar partidas**: no hay pagos, ni datos personales más allá del correo, ni permisos administrativos.

---

## 6. Backend (`backnaval`)

### 6.1 Arranque

Prefijo global `/api`; CORS restringido a `ORIGENES_PERMITIDOS`; `ValidationPipe` global con `whitelist` y **`forbidNonWhitelisted`** (un campo que el DTO no declara hace fallar la petición en vez de ignorarse en silencio); escucha en `0.0.0.0` porque dentro de un contenedor `localhost` no es alcanzable desde fuera.

### 6.2 Endpoints

| Método | Ruta | Auth | Devuelve |
| --- | --- | --- | --- |
| `GET` | `/api/salud` | — | Estado de la base de datos y del motor |
| `POST` | `/api/auth/registro` | — | `{ token, usuario }` |
| `POST` | `/api/auth/login` | — | `{ token, usuario }` |
| `GET` | `/api/auth/yo` | JWT | El usuario del token |
| `GET` | `/api/partidas/mias` | JWT | Historial propio (20 últimas) |
| `GET` | `/api/partidas/ranking` | — | Top 10 por victorias |

`/api/salud` comprueba a propósito **las dos cosas que pueden estar rotas al levantar la pila**: que PostgreSQL responde y que `naval-core` se ha cargado. Lo segundo no es decorativo — el motor entra por enlace simbólico desde fuera de la carpeta, y es justo lo que se rompe al contenerizar.

### 6.3 Autenticación

- **bcrypt con 12 rondas** para el hash.
- **JWT** con caducidad configurable (7 días por defecto), verificado por `JwtAuthGuard` en HTTP y en el **handshake del socket**: quien no traiga token válido no llega a conectarse, así que ningún manejador tiene que preguntarse si hay usuario.
- El login usa un **hash señuelo** cuando el correo no existe, para gastar el mismo tiempo que una comparación real. Sin eso, la diferencia de latencia revela qué correos tienen cuenta.
- Los mensajes de error de login son idénticos en los dos casos: decir «ese correo no existe» convierte el login en un buscador de cuentas registradas.
- `hashContrasena` es `select: false`: no sale de la base de datos salvo que se pida explícitamente.
- **`JWT_SECRETO` no tiene valor por defecto en producción**: arrancar sin él es un error fatal. En desarrollo se genera uno efímero, que invalida las sesiones en cada reinicio — molesto a propósito.

### 6.4 Las salas

`SalaService` guarda el estado vivo en un `Map` **en memoria**, no en Postgres: una partida en curso son dos `Tablero` y un turno, y escribirlo a disco en cada disparo no aporta nada.

- Código de 6 caracteres del alfabeto `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (sin 0/O ni 1/I/L: un código se dicta en voz alta).
- Un jugador desconectado **no sale de la sala**: se marca `socketId = null` y la partida le espera.
- Un barrido cada 15 minutos descarta las salas sin nadie conectado y más de 6 horas sin actividad. Sin él, el `Map` crecería para siempre.

`SalasGateway` es una capa fina: autentica, delega en el servicio, difunde el estado a cada jugador y traduce `ErrorSalaException` en eventos `sala:error`.

### 6.5 Persistencia de partidas

`PartidasService.registrarSiTermino` se llama tras cada acción del gateway y no hace nada si la partida no ha acabado. Un `Set` de códigos ya guardados evita duplicados. Si el guardado falla, **se registra el error pero no se tumba la sala**: la partida ya se jugó.

La bitácora se guarda en JSONB en su **versión pública**, así que ni siquiera en la base de datos queda registro de dónde estaba la flota de nadie.

---

## 7. Base de datos

PostgreSQL 16. El esquema se mueve con **migraciones** (`src/migraciones`), que se ejecutan solas al arrancar (`migrationsRun: true`), de modo que levantar la pila con Docker no exige ningún paso manual. `synchronize` está apagado: dejar que TypeORM altere el esquema en producción es la forma más rápida de perder datos.

```
usuarios
  id                uuid PK      DEFAULT gen_random_uuid()
  apodo             varchar(20)  ÚNICO
  correo            varchar(160) ÚNICO
  hash_contrasena   varchar(100) (select: false)
  creado_en         timestamp

partidas
  id                uuid PK
  codigo            varchar(8)
  jugador_a_id      uuid  (índice)
  jugador_b_id      uuid  (índice)
  apodo_a, apodo_b  varchar(20)   ← copia: el historial sobrevive a un cambio de apodo
  ganador_id        uuid  (índice, nullable)
  disparos_a/_b     int
  bitacora          jsonb         ← versión pública, sin barcos a flote
  terminada_en      timestamp     (índice)
```

`gen_random_uuid()` es nativo desde PostgreSQL 13; evita depender de la extensión `uuid-ossp`, que exige permisos de superusuario.

Comandos de migración: `npm run migracion:generar`, `migracion:ejecutar`, `migracion:revertir`.

| | Valor |
| --- | --- |
| Base de datos | `batalla_naval` |
| Usuario / contraseña | `naval` / `naval` (solo desarrollo) |
| Puerto en el host | **5433** (para no chocar con otro PostgreSQL local) |
| Puerto en la red de Docker | 5432 |

---

## 8. Configuración (variables de entorno)

### Backend

| Variable | Por defecto | Para qué |
| --- | --- | --- |
| `PUERTO` | `4000` | Puerto de la API |
| `ORIGENES_PERMITIDOS` | `http://localhost:3000` | Orígenes CORS (HTTP y socket), separados por comas |
| `DB_HOST` / `DB_PUERTO` | `localhost` / `5433` | En Docker: `db` / `5432` |
| `DB_USUARIO` / `DB_CONTRASENA` / `DB_NOMBRE` | `naval` / `naval` / `batalla_naval` | |
| `DB_SINCRONIZAR` | `false` | Si `true`, TypeORM crea tablas desde las entidades |
| `JWT_SECRETO` | — | **Obligatorio en producción**, mínimo 32 caracteres |
| `JWT_EXPIRACION` | `7d` | Formato `30m`, `12h`, `7d`; se valida al arrancar |

### Frontend

| Variable | Por defecto | Para qué |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` | Dirección de la API |

> Next **incrusta las variables `NEXT_PUBLIC_` en el bundle al compilar**, no al arrancar. En Docker se pasa como `ARG` de build, no como variable del contenedor. Es la dirección que usa el navegador del usuario, así que apunta al host, no al nombre del servicio.

---

## 9. Docker y operación

### 9.1 Levantar la pila completa

```bash
cd backnaval
docker compose up --build
```

| Servicio | Puerto | Imagen |
| --- | --- | --- |
| `web` | 3000 | `backnaval-web` |
| `api` | 4000 | `backnaval-api` |
| `db` | 5433 | `postgres:16-alpine` |

Solo el juego contra la IA, sin backend: `cd navalgame && docker compose up --build`.

### 9.2 El contexto de build es la carpeta padre

**Es lo menos evidente de todo el montaje.** Ambos proyectos dependen de `../naval-core`, y Docker no puede copiar fuera de su contexto. Por eso `context: ..` y `dockerfile: <proyecto>/Dockerfile`, y cada proyecto lleva un **`Dockerfile.dockerignore`** que excluye todo (`*`) y readmite solo lo necesario — si no, Docker enviaría como contexto la carpeta padre entera.

### 9.3 Etapas de las imágenes

| Etapa | Qué hace |
| --- | --- |
| `core` | Compila `naval-core` y **corre sus 52 pruebas**. Si las reglas fallan, no se genera imagen |
| `deps` | `npm ci` a partir de los manifiestos solo |
| `dev` | Servidor en modo watch, código por bind mount |
| `builder` | Compilación de producción |
| `runner` | Imagen final, usuario sin privilegios (`nextjs` / `nest`), con `HEALTHCHECK` |

### 9.4 Cuatro trampas resueltas que conviene no reintroducir

**`naval-core` se poda antes del `npm ci` del consumidor.** El motor solo tiene dependencias de desarrollo. Si su `node_modules` llega a la etapa `deps`, el `npm ci` del consumidor encuentra dos árboles de Vitest y **se niega a instalar** con un conflicto de `picomatch`. La etapa `core` termina con `rm -rf node_modules tests src`.

**`outputFileTracingRoot` está fijado en `next.config.mjs`.** Con `naval-core` fuera de la carpeta, Next deduce la raíz y la salida `standalone` cambia de sitio según dónde se compile.

**`nest build` usa `tsconfig.build.json`.** El `tsconfig.json` incluye `tests/**/*` para que el editor y `tsc --noEmit` los comprueben, pero eso hace que la raíz común sea el proyecto y la salida acabe en `dist/src/main.js` en vez de `dist/main.js`. El tsconfig de build excluye las pruebas.

**Los lock files son sensibles.** Tras cambiar dependencias de `naval-core` hay que regenerar los `package-lock.json` de los consumidores o `npm ci` fallará.

### 9.5 Desarrollo sin Docker

```bash
nvm use 20.18.0

cd naval-core  && npm install && npm run build   # o `npm run dev` (tsc --watch)
cd ../backnaval && npm install && npm run start:dev  # :4000
cd ../navalgame && npm install && npm run dev        # :3000
```

Los consumidores leen `dist/`, no `src/`: al tocar el motor hay que recompilarlo.

---

## 10. Calidad, pruebas y limitaciones

### 10.1 Comprobaciones disponibles

| Proyecto | `npm test` | `npm run lint` |
| --- | --- | --- |
| `naval-core` | **52 pruebas**: tablero, colocación, partida IA, PvP, IA | `tsc --noEmit` |
| `backnaval` | **21 pruebas** del servicio de salas | `tsc --noEmit` |
| `navalgame` | ⏳ Ninguna todavía | `tsc --noEmit` |

Además, `backnaval/tests/e2e-partida.mjs` juega una **partida online completa entre dos clientes reales** contra la pila levantada, y audita todos los marcos recibidos. Se ejecuta con `node tests/e2e-partida.mjs` con la pila arriba.

### 10.2 Qué cubren las pruebas de seguridad

| Comprobación | Dónde |
| --- | --- |
| `vistaDe` no filtra barcos a flote | `naval-core/tests/tablero.test.ts` |
| El estado de un jugador nunca contiene los barcos del rival | `backnaval/tests/sala.service.test.ts` |
| Tocar no revela el barco; hundir sí | `sala.service.test.ts` y E2E |
| El servidor rechaza despliegues ilegales, disparos fuera de turno y casillas repetidas | `sala.service.test.ts` y E2E |
| Un token inválido no consigue conexión de socket | E2E |
| Ningún marco de una partida real filtra la flota rival | E2E, auditando los 77 marcos de una partida |

### 10.3 Limitaciones conocidas

| Limitación | Detalle |
| --- | --- |
| **Sin pruebas de UI** | Los componentes se han verificado a mano en el navegador |
| **Estado de salas solo en memoria** | Un reinicio del servidor pierde las partidas en curso, y no se puede escalar a varias instancias. El sitio natural para arreglarlo es Redis, también como adaptador de Socket.IO |
| **Sin emparejamiento** | Solo salas privadas por código |
| **Sin recuperación de contraseña** | Haría falta un servicio de envío de correo |
| **Ranking en memoria del proceso** | Se agrega recorriendo las últimas 1000 partidas en cada petición. Con volumen habría que pasarlo a SQL agregado o a una tabla materializada |
| **Token en `localStorage`** | Ver 5.4 |
| **`npm audit` en el front** | 3 avisos en dependencias internas de Next (su `postcss` y `sharp`); el único arreglo que ofrece npm es bajar a `next@9`. El backend tiene **0 vulnerabilidades** en producción |
| **Dependencia `file:`** | Funciona en local y en Docker, pero desplegar `backnaval` por separado exigiría publicar `naval-core` (registro privado o dependencia `git+https://…#v0.1.0`) |

---

## 11. Convenciones del proyecto

- **Todo el código en español**: funciones, variables, tipos, rutas de la API y comentarios. `disparoDe`, `flotaHundida`, `puedeColocar`.
- **Comentarios que explican el porqué, no el qué.**
- **TypeScript estricto** con `noUncheckedIndexedAccess` en los tres proyectos.
- **Funciones puras en el motor**: nada muta su entrada, nada llama a `Math.random`, nada toca la red ni el DOM.
- **Los textos de interfaz nunca se escriben en los componentes**: van en `textos.ts`.
- **Coordenadas**: internamente `{ fila, col }` de 0 a 9; de cara al usuario, notación naval `C4` vía `nombreCoord`.
- **El cliente no reimplementa reglas.** Valida para dar buena experiencia (vista previa de colocación), pero la autoridad es siempre el servidor.
