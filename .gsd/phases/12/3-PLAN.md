# Phase 12: Deployment & DevOps — Plan 3: CI/CD Pipeline & Production Runbook

## 1. Goal

Implement continuous integration and continuous deployment (CI/CD) with GitHub Actions workflow, production deployment runbook with single-command VPS setup, and zero-downtime rolling update instructions.

## 2. Deliverables

1. `.github/workflows/ci.yml`: Automated testing, linting (`oxlint`), building backend (`nest build`), and building frontend (`next build`) on every push and pull request.
2. `scripts/deploy.sh`: VPS 1-click deployment script pulling latest code, running Prisma migrations, building images, and performing health checks.
3. `DEPLOYMENT.md`: Comprehensive production deployment documentation for VPS (Ubuntu 22.04 / 24.04), Docker, Cloudflare DNS, and environment variables.

## 3. Verification Criteria

- GitHub Actions workflow syntax is valid YAML.
- Deployment scripts are executable and documented.
