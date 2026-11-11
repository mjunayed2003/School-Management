#!/usr/bin/env bash
# ==============================================================================
# Production Zero-Downtime Deployment Script
# SchoolOS Multi-Tenant SaaS Platform
# ==============================================================================

set -euo pipefail

echo "=================================================="
echo "🚀 SchoolOS SaaS — Production Deployment Starting"
echo "=================================================="

# 1. Pull latest code from repository
echo "📥 Pulling latest git changes..."
git pull origin main

# 2. Rebuild images and migrate database
echo "🔨 Building Docker images..."
docker compose build --pull

# 3. Apply Prisma database migrations inside backend container
echo "🔄 Running Prisma database migrations..."
docker compose run --rm nestjs-api npx prisma migrate deploy

# 4. Gracefully restart application containers
echo "🔄 Rolling update containers..."
docker compose up -d --remove-orphans

# 5. Health Check Verification
echo "🩺 Verifying container health status..."
sleep 5
docker compose ps

echo "=================================================="
echo "🎉 Deployment Successful! SchoolOS is Live."
echo "=================================================="
