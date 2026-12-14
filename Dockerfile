# Imagen de producción aislada para Diferacsa ERP & TPV (Next.js 15 + Prisma SQLite WAL)
FROM node:22-bookworm-slim AS base

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
ENV TZ=America/Guatemala

# 1. Dependencias y cliente Prisma
COPY package.json package-lock.json ./
COPY prisma/schema.prisma ./prisma/schema.prisma

RUN npm ci --legacy-peer-deps \
  && npx prisma generate

# 2. Código fuente y build de producción
COPY src ./src
COPY public ./public
COPY scripts ./scripts
COPY next.config.ts tsconfig.json tailwind.config.ts postcss.config.* components.json ./

ENV DATABASE_URL="file:/app/data/diferacsa.db?connection_limit=1"
RUN npm run build

# 3. Directorios persistentes (montados por volumen en docker-compose)
RUN mkdir -p /app/data /app/backups /app/storage

ENV NODE_ENV=production
ENV PORT=9002
ENV HOSTNAME=0.0.0.0

EXPOSE 9002

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD curl -fsS http://127.0.0.1:9002/login > /dev/null || exit 1

CMD ["npx", "next", "start", "-p", "9002", "-H", "0.0.0.0"]
