# Phase 1 Research: Foundation — Database, Multi-Tenancy & Auth

## 1. Prisma with NestJS 12 (ESM)

**Decision:** Use Prisma ORM. AGENTS.md lists `@nestjs/typeorm`, `@nestjs/drizzle`, etc. as first-party, but there is NO `@nestjs/prisma`. Prisma is still fully viable with manual integration (custom PrismaService + PrismaModule).

**Critical ESM Configuration:**

```prisma
generator client {
  provider     = "prisma-client"           // NOT "prisma-client-js" (legacy)
  output       = "../src/generated/prisma"  // Explicit output into source tree
  moduleFormat = "esm"                      // Native ESM output
}
```

- Import from `'./generated/prisma/client.js'` (with .js extension)
- Add `src/generated/prisma` to `.gitignore` — regenerate on build
- `.env` is NOT auto-loaded by Prisma in ESM — use `@nestjs/config`

## 2. Multi-Tenant Prisma Extension Pattern

**Pattern:** `prisma.$extends()` with `query.$allModels.$allOperations`

**Global Models (no schoolId):** `Plan`, `PlanFeature`, `Permission`, `School`, `SystemAuditLog`

**Critical Gotchas:**

1. **Nested writes** — Extension only injects at root level. Nested `create`/`connectOrCreate` inside relations won't get `schoolId` auto-injected. Enforce application-level discipline or use separate operations.
2. **`findUnique` trap** — If `id` is globally unique (standard `@id`), cross-tenant lookup can succeed. Use `findFirst` with `schoolId` in where, or composite `@@unique([id, schoolId])`.
3. **Transactions** — `$transaction` works with extended clients. Interactive transactions (`prisma.$transaction(async (tx) => {...})`) — the `tx` inside does NOT carry extensions. Use the extended client.
4. **`upsert`** — Needs both `where.schoolId` and `create.schoolId` injection.
5. **`createMany`** — Must handle array data: map each item to add `schoolId`.

## 3. AsyncLocalStorage for Tenant Context

**Decision:** Use `nestjs-cls` package (recommended over raw AsyncLocalStorage).

- Battle-tested, works with ESM
- Handles edge cases (enhancers, interceptors, guards all see same store)
- Works across HTTP, WebSockets, microservices, cron jobs
- Avoids `Scope.REQUEST` performance penalty (stays singleton-scoped)
- Install: `pnpm add nestjs-cls`

```typescript
ClsModule.forRoot({
  global: true,
  middleware: { mount: true },
});
```

## 4. NestJS 12 Auth & Authorization

**First-party packages (per AGENTS.md):**

- `@nestjs/authentication` — JWT strategy (replaces @nestjs/passport)
- `@nestjs/authorization` — Policy/role-based guards (replaces manual guards)
- Docs: `https://docs.nestjs.com/security/authentication.md`

**Recommendation:** Check the actual NestJS 12 docs before implementation. These are new packages and web search results mostly show older passport-based patterns. If the API is unclear, fall back to manual JWT guard implementation with `jsonwebtoken` package.

## 5. Validation: Zod + StandardSchemaValidationPipe

**Built into `@nestjs/common` (NestJS 12):**

```typescript
// main.ts
app.useGlobalPipes(new StandardSchemaValidationPipe());

// controller
@Post()
create(@Body({ schema: createStudentSchema }) dto: CreateStudentDto) { ... }
```

- No class-validator or class-transformer needed
- Zod schema = single source of truth for types + runtime validation
- Install: `pnpm add zod`

## 6. Existing Codebase

- Fresh NestJS 12 ESM scaffold (AppModule, AppController, AppService)
- `@nestjs/observe` integrated for telemetry
- `"type": "module"`, TypeScript 6, Vitest 4, pnpm
- `tsconfig.json`: `module: "nodenext"`, `target: "ES2023"`, `emitDecoratorMetadata: true`
- No Prisma, no auth, no database yet

## Dependencies to Install

| Package                                | Purpose                                                 |
| -------------------------------------- | ------------------------------------------------------- |
| `prisma` (dev) + `@prisma/client`      | ORM                                                     |
| `zod`                                  | Validation schemas                                      |
| `@nestjs/config`                       | Environment config                                      |
| `nestjs-cls`                           | AsyncLocalStorage wrapper for tenant context            |
| `bcryptjs` + `@types/bcryptjs`         | Password hashing                                        |
| `jsonwebtoken` + `@types/jsonwebtoken` | JWT sign/verify (if @nestjs/authentication API unclear) |
| `tsx` (dev)                            | Run TypeScript seed scripts                             |

**Note:** Also evaluate `@nestjs/authentication` and `@nestjs/authorization` — use if docs are clear, else manual implementation.
