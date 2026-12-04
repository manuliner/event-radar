# syntax=docker/dockerfile:1
# Next.js standalone image for NixOS hosts (ADR-0006 runtime pin on mockingbird).

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG APP_VERSION=0.0.0
ARG BUILD_TIME=
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV APP_VERSION=${APP_VERSION}

RUN mkdir -p public \
  && if [ -z "${BUILD_TIME}" ]; then BUILD_TIME_VALUE=$(date -u +"%Y-%m-%dT%H:%M:%SZ"); \
     else BUILD_TIME_VALUE="${BUILD_TIME}"; fi \
  && EFFECTIVE="${APP_VERSION}" \
  && if [ -z "${EFFECTIVE}" ] || [ "${EFFECTIVE}" = "0.0.0" ]; then \
       EFFECTIVE=$(node -p "require('./package.json').version"); fi \
  && printf '{"version":"%s","buildTime":"%s"}\n' "${EFFECTIVE}" "${BUILD_TIME_VALUE}" > public/version.json \
  && npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV EVENT_RADAR_DATA_DIR=/data

ARG APP_VERSION=0.0.0
ARG BUILD_TIME=
ENV APP_VERSION=${APP_VERSION}
ENV BUILD_TIME=${BUILD_TIME}

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs \
  && mkdir -p /data \
  && chown nextjs:nodejs /data

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/migrations ./migrations
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# NFT can miss PGlite WASM + FS blobs; copy the package next to standalone.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@electric-sql/pglite ./node_modules/@electric-sql/pglite

USER nextjs
EXPOSE 3000
VOLUME ["/data"]
LABEL service="event-radar"
CMD ["node", "server.js"]
