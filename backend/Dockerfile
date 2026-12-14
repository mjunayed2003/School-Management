# ==============================================================================
# Multi-Stage Production Dockerfile for Smart Campus Backend (@smart-campus/backend)
# Built on GitHub Actions (7 GB RAM) -> Pushed to GHCR -> Zero-Build Run on Server
# ==============================================================================

# 1. Base stage with Node 22 Slim (full glibc compatibility for Prisma, Sharp & Argon2id)
FROM node:26-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate

# 2. Dependencies stage
FROM base AS dependencies
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY backend/package.json ./backend/
RUN pnpm install --frozen-lockfile --filter @smart-campus/backend...

# 3. Build stage (runs on GitHub Actions with plenty of RAM)
FROM base AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=dependencies /app/backend/node_modules ./backend/node_modules
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY backend ./backend
RUN pnpm --filter @smart-campus/backend build
RUN pnpm --filter @smart-campus/backend --prod deploy --legacy /app/pruned
# Copy generated Prisma Client (.prisma) from pnpm store into pruned production node_modules
RUN PRISMA_GEN="$(find /app/node_modules -type d -name '.prisma' | head -n 1)" && \
    test -n "$PRISMA_GEN" && \
    cp -r "$PRISMA_GEN" /app/pruned/node_modules/.prisma && \
    test -d /app/pruned/node_modules/.prisma/client

# 4. Minimal Production Runner stage (runs smoothly on 512 MB RAM!)
FROM node:26-slim AS runner
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=4000
ENV NODE_OPTIONS="--max-old-space-size=384"

# Copy only production dependencies, compiled dist, Prisma schema/migrations, and Bangla fonts
COPY --chown=node:node --from=builder /app/pruned/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/backend/dist ./dist
COPY --chown=node:node --from=builder /app/backend/package.json ./package.json
COPY --chown=node:node --from=builder /app/backend/prisma ./prisma
COPY --chown=node:node --from=builder /app/backend/prisma.config.ts ./prisma.config.ts
COPY --chown=node:node --from=builder /app/backend/assets ./assets
COPY --chown=node:node --from=builder /app/backend/src/modules/academic-structure/templates ./src/modules/academic-structure/templates

# Create writable temp/storage directories for non-root node user
RUN mkdir -p /app/uploads /app/storage && chown -R node:node /app/uploads /app/storage

# Security: Run strictly as non-root built-in node user
USER node

EXPOSE 4000

CMD ["node", "dist/src/main.js"]
