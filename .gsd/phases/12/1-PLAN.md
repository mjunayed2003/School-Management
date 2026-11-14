# Phase 12: Deployment & DevOps — Plan 1: Docker Containerization

## 1. Goal

Containerize both the NestJS 12 ESM backend and the Next.js 15 App Router frontend using multi-stage, secure, production-grade Dockerfiles. Set up a comprehensive `docker-compose.yml` orchestrating:

1. `postgres-db`: PostgreSQL 16 Alpine with optimized buffers and health checks.
2. `redis-server`: Redis 7 Alpine for BullMQ queues, caching, and rate-limiting.
3. `nestjs-api`: Production NestJS container running Prisma migrations and API service.
4. `nextjs-app`: Production Next.js standalone container serving all multi-portals.
5. `nginx-proxy`: Reverse proxy terminating SSL, managing wildcard subdomain routing, and rate-limiting.

## 2. Requirements

- Multi-stage Dockerfiles for minimal image sizes (< 150MB).
- Production environment configurations (`.env.production.example`).
- Docker Compose health checks and automatic container restarts.

## 3. Verification Criteria

- Dockerfiles and compose configuration pass syntax checks.
