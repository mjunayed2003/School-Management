Create AGENTS.md at the repository root with these permanent rules.

PROJECT: Smart Campus Management Platform, a multi-tenant SaaS for Bangladeshi KG, school, madrasa, college and polytechnic. It stores sensitive data of minors, so security is the top priority.

STACK: TypeScript strict, NestJS in /backend, Prisma ORM with PostgreSQL provider, Redis (hosted, TLS) for queues and rate limiting, Next.js in /frontend. NO Docker for local development; the developer runs everything directly with pnpm and uses hosted database URLs from .env. Bangla (Unicode) is first-class everywhere; Arabic for madrasa.

ARCHITECTURE: Modular monolith in /backend/src: core/ (config, database, tenancy, logging, security, errors, queue, storage, events) and modules/ (one folder per domain: controllers, services, repositories, dto, events, tests). core never imports modules. Modules talk through *.public-api.ts services or domain events, never another module's repositories or tables. Institution type behavior comes from configuration/templates, not hardcoded if-else. Money as integer minor units. Dates in UTC, shown in Asia/Dhaka. All lists paginated with a hard max page size. Features enabled per tenant plan via server-side flags.

SECURITY RULES:

1. Every tenant-owned table has tenant_id NOT NULL, RLS enabled and FORCED, policy USING and WITH CHECK on tenant_id = current_setting('app.tenant_id', true)::uuid (missing setting means no rows). Composite FKs (tenant_id, id) so cross-tenant references are impossible.
2. tenant_id comes only from the authenticated token, never from client input.
3. The PrismaClient must NEVER be used outside the TenantDb wrapper in core/database. Every query runs in a transaction whose first statement sets app.tenant_id with set_config(..., true) (transaction-local). $queryRawUnsafe and $executeRawUnsafe are forbidden (ESLint rule).
4. Two DB URLs: DIRECT_URL (owner role, used ONLY by prisma migrate) and DATABASE_URL (app_runtime role: not superuser, not owner, no BYPASSRLS, DML only on granted tables) used by the app. RLS policies, FORCE RLS, GRANTs and triggers live in hand-reviewed SQL inside Prisma migration files (use prisma migrate dev --create-only, then edit the SQL).
5. Deny-by-default authorization, object-level checks (IDOR), Argon2id, short-lived JWT + rotating refresh tokens, rate limiting, mandatory 2FA for admin/accountant/super admin.
6. Validate all input with allowlist schemas (reject unknown fields). No hardcoded secrets; validated env config; never log secrets or personal data. Encrypt sensitive fields (NID, birth registration, phone, health) at application level.
7. Append-only audit log written in the same transaction as the change.
8. Files: validate by content, size limits, random names, tenant-scoped, signed short-lived URLs.
9. Payments/webhooks: signature verification, idempotency, server-side amounts only.
10. Generic errors to clients; details only in server logs. Report every new dependency and why.

WORKING RULES: Write a short plan and list files before coding. Keep changes small. Write tests for every feature including negative ones (cross-tenant, escalation, IDOR, invalid input). Never weaken a security check to pass a test. Dummy data only, never real credentials or student data. Document modules in docs/modules/. End every task with: summary, files changed, security assumptions, open risks. State assumptions explicitly instead of guessing silently.
