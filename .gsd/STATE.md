# GSD State

## Current Position
- **Phase**: 1 — Foundation: Database, Multi-Tenancy & Auth
- **Status**: Completed ✓
- **Next Phase**: 2 — SaaS Core & Super Admin Panel

## Completed in Phase 1
- **1.1 Prisma Setup & Schema**: PostgreSQL configured, complete multi-tenant schema with 15 models (Global + Tenant-scoped with `schoolId`).
- **1.2 Multi-Tenancy Infrastructure**:
  - `tenant.context.ts`: CLS store integration with `nestjs-cls`.
  - `prisma-tenant.extension.ts`: Automatic `schoolId` injection on all queries (reads/creates/updates/deletes) with global model & Super Admin bypass.
  - `prisma.service.ts`: Extended Prisma client wrapper with `raw` and `extended` client support.
  - `tenant.middleware.ts`: Extracts tenant slug & JWT payload on each request into AsyncLocalStorage.
  - `jwt-auth.guard.ts`: JWT authentication guard with `@Public()` route bypass.
- **1.3 Auth & RBAC & Feature Gating**:
  - `auth.service.ts` & `auth.controller.ts`: School registration with atomic transaction (school, branch, 5 default roles, 14-day trial, admin user, session), login, token refresh, logout, `/me` profile.
  - `rbac.guard.ts`: Role-based granular permission checking via `@RequirePermission()`.
  - `subscription-feature.guard.ts`: Subscription plan feature gating via `@RequireFeature()`.
  - `seed.ts`: 4 Subscription Plans (Basic, Standard, Premium, Enterprise) with complete feature lists, 70 system permissions across 14 modules, and Demo School with admin user (`admin@demo.school` / `Demo@12345`).
  - Unit tests: 16 test cases passing across guards, auth, and app controllers.
  - Zero linter errors with `oxlint`.

## Next Steps
1. Execute or Plan Phase 2: SaaS Core & Super Admin Panel (School onboarding, Impersonation mode, Add-on store, Global SMS/SMTP configs).
