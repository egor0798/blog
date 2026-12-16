# syntax=docker/dockerfile:1

# Multi-stage сборка: deps → builder → runner.
# Итоговый образ содержит только standalone-вывод Next.js (без devDependencies
# и исходников) и запускается от непривилегированного пользователя.

ARG NODE_VERSION=24-alpine

# ---------- 1. Зависимости ----------
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# ---------- 2. Сборка ----------
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Публичный адрес сайта для sitemap.xml / canonical (docker build --build-arg SITE_URL=...).
ARG SITE_URL
ENV SITE_URL=${SITE_URL}
# На этапе сборки страницы постов пререндерятся — нужен доступ к JSONPlaceholder.
RUN npm run build

# ---------- 3. Рантайм ----------
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/" > /dev/null || exit 1

CMD ["node", "server.js"]
