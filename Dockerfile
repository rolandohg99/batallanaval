# syntax=docker/dockerfile:1

# ATENCIÓN: el contexto de build es la carpeta PADRE (personal/), no navalgame/.
# El front depende de ../naval-core y Docker no puede copiar fuera del contexto.
# docker-compose.yml ya lo configura; a mano sería:
#   docker build -f navalgame/Dockerfile -t batalla-naval ..
#
# Node 20: la 14 del sistema no puede ejecutar Next 15 (ver .nvmrc).
FROM node:20-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---------------------------------------------------------------------------
# core — compila el motor compartido y corre sus 42 pruebas.
# Si las reglas del juego fallan, no se genera imagen.
# ---------------------------------------------------------------------------
FROM base AS core
COPY naval-core/package.json ./naval-core/
RUN cd naval-core && npm install
COPY naval-core/ ./naval-core/
# El motor no tiene dependencias de ejecución, solo de desarrollo. Una vez
# compilado y probado, sobran: dejar su node_modules aquí haría que el `npm ci`
# del front encontrara dos árboles de vitest y se negara a instalar.
RUN cd naval-core && npm test && npm run build && rm -rf node_modules tests src

# ---------------------------------------------------------------------------
# deps — solo los manifiestos, para que esta capa se reaproveche mientras no
# cambien las dependencias (editar código no vuelve a instalar nada).
# ---------------------------------------------------------------------------
FROM base AS deps
COPY --from=core /app/naval-core ./naval-core
COPY navalgame/package.json navalgame/package-lock.json ./navalgame/
RUN cd navalgame && npm ci

# ---------------------------------------------------------------------------
# dev — servidor de desarrollo con recarga en caliente.
# El código de navalgame llega por bind mount desde docker-compose.
# ---------------------------------------------------------------------------
FROM base AS dev
ENV NODE_ENV=development
COPY --from=deps /app/naval-core ./naval-core
COPY --from=deps /app/navalgame/node_modules ./navalgame/node_modules
COPY navalgame/ ./navalgame/
WORKDIR /app/navalgame
EXPOSE 3000
CMD ["npm", "run", "dev"]

# ---------------------------------------------------------------------------
# builder — compilación de producción del front.
# ---------------------------------------------------------------------------
FROM base AS builder
# Next incrusta las variables NEXT_PUBLIC_ en el bundle del navegador, así que
# la dirección de la API se fija al compilar, no al arrancar el contenedor.
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
COPY --from=deps /app/naval-core ./naval-core
COPY --from=deps /app/navalgame/node_modules ./navalgame/node_modules
COPY navalgame/ ./navalgame/
RUN cd navalgame && npm run build

# ---------------------------------------------------------------------------
# runner — imagen final: solo el servidor autónomo y los estáticos.
# Con el contexto en la carpeta padre, Next coloca la salida standalone
# respetando esa raíz: el servidor queda en navalgame/server.js.
# ---------------------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Servir como root no aporta nada y amplía el daño de cualquier fallo.
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

COPY --from=builder --chown=nextjs:nodejs /app/navalgame/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/navalgame/.next/static ./navalgame/.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "navalgame/server.js"]
