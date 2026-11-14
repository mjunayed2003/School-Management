---
phase: 1
plan: 1
wave: 1
---

# Plan 1.1: Prisma Setup & Core Multi-Tenant Schema

## Objective

Install Prisma, configure PostgreSQL connection, and create the complete multi-tenant database schema covering: subscription plans, schools, branches, users, roles, permissions, subscriptions, and all foundational tables. This is the data layer everything else builds on.

## Context

- .gsd/SPEC.md — Module 1 (SaaS Core) and Module 2 (IAM) table definitions
- .gsd/phases/1/RESEARCH.md — Prisma + NestJS 12 ESM setup findings
- backend/package.json — Current dependencies
- backend/AGENTS.md — NestJS 12 framework guidance

## Tasks

<task type="auto">
  <name>Install Prisma & dependencies, initialize schema</name>
  <files>
    backend/package.json
    backend/prisma/schema.prisma
    backend/.env
    backend/.env.example
  </files>
  <action>
    1. In the `backend` directory, install dependencies:
       - `pnpm add @prisma/client zod @nestjs/config uuid`
       - `pnpm add -D prisma @types/uuid`

    2. Run `npx prisma init --datasource-provider postgresql`

    3. Update `prisma/schema.prisma` generator block to use the modern ESM generator:
       ```prisma
       generator client {
         provider     = "prisma-client"
         output       = "../src/generated/prisma"
         moduleFormat = "esm"
       }
       ```
       Add `src/generated/prisma/` to `.gitignore`.

    4. Create `.env` and `.env.example` with:
       ```
       DATABASE_URL="postgresql://postgres:postgres@localhost:5432/school_saas?schema=public"
       JWT_SECRET="super-secret-change-in-production"
       JWT_REFRESH_SECRET="refresh-secret-change-in-production"
       JWT_EXPIRATION="15m"
       JWT_REFRESH_EXPIRATION="7d"
       PORT=3000
       ```

    4. Configure `prisma/schema.prisma` with:
       - Use `generator client` with `provider = "prisma-client"`, `output = "../src/generated/prisma"`, `moduleFormat = "esm"`
       - datasource db pointing to PostgreSQL via env DATABASE_URL
       - All enum types needed (see next task for full model list)
       - IMPORTANT: Import Prisma from `'../generated/prisma/client.js'` throughout codebase (NOT from `@prisma/client`)

    IMPORTANT: Do NOT remove or modify the existing `@nestjs/observe` configuration in `.env`.

  </action>
  <verify>
    cd backend && npx prisma validate
  </verify>
  <done>
    - prisma and @prisma/client are in package.json
    - prisma/schema.prisma exists and passes `prisma validate`
    - .env and .env.example contain DATABASE_URL and JWT configs
  </done>
</task>

<task type="auto">
  <name>Define complete multi-tenant Prisma schema</name>
  <files>
    backend/prisma/schema.prisma
  </files>
  <action>
    Define ALL models in `prisma/schema.prisma` for Phase 1 foundation. Every tenant-scoped model MUST have a `schoolId String` field with an index. Use UUID (`@default(uuid())`) for all primary keys.

    **Enums:**
    ```
    enum SubscriptionStatus { TRIALING, ACTIVE, PAST_DUE, EXPIRED, CANCELLED }
    enum InvoiceStatus { DRAFT, SENT, PAID, OVERDUE, CANCELLED }
    enum UserStatus { ACTIVE, INACTIVE, SUSPENDED }
    enum Gender { MALE, FEMALE, OTHER }
    ```

    **Global Models (NO schoolId):**

    1. `Plan` — id, name (unique), slug (unique), description, studentLimit (Int), monthlyPrice (Decimal), annualPrice (Decimal), isActive (Boolean @default(true)), sortOrder (Int), createdAt, updatedAt
       - Relation: has many PlanFeature, Subscription

    2. `PlanFeature` — id, planId, featureKey (String, e.g. "AI_GENERATOR", "BIOMETRIC_ATTENDANCE"), featureValue (String? for limits like "300"), createdAt
       - @@unique([planId, featureKey])

    3. `SystemAuditLog` — id, actorId (String?), actorType (String: "SUPER_ADMIN" | "SYSTEM"), action (String), targetType (String?), targetId (String?), metadata (Json?), ipAddress (String?), createdAt

    **Tenant-Scoped Models (ALL have schoolId):**

    4. `School` — id, name, slug (unique), subdomain (unique, optional), customDomain (String?), logo (String?), address, phone, email, website (String?), establishedYear (Int?), isActive (Boolean @default(true)), createdAt, updatedAt
       - Relation: has many Branch, Subscription, User, Role

    5. `Branch` — id, schoolId, name, code (String), address (String?), phone (String?), isDefault (Boolean @default(false)), isActive (Boolean @default(true)), createdAt, updatedAt
       - @@unique([schoolId, code])

    6. `Subscription` — id, schoolId, planId, status (SubscriptionStatus @default(TRIALING)), startDate (DateTime), endDate (DateTime), trialEndsAt (DateTime?), graceEndsAt (DateTime?), billingCycle (String: "MONTHLY" | "ANNUAL"), createdAt, updatedAt
       - Relation: belongs to School, Plan; has many SaasInvoice

    7. `SaasInvoice` — id, schoolId, subscriptionId, invoiceNumber (String @unique), amount (Decimal), tax (Decimal @default(0)), totalAmount (Decimal), status (InvoiceStatus @default(DRAFT)), dueDate (DateTime), paidAt (DateTime?), paymentMethod (String?), paymentReference (String?), createdAt, updatedAt

    8. `SmsWallet` — id, schoolId (unique), balance (Int @default(0)), createdAt, updatedAt
       - @@unique([schoolId])

    9. `SmsTransaction` — id, schoolId, smsWalletId, type (String: "CREDIT" | "DEBIT"), amount (Int), description (String?), reference (String?), balanceBefore (Int), balanceAfter (Int), createdAt

    10. `User` — id, schoolId, branchId (String?), email (String), passwordHash (String), firstName, lastName, phone (String?), gender (Gender?), avatar (String?), status (UserStatus @default(ACTIVE)), lastLoginAt (DateTime?), createdAt, updatedAt
        - @@unique([schoolId, email])
        - Relation: has many UserRole, UserSession

    11. `Role` — id, schoolId, name (String), slug (String), description (String?), isSystem (Boolean @default(false) — for default roles that can't be deleted), createdAt, updatedAt
        - @@unique([schoolId, slug])
        - Relation: has many RolePermission, UserRole

    12. `Permission` — id, module (String, e.g. "students", "finance"), action (String, e.g. "view", "create", "edit", "delete", "export"), description (String?), createdAt
        - @@unique([module, action])
        - NOTE: This is a GLOBAL table (no schoolId) — permissions are system-defined

    13. `RolePermission` — id, roleId, permissionId, createdAt
        - @@unique([roleId, permissionId])
        - NOTE: Role is school-scoped, so this is indirectly school-scoped

    14. `UserRole` — id, userId, roleId, createdAt
        - @@unique([userId, roleId])

    15. `UserSession` — id, userId, schoolId, token (String @unique), refreshToken (String @unique), deviceInfo (String?), ipAddress (String?), userAgent (String?), expiresAt (DateTime), isRevoked (Boolean @default(false)), createdAt, updatedAt

    Add proper `@@index` on schoolId for EVERY tenant-scoped model. Add `@@map` to use snake_case table names (e.g., `@@map("plans")`, `@@map("schools")`).

    IMPORTANT:
    - Do NOT use autoincrement IDs — use UUID for all
    - ALL DateTime fields default to `@default(now())` for createdAt
    - updatedAt uses `@updatedAt`
    - Define all relations with proper `@relation` and `onDelete` cascading
    - Permission model is GLOBAL (no schoolId) — it holds system-wide permission definitions

  </action>
  <verify>
    cd backend && npx prisma validate && npx prisma format
  </verify>
  <done>
    - All 15 models defined in schema.prisma
    - Schema validates without errors
    - Every tenant model has schoolId with @@index
    - All relations properly defined with cascade rules
    - snake_case table mapping applied
  </done>
</task>

## Success Criteria

- [ ] Prisma installed and configured for PostgreSQL
- [ ] Complete schema with 15 models covering SaaS core + IAM
- [ ] Schema passes `prisma validate`
- [ ] .env configured with DATABASE_URL and JWT secrets
