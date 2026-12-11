# 🚢 Batalla Naval — Guía de Despliegue

> Cómo poner los tres proyectos en producción, de principio a fin.
> Audiencia: quien vaya a desplegar y operar el juego.
> Para la arquitectura, ver la [Documentación Técnica](DOCUMENTACION-TECNICA.md).

---

## 1. Qué se despliega

Tres piezas y una base de datos:

```
   Internet
      │  HTTPS
      ▼
┌─────────────────┐
│  Proxy inverso  │  naval.ejemplo.com      → web
│  (Caddy/nginx)  │  api.naval.ejemplo.com  → api  (¡con WebSocket!)
└────┬───────┬────┘
     ▼       ▼
  ┌─────┐ ┌─────┐        ┌──────────────┐
  │ web │ │ api │ ─────► │ PostgreSQL 16│
  │3000 │ │4000 │        └──────────────┘
  └─────┘ └──┬──┘
             │ ambos compilan contra
             ▼
      ┌──────────────┐
      │  naval-core  │  librería, no se despliega
      └──────────────┘
```

| Pieza | Se despliega | Notas |
| --- | --- | --- |
| `naval-core` | **No** | Es una dependencia. Tiene que estar presente **al compilar** los otros dos |
| `navalgame` | Sí | Next.js en modo `standalone` |
| `backnaval` | Sí | NestJS con API HTTP y gateway Socket.IO |
| PostgreSQL 16 | Sí | Las migraciones se aplican solas al arrancar la API |

### La restricción que manda sobre todo lo demás

`navalgame` y `backnaval` declaran `"naval-core": "file:../naval-core"`. **Esa ruta relativa tiene que resolverse en la máquina donde se compila.** Condiciona qué opciones de despliegue son viables; ver §3 y §4.

---

## 2. Antes de empezar

### 2.1 Genera los secretos

```bash
openssl rand -hex 32     # → JWT_SECRETO
openssl rand -hex 24     # → contraseña de PostgreSQL
```

`JWT_SECRETO` **no tiene valor por defecto en producción**: la API se niega a arrancar sin él, y exige al menos 32 caracteres. Es deliberado — quien lo conozca puede firmar tokens y hacerse pasar por cualquier usuario.

> El `docker-compose.yml` del repositorio trae un valor de desarrollo con un nombre que lo grita (`desarrollo-local-cambiar-esto-…`). **No sirve para producción.**

### 2.2 Decide los dominios

Necesitas dos orígenes, y tienen que estar decididos **antes de compilar** el front (§5.1):

| | Ejemplo |
| --- | --- |
| Juego | `https://naval.ejemplo.com` |
| API | `https://api.naval.ejemplo.com` |

Puedes servir ambos desde un solo dominio con rutas distintas, pero entonces el proxy debe enrutar `/api` y `/socket.io` a la API y el resto al front.

### 2.3 Requisitos de la máquina

Docker y Docker Compose v2. Sin Docker: Node 20.9+ y PostgreSQL 13+ (se usa `gen_random_uuid()`, nativo desde la 13).

---

## 3. Opción A — Un servidor con Docker Compose (recomendada)

La más simple y la que respeta la restricción de `naval-core` sin trucos: las tres carpetas viajan juntas.

### 3.1 Colocar el código

Las tres carpetas **hermanas y con esos nombres exactos**:

```bash
mkdir -p /opt/naval && cd /opt/naval
git clone <repo-naval-core> naval-core
git clone <repo-navalgame> navalgame
git clone <repo-backnaval> backnaval
```

```
/opt/naval/
├─ naval-core/
├─ navalgame/
└─ backnaval/     ← desde aquí se levanta todo
```

### 3.2 El compose de producción

Crea `/opt/naval/backnaval/docker-compose.prod.yml`:

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: naval
      POSTGRES_PASSWORD: ${DB_CONTRASENA:?falta DB_CONTRASENA}
      POSTGRES_DB: batalla_naval
    volumes:
      - datos_postgres:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U naval -d batalla_naval']
      interval: 5s
      timeout: 3s
      retries: 10
    restart: unless-stopped
    # Sin `ports`: la base de datos no se expone a internet.

  api:
    build:
      context: ..
      dockerfile: backnaval/Dockerfile
      target: runner
    environment:
      NODE_ENV: production
      PUERTO: '4000'
      ORIGENES_PERMITIDOS: ${ORIGEN_WEB:?falta ORIGEN_WEB}
      DB_HOST: db
      DB_PUERTO: '5432'
      DB_USUARIO: naval
      DB_CONTRASENA: ${DB_CONTRASENA}
      DB_NOMBRE: batalla_naval
      DB_SINCRONIZAR: 'false'
      JWT_SECRETO: ${JWT_SECRETO:?falta JWT_SECRETO}
      JWT_EXPIRACION: 7d
    ports:
      - '127.0.0.1:4000:4000'   # solo local: el proxy inverso publica
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped

  web:
    build:
      context: ..
      dockerfile: navalgame/Dockerfile
      target: runner
      args:
        NEXT_PUBLIC_API_URL: ${API_PUBLICA:?falta API_PUBLICA}
    ports:
      - '127.0.0.1:3000:3000'
    depends_on:
      - api
    restart: unless-stopped

volumes:
  datos_postgres:
```

Dos diferencias importantes respecto al de desarrollo: **la base de datos no publica puerto** y api y web solo escuchan en `127.0.0.1`, de modo que lo único accesible desde fuera es el proxy inverso.

La sintaxis `${VAR:?mensaje}` hace que el despliegue **falle en el acto** si falta una variable, en lugar de arrancar con un valor por defecto inseguro.

### 3.3 El archivo de variables

`/opt/naval/backnaval/.env` (nunca en el repositorio, permisos `600`):

```bash
DB_CONTRASENA=<openssl rand -hex 24>
JWT_SECRETO=<openssl rand -hex 32>
ORIGEN_WEB=https://naval.ejemplo.com
API_PUBLICA=https://api.naval.ejemplo.com
```

```bash
chmod 600 .env
```

### 3.4 Levantar

```bash
cd /opt/naval/backnaval
docker compose -f docker-compose.prod.yml up -d --build
```

La construcción compila `naval-core`, **ejecuta sus 52 pruebas** y solo entonces genera las imágenes. Si una regla del juego está rota, no hay despliegue.

Comprobación:

```bash
docker compose -f docker-compose.prod.yml ps        # los tres "healthy"
curl -s http://127.0.0.1:4000/api/salud
# {"estado":"ok","baseDatos":"conectada","motor":{...}}
```

---

## 4. Opción B — Servicios separados (Vercel, Railway, Render…)

Viable, pero hay que resolver antes el problema de `naval-core`: una plataforma que clona **un solo repositorio** no encontrará `../naval-core`.

### 4.1 Tres formas de resolverlo

| Forma | Cómo | Cuándo |
| --- | --- | --- |
| **Monorepo** | Las tres carpetas en un único repositorio; se configura el «directorio raíz» de cada servicio | La más limpia si puedes reorganizar |
| **Dependencia git** | `"naval-core": "git+https://github.com/usuario/naval-core.git#v0.1.0"` | Sin reorganizar nada. Hay que etiquetar cada versión |
| **Registro npm** | Publicar el paquete (npm privado o GitHub Packages) | Si vas a versionarlo en serio |

Con la dependencia git, `naval-core` debe traer el `dist/` compilado o un `prepare` que lo compile al instalar. Hoy `dist/` está en `.gitignore`, así que habría que añadir a su `package.json`:

```json
"scripts": { "prepare": "npm run build" }
```

### 4.2 Front en Vercel

Ojo con dos ajustes de `next.config.mjs` pensados para Docker:

- `output: 'standalone'` — Vercel lo ignora sin problema.
- `outputFileTracingRoot: path.join(import.meta.dirname, '..')` — apunta a la carpeta padre. **En un despliegue de un solo repositorio esa carpeta no es lo que espera**; si el build falla o el bundle sale raro, quita esa línea para Vercel.

Y recuerda: `NEXT_PUBLIC_API_URL` se fija **al compilar** (§5.1).

### 4.3 API

Cualquier plataforma que soporte contenedores y **WebSockets persistentes**. Descarta las que solo ofrecen funciones sin estado: el estado de las salas vive en memoria del proceso (§8).

---

## 5. Variables de entorno

### 5.1 Front (`navalgame`) — se fijan AL COMPILAR

| Variable | Ejemplo |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://api.naval.ejemplo.com` |

> **Next incrusta las variables `NEXT_PUBLIC_` en el JavaScript que descarga el navegador, en el momento de compilar.** Cambiarla en el contenedor ya construido no hace nada: hay que **reconstruir la imagen**. Es el error más fácil de cometer en este despliegue.
>
> Es la dirección que usa el navegador del usuario, así que es el dominio público de la API — nunca `http://api:4000`, que solo existe dentro de la red de Docker.

### 5.2 API (`backnaval`) — se leen al arrancar

| Variable | Obligatoria | Por defecto | Notas |
| --- | --- | --- | --- |
| `NODE_ENV` | Sí | — | `production` activa la exigencia de `JWT_SECRETO` |
| `PUERTO` | No | `4000` | |
| `ORIGENES_PERMITIDOS` | **Sí** | `http://localhost:3000` | Origen exacto del front, con esquema y sin barra final. Varios separados por comas |
| `JWT_SECRETO` | **Sí** | — | Mínimo 32 caracteres. Sin él la API no arranca |
| `JWT_EXPIRACION` | No | `7d` | Formato `30m`, `12h`, `7d`; se valida al arrancar |
| `DB_HOST` / `DB_PUERTO` | Sí | `localhost` / `5433` | En Docker: `db` / `5432` |
| `DB_USUARIO` / `DB_CONTRASENA` / `DB_NOMBRE` | Sí | `naval`/`naval`/`batalla_naval` | |
| `DB_SINCRONIZAR` | No | `false` | **Déjala en `false`.** En `true`, TypeORM altera el esquema solo |

`ORIGENES_PERMITIDOS` gobierna **dos cosas**: el CORS de la API y el del gateway de sockets. Si no coincide exactamente con el origen del front, el juego carga pero el modo online no conecta.

---

## 6. Proxy inverso y HTTPS

### 6.1 El requisito que rompe despliegues

El cliente se conecta con **`transports: ['websocket']`, sin respaldo por *polling***. Si el proxy no reenvía la petición de *upgrade*, **el modo online no funciona en absoluto**: no se degrada, simplemente no conecta. El juego contra la máquina seguirá funcionando, lo que despista mucho al diagnosticar.

Socket.IO escucha en **`/socket.io/`**, no bajo `/api`: el prefijo global de Nest solo afecta a los controladores HTTP.

### 6.2 Caddy (lo más simple, TLS automático)

`/etc/caddy/Caddyfile`:

```caddyfile
naval.ejemplo.com {
    reverse_proxy 127.0.0.1:3000
}

api.naval.ejemplo.com {
    # Caddy reenvía el upgrade de WebSocket sin configuración extra.
    reverse_proxy 127.0.0.1:4000
}
```

### 6.3 nginx

```nginx
server {
    listen 443 ssl http2;
    server_name naval.ejemplo.com;
    # ssl_certificate ... (certbot)

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 443 ssl http2;
    server_name api.naval.ejemplo.com;

    # ─── WebSocket: sin esto el modo online no conecta ───
    location /socket.io/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400;   # una partida puede durar mucho en silencio
    }

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

El `proxy_read_timeout` alto importa: entre turno y turno puede no viajar nada durante minutos, y un timeout corto cortaría la partida.

### 6.4 Comprobar que el WebSocket pasa

```bash
curl -i -N -H "Connection: Upgrade" -H "Upgrade: websocket" \
  -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" \
  https://api.naval.ejemplo.com/socket.io/?EIO=4&transport=websocket
```

Debe responder `101 Switching Protocols`. Un `400` o un `200` significa que el proxy no está reenviando el upgrade.

---

## 7. Base de datos

### 7.1 Migraciones

**Se aplican solas al arrancar la API** (`migrationsRun: true`), así que un despliegue no exige ningún paso manual. `synchronize` está apagado a propósito: dejar que TypeORM altere el esquema porque cambió una entidad es la forma más rápida de perder datos.

Los comandos manuales corren **desde el código fuente**, no dentro de la imagen de producción: la CLI de TypeORM necesita los `.ts` y `ts-node`, y el `runner` solo lleva `dist/` y las dependencias de producción.

```bash
cd backnaval
npm install                    # necesita las devDependencies
npm run migracion:ejecutar     # aplica las pendientes
npm run migracion:revertir     # deshace la última
```

Apuntan a la base que digan `DB_HOST` y `DB_PUERTO`, así que para tocar la de producción hay que abrir un túnel:

```bash
ssh -L 5433:localhost:5432 usuario@servidor
# y en otra terminal, con DB_HOST=localhost DB_PUERTO=5433
```

Al añadir o cambiar una entidad: `npm run migracion:generar -- src/migraciones/NombreDescriptivo`, revisar el SQL generado y commitearlo.

### 7.2 Copias de seguridad

Sin esto no hay despliegue serio. Una copia diaria con retención de 14 días:

```bash
#!/bin/bash
# /opt/naval/respaldo.sh
set -euo pipefail
DESTINO=/opt/naval/respaldos
mkdir -p "$DESTINO"
cd /opt/naval/backnaval
docker compose -f docker-compose.prod.yml exec -T db \
  pg_dump -U naval batalla_naval | gzip > "$DESTINO/naval-$(date +%F-%H%M).sql.gz"
find "$DESTINO" -name 'naval-*.sql.gz' -mtime +14 -delete
```

```bash
chmod +x /opt/naval/respaldo.sh
# crontab -e
0 4 * * * /opt/naval/respaldo.sh
```

Restaurar:

```bash
gunzip -c naval-2026-08-02-0400.sql.gz | \
  docker compose -f docker-compose.prod.yml exec -T db psql -U naval batalla_naval
```

> Prueba la restauración al menos una vez. Una copia que nunca se ha restaurado no es una copia, es una esperanza.

---

## 8. Límite de escalado que conviene conocer ya

**El estado de las salas vive en la memoria del proceso de la API.** Dos consecuencias:

1. **Reiniciar la API corta las partidas en curso.** Las terminadas están a salvo en la base de datos; las que estaban jugándose se pierden. Despliega cuando haya poca gente.
2. **No se puede correr más de una instancia.** Dos réplicas no comparten salas: un jugador entraría en una y su rival en otra, y no se verían.

Para levantar esa limitación hacen falta dos cosas, ambas con el mismo componente:

- Mover el estado de las salas a **Redis**.
- Añadir el **adaptador de Redis para Socket.IO**, para que los eventos lleguen a todas las instancias.

Mientras tanto: una sola instancia de `api`, y `restart: unless-stopped` para que se recupere de una caída.

Una API modesta aguanta de sobra: una partida son dos tableros de cien casillas y unos pocos mensajes por minuto.

---

## 9. Checklist antes de abrir al público

- [ ] `JWT_SECRETO` generado con `openssl rand -hex 32`, distinto del de desarrollo
- [ ] Contraseña de PostgreSQL propia, no `naval`
- [ ] `NODE_ENV=production` en la API
- [ ] `DB_SINCRONIZAR=false`
- [ ] `ORIGENES_PERMITIDOS` con el dominio real del front, exacto
- [ ] `NEXT_PUBLIC_API_URL` correcto **en el momento de construir** la imagen del front
- [ ] La base de datos **no** publica puerto hacia internet
- [ ] `api` y `web` escuchan solo en `127.0.0.1`; solo el proxy está expuesto
- [ ] HTTPS activo en los dos dominios
- [ ] El WebSocket devuelve `101` a través del proxy (§6.4)
- [ ] Copias de seguridad programadas **y una restauración probada**
- [ ] `.env` con permisos `600` y fuera del repositorio
- [ ] Cuentas de prueba (`ana@ejemplo.com`, `ben@ejemplo.com`) borradas si la base viene de desarrollo

Borrar las cuentas de prueba:

```sql
DELETE FROM partidas WHERE jugador_a_id IN (SELECT id FROM usuarios WHERE correo LIKE '%@ejemplo.com')
                        OR jugador_b_id IN (SELECT id FROM usuarios WHERE correo LIKE '%@ejemplo.com');
DELETE FROM usuarios WHERE correo LIKE '%@ejemplo.com';
```

### Lo que este despliegue NO trae

Decisiones conscientes, no olvidos. Si el juego se abre de verdad al público, revísalas:

| Falta | Riesgo | Mitigación |
| --- | --- | --- |
| **Límite de peticiones** | Fuerza bruta contra `/api/auth/login` | Añadir `@nestjs/throttler`, o limitar en el proxy |
| **Verificación de correo** | Cuentas con correos falsos | Solo importa si vas a mandar correos |
| **Recuperación de contraseña** | Una cuenta perdida es irrecuperable | Requiere servicio de envío |
| **Límite de salas por usuario** | Alguien podría crear salas en bucle | El barrido cada 6 h acota el daño |
| **Registro y métricas** | Diagnóstico a ciegas | Los logs de Nest van a stdout: recógelos con `docker logs` o un agente |

---

## 10. Actualizar una versión desplegada

```bash
cd /opt/naval
for p in naval-core navalgame backnaval; do (cd $p && git pull); done

cd backnaval
docker compose -f docker-compose.prod.yml up -d --build
```

Las migraciones nuevas se aplican solas al arrancar la API.

**Actualiza siempre `naval-core` a la vez que los otros dos.** Es la fuente de las reglas y del contrato de red: si el front y la API compilan contra versiones distintas, se desincronizan de formas sutiles y difíciles de diagnosticar.

Volver atrás:

```bash
for p in naval-core navalgame backnaval; do (cd $p && git checkout <tag-anterior>); done
cd backnaval && docker compose -f docker-compose.prod.yml up -d --build
```

Si la versión mala incluía una migración, revierte la base **antes** de volver atrás el código (`npm run migracion:revertir`).

---

## 11. Diagnóstico

| Síntoma | Causa probable | Qué mirar |
| --- | --- | --- |
| La API no arranca, error de `JWT_SECRETO` | Falta o tiene menos de 32 caracteres | El `.env`; es a propósito |
| La API reinicia en bucle | No encuentra la base de datos | `docker compose logs api`; reintenta 10 veces cada 3 s |
| `Cannot find module '/app/backnaval/dist/main.js'` | Compilado con el tsconfig equivocado | `nest build` debe usar `tsconfig.build.json` |
| El juego carga pero **online no conecta** | Proxy sin upgrade de WebSocket, u `ORIGENES_PERMITIDOS` mal | §6.4; consola del navegador |
| «No se pudo conectar con el servidor» al entrar | `NEXT_PUBLIC_API_URL` apunta a otro sitio | Se fija **al compilar**: reconstruye la imagen del front |
| Errores de CORS en la consola | El origen no coincide exactamente | Esquema, dominio, puerto, sin barra final |
| Las partidas en curso desaparecen | La API se reinició | Esperado hoy: el estado está en memoria (§8) |
| Dos jugadores no se ven en la misma sala | Hay más de una instancia de la API | Reducir a una, o implementar Redis (§8) |
| `npm ci` falla al construir | Lock files desincronizados tras tocar `naval-core` | Regenerar los `package-lock.json` de los consumidores |

Logs:

```bash
docker compose -f docker-compose.prod.yml logs -f api
docker compose -f docker-compose.prod.yml logs -f web
docker compose -f docker-compose.prod.yml exec db psql -U naval batalla_naval -c '\dt'
```

---

## 12. Despliegue local de prueba

Para ensayarlo todo sin dominios ni TLS, el compose de desarrollo:

```bash
cd backnaval
docker compose up --build
```

Juego en `http://localhost:3000`, API en `http://localhost:4000/api`, PostgreSQL en `localhost:5433`. Trae valores de desarrollo para todo y **no sirve para producción**.

Comprobación completa con la pila arriba, incluida la auditoría de seguridad del protocolo:

```bash
cd backnaval && node tests/e2e-partida.mjs
```
