---
phase: 1
plan: 2
wave: 1
depends_on: [1]
---

# Plan 1.2: Multi-Tenancy Infrastructure — PrismaService, Tenant Context & Middleware

## Objective

Create the PrismaService with tenant-aware Prisma Client Extension, AsyncLocalStorage-based tenant context, and NestJS middleware that extracts schoolId from JWT tokens on every request. This is the security backbone ensuring no cross-tenant data leakage.

## Context

- .gsd/SPEC.md — Architecture Patterns section (AsyncLocalStorage + Prisma Extension)
- .gsd/phases/1/RESEARCH.md — Multi-tenancy patterns
- backend/AGENTS.md — NestJS 12 ESM patterns
- backend/prisma/schema.prisma — Schema from Plan 1.1
- backend/src/app.module.ts — Current module structure

## Tasks

<task type="auto">
  <name>Create PrismaService with multi-tenant extension</name>
  <files>
    backend/src/database/prisma.service.ts
    backend/src/database/prisma-tenant.extension.ts
    backend/src/database/database.module.ts
    backend/src/common/context/tenant.context.ts
  </files>
  <action>
    1. Create `src/common/context/tenant.context.ts`:
       - Export `TenantContext` interface: `{ schoolId: string | null, branchId?: string | null, userId?: string, role?: string, isSuperAdmin?: boolean }`
       - This file provides type definitions used by `nestjs-cls`
       - Install: `pnpm add nestjs-cls`
       - The actual storage is managed by `ClsModule` from `nestjs-cls`, NOT raw AsyncLocalStorage
       - Export helper `getCurrentTenant(cls: ClsService)` that reads `schoolId`, `userId`, etc. from the CLS store

    2. Create `src/database/prisma-tenant.extension.ts`:
       - Import `Prisma` from `'../generated/prisma/client.js'` (NOT from `@prisma/client`)
       - Import `ClsServiceManager` from `nestjs-cls` to access the CLS store from non-injectable contexts
       - Define `GLOBAL_MODELS` array: `['Plan', 'PlanFeature', 'Permission', 'School', 'SystemAuditLog']`
       - Export `tenantExtension = Prisma.defineExtension(...)` with:
         - `name: 'multi-tenant-filter'`
         - `query.$allModels.$allOperations` handler:
           a. Get `store` from `tenantStorage.getStore()`
           b. Get `schoolId` from store
           c. If no schoolId OR model is in GLOBAL_MODELS OR store.isSuperAdmin → pass through `query(args)`
           d. For read/update/delete operations (`findFirst`, `findMany`, `findUnique`, `findUniqueOrThrow`, `count`, `aggregate`, `groupBy`, `updateMany`, `deleteMany`, `update`, `delete`): merge `{ schoolId }` into `args.where`
           e. For create operations (`create`, `createMany`): inject `schoolId` into `args.data` (handle both single and array for createMany)
           f. For `upsert`: inject schoolId into both `args.where` and `args.create`
           g. Return `query(args)`

    3. Create `src/database/prisma.service.ts`:
       - Import `PrismaClient` from `'../generated/prisma/client.js'`
       - Import `tenantExtension`
       - Export `PrismaService` as NestJS Injectable
       - In constructor or `onModuleInit`: create `new PrismaClient().$extends(tenantExtension)`
       - Expose the extended client instance
       - Implement `OnModuleInit` (`$connect`) and `OnModuleDestroy` (`$disconnect`)
       - IMPORTANT: The service should expose the extended client, NOT the raw PrismaClient

    4. Create `src/database/database.module.ts`:
       - Global module (`@Global()`) that provides and exports `PrismaService`

    IMPORTANT: All imports must use `.js` extension (ESM). Use `import { X } from './file.js'` pattern.

  </action>
  <verify>
    cd backend && npx tsc --noEmit --pretty 2>&1 | head -30
  </verify>
  <done>
    - TenantContext with AsyncLocalStorage created
    - Prisma tenant extension auto-filters by schoolId on all operations
    - Global models bypass tenant filtering
    - PrismaService exposes extended client
    - DatabaseModule is global and exports PrismaService
  </done>
</task>

<task type="auto">
  <name>Create TenantMiddleware and wire into AppModule</name>
  <files>
    backend/src/common/middleware/tenant.middleware.ts
    backend/src/common/guards/jwt-auth.guard.ts
    backend/src/common/decorators/public.decorator.ts
    backend/src/app.module.ts
  </files>
  <action>
    1. Create `src/common/decorators/public.decorator.ts`:
       - Export `@Public()` decorator using `SetMetadata('isPublic', true)`
       - Export `IS_PUBLIC_KEY = 'isPublic'` constant

    2. Create `src/common/middleware/tenant.middleware.ts`:
       - NestJS middleware that runs on every request
       - Inject `ClsService` from `nestjs-cls`
       - Extracts JWT from `Authorization: Bearer <token>` header
       - If token present: decode it (using `jsonwebtoken` decode — NOT verify, guards do that) to get `{ userId, schoolId, branchId, role, isSuperAdmin }`
       - Sets values on CLS store: `cls.set('schoolId', decoded.schoolId)`, `cls.set('userId', decoded.userId)`, etc.
       - ClsModule already wraps requests in AsyncLocalStorage context, so no need for manual `run()` call
       - If no token (public routes): CLS store remains empty (schoolId = null)
       - Also checks subdomain: if request comes from `abc.yoursaas.com`, extract `abc` as school slug and store in `cls.set('tenantSlug', slug)`
       - NOTE: This middleware does NOT reject requests — it only sets context. Auth guards handle rejection.
       - Install: `pnpm add jsonwebtoken && pnpm add -D @types/jsonwebtoken`

    3. Create `src/common/guards/jwt-auth.guard.ts`:
       - Placeholder guard that validates JWT token
       - For now, implement basic JWT verification using `jsonwebtoken.verify()` with `JWT_SECRET` from env
       - Extracts user payload and attaches to `request.user`
       - Checks `@Public()` decorator — if set, skip validation
       - If token invalid/expired: throw `UnauthorizedException`

    4. Update `src/app.module.ts`:
       - Import `DatabaseModule`
       - Import `ConfigModule.forRoot({ isGlobal: true })` from `@nestjs/config`
       - Import `ClsModule.forRoot({ global: true, middleware: { mount: true } })` from `nestjs-cls`
       - Apply `TenantMiddleware` to all routes using `configure(consumer)` in AppModule implementing `NestModule`
       - Keep existing `ObserveModule` configuration
       - Register `StandardSchemaValidationPipe` globally: `app.useGlobalPipes(new StandardSchemaValidationPipe())` in `main.ts`

    IMPORTANT: All imports use `.js` extension. Do NOT use class-validator — use Zod for any validation.

  </action>
  <verify>
    cd backend && npx tsc --noEmit --pretty 2>&1 | head -30
  </verify>
  <done>
    - TenantMiddleware reads JWT and sets tenant context via nestjs-cls ClsService
    - JwtAuthGuard validates tokens and rejects unauthorized requests
    - @Public() decorator allows bypassing auth
    - AppModule imports DatabaseModule, ConfigModule, and ClsModule
    - StandardSchemaValidationPipe registered globally in main.ts
    - All existing functionality (ObserveModule) preserved
  </done>
</task>

## Success Criteria

- [ ] Every Prisma query auto-filtered by schoolId from nestjs-cls store
- [ ] Middleware sets tenant context on every request from JWT payload via ClsService
- [ ] Global models (Plan, PlanFeature, Permission, School, SystemAuditLog) bypass tenant filter
- [ ] Super admin bypasses tenant filter
- [ ] Project compiles without TypeScript errors
