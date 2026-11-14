---
phase: 1
plan: 3
wave: 2
depends_on: [1, 2]
---

# Plan 1.3: Auth API, RBAC Guards, Feature Gating & Seed Data

## Objective

Implement the complete authentication flow (register school / login / refresh / logout), RBAC permission guard, subscription feature guard, and seed the database with default plans, permissions, and a test school. After this plan, the full auth + multi-tenancy + feature gating pipeline is functional end-to-end.

## Context

- .gsd/SPEC.md — Module 1 (SaaS Core), Module 2 (IAM), Subscription Plans table
- .gsd/phases/1/RESEARCH.md — Auth and validation approach
- backend/prisma/schema.prisma — Complete schema from Plan 1.1
- backend/src/database/ — PrismaService from Plan 1.2
- backend/src/common/ — TenantMiddleware, JwtAuthGuard from Plan 1.2
- backend/AGENTS.md — Use Zod for validation, StandardSchemaValidationPipe

## Tasks

<task type="auto">
  <name>Implement Auth module (login, refresh, logout, session management)</name>
  <files>
    backend/src/auth/auth.module.ts
    backend/src/auth/auth.service.ts
    backend/src/auth/auth.controller.ts
    backend/src/auth/schemas/login.schema.ts
    backend/src/auth/schemas/register-school.schema.ts
    backend/src/common/guards/jwt-auth.guard.ts
  </files>
  <action>
    1. Create `src/auth/schemas/login.schema.ts`:
       - Zod schema: `{ email: z.string().email(), password: z.string().min(6), schoolSlug: z.string().optional() }`
       - Export type from schema

    2. Create `src/auth/schemas/register-school.schema.ts`:
       - Zod schema for school + admin registration:
         ```
         {
           schoolName: z.string().min(2).max(200),
           schoolSlug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/),
           address: z.string().min(5),
           phone: z.string().min(10),
           email: z.string().email(),
           adminFirstName: z.string().min(2),
           adminLastName: z.string().min(2),
           adminEmail: z.string().email(),
           adminPassword: z.string().min(8),
           planId: z.string().uuid().optional()
         }
         ```

    3. Create `src/auth/auth.service.ts`:
       - `registerSchool(dto)`:
         a. Create School record
         b. Create default Branch (name: "Main Branch", code: "MAIN", isDefault: true)
         c. Create default Roles: "school_admin", "teacher", "student", "parent", "accountant" — mark isSystem: true
         d. Find "Basic" plan (or first plan) → create Subscription with TRIALING status, startDate: now, trialEndsAt: now + 14 days
         e. Create SmsWallet with 0 balance
         f. Hash admin password with bcryptjs
         g. Create User with adminEmail + hashed password
         h. Assign "school_admin" role via UserRole
         i. Create UserSession with JWT tokens
         j. Return tokens + school info
         - IMPORTANT: Run all of this inside `prisma.$transaction()`. For school creation, bypass tenant extension by temporarily using the raw client or by running BEFORE tenant context is set (since this is a registration endpoint with no existing tenant).

       - `login(dto)`:
         a. Find school by slug (if provided) or find user by email across schools
         b. Find user by email within that school
         c. Compare password with bcryptjs
         d. Check user status is ACTIVE
         e. Check school's subscription is not EXPIRED (allow TRIALING, ACTIVE, PAST_DUE)
         f. Generate access token (15min) with payload: `{ userId, schoolId, branchId, email, isSuperAdmin: false }`
         g. Generate refresh token (7 days) with separate secret
         h. Create UserSession record
         i. Update user.lastLoginAt
         j. Return: `{ accessToken, refreshToken, user: { id, email, firstName, lastName, roles: [...] }, school: { id, name, slug }, features: [...activeFeatureKeys] }`

       - `refreshToken(refreshToken)`:
         a. Verify refresh token with JWT_REFRESH_SECRET
         b. Find UserSession by refreshToken where isRevoked = false
         c. Check session not expired
         d. Generate new access token
         e. Optionally rotate refresh token
         f. Return new tokens

       - `logout(userId, sessionToken)`:
         a. Mark UserSession as isRevoked = true

       - `getActiveFeatures(schoolId)`:
         a. Find active subscription for school
         b. Join to Plan → PlanFeature
         c. Return array of feature keys

       Install: `pnpm add bcryptjs jsonwebtoken && pnpm add -D @types/bcryptjs @types/jsonwebtoken`

    4. Create `src/auth/auth.controller.ts`:
       - `POST /api/v1/auth/register-school` — @Public(), validates with register schema
       - `POST /api/v1/auth/login` — @Public(), validates with login schema
       - `POST /api/v1/auth/refresh` — @Public(), body: { refreshToken }
       - `POST /api/v1/auth/logout` — requires auth, revokes current session
       - `GET /api/v1/auth/me` — requires auth, returns current user + school + roles + features
       - Use `@Body({ schema: loginSchema })` pattern with StandardSchemaValidationPipe (already registered globally in main.ts from Plan 1.2)
       - Import Prisma types from `'../generated/prisma/client.js'`

    5. Create `src/auth/auth.module.ts`:
       - Provides AuthService, exports it
       - Controllers: AuthController

    6. Update `src/common/guards/jwt-auth.guard.ts`:
       - Complete the implementation: verify JWT with ConfigService to get JWT_SECRET
       - Attach full user payload to request
       - Handle @Public() routes properly

    IMPORTANT:
    - All files use `.js` extension for imports
    - Use Zod, NOT class-validator
    - Passwords: bcryptjs with salt rounds 12
    - Token format: `{ userId, schoolId, branchId, email, isSuperAdmin }`

  </action>
  <verify>
    cd backend && npx tsc --noEmit --pretty 2>&1 | head -50
  </verify>
  <done>
    - POST /api/v1/auth/register-school creates school + admin + trial subscription
    - POST /api/v1/auth/login returns JWT tokens + user/school info + feature list
    - POST /api/v1/auth/refresh rotates tokens
    - POST /api/v1/auth/logout revokes session
    - GET /api/v1/auth/me returns current context
    - All auth endpoints have Zod validation
    - Project compiles without errors
  </done>
</task>

<task type="auto">
  <name>Implement RBAC guard, Feature guard, and seed data</name>
  <files>
    backend/src/common/guards/rbac.guard.ts
    backend/src/common/guards/subscription-feature.guard.ts
    backend/src/common/decorators/require-permission.decorator.ts
    backend/src/common/decorators/require-feature.decorator.ts
    backend/src/common/decorators/current-user.decorator.ts
    backend/prisma/seed.ts
    backend/package.json
  </files>
  <action>
    1. Create `src/common/decorators/require-permission.decorator.ts`:
       - `@RequirePermission('module', 'action')` — e.g. `@RequirePermission('students', 'create')`
       - Uses `SetMetadata('requiredPermission', { module, action })`

    2. Create `src/common/decorators/require-feature.decorator.ts`:
       - `@RequireFeature('FEATURE_KEY')` — e.g. `@RequireFeature('AI_GENERATOR')`
       - Uses `SetMetadata('requiredFeature', featureKey)`

    3. Create `src/common/decorators/current-user.decorator.ts`:
       - `@CurrentUser()` parameter decorator that extracts `request.user`
       - Also `@CurrentSchoolId()` that extracts `request.user.schoolId`

    4. Create `src/common/guards/rbac.guard.ts`:
       - CanActivate guard
       - Reads `requiredPermission` metadata from handler
       - If no permission required, allow
       - Gets userId from request.user
       - Queries: UserRole → Role → RolePermission → Permission where module and action match
       - If user has the permission, allow; else throw ForbiddenException
       - Super admin (isSuperAdmin: true) bypasses all checks

    5. Create `src/common/guards/subscription-feature.guard.ts`:
       - CanActivate guard
       - Reads `requiredFeature` metadata from handler
       - If no feature required, allow
       - Gets schoolId from request.user
       - Finds active Subscription → Plan → PlanFeature where featureKey matches
       - If feature exists in plan, allow; else throw ForbiddenException with message: "This feature requires a plan upgrade. Current plan does not include: {featureKey}"
       - Cache the feature check result per request to avoid repeated DB hits (store on request object)

    6. Create `prisma/seed.ts` (ESM compatible):
       - Seed 4 Plans (Basic, Standard, Premium, Enterprise) with:
         - Basic: studentLimit 300, monthlyPrice 999, annualPrice 9990
         - Standard: studentLimit 1000, monthlyPrice 2499, annualPrice 24990
         - Premium: studentLimit 3000, monthlyPrice 4999, annualPrice 49990
         - Enterprise: studentLimit 999999, monthlyPrice 9999, annualPrice 99990

       - Seed PlanFeatures for each plan:
         - Basic: CORE_ACADEMIC, MANUAL_ATTENDANCE, BASIC_EXAM, MANUAL_FEE, STAFF_DIRECTORY, NOTICE_BOARD, SUBDOMAIN_PORTAL
         - Standard: all Basic + BULK_IMPORT, TC_ID_CARD, QR_ATTENDANCE, CUSTOM_RUBRICS, TABULATION, ONLINE_PAYMENT, AUTO_FINE, LEAVE_MANAGEMENT, BASIC_SALARY, LIBRARY, INVENTORY, DYNAMIC_WEBSITE
         - Premium: all Standard + ALUMNI, CUSTOM_FIELDS, BIOMETRIC_ATTENDANCE, SEAT_PLAN, ONLINE_MCQ_EXAM, FULL_ACCOUNTING, BALANCE_SHEET, AUTOMATED_PAYROLL, PROVIDENT_FUND, TRANSPORT_GPS, HOSTEL, CUSTOM_DOMAIN, MOBILE_APP, AI_GENERATOR, AI_LESSON_GENERATOR
         - Enterprise: all Premium + MULTI_BRANCH, FACE_RECOGNITION, CUSTOM_BOARD_MARKSHEET, CUSTOM_ERP_INTEGRATION, TAX_CALCULATION, PERFORMANCE_REVIEW, CASHLESS_CANTEEN, WHITE_LABEL_APP, AI_RISK_PREDICTOR, AI_PARENT_BOT

       - Seed Permissions (system-wide, no schoolId):
         - Modules: students, admissions, attendance, exams, finance, hr, academic, library, transport, hostel, canteen, reports, settings, users
         - Actions per module: view, create, edit, delete, export
         - Total: ~70 permissions

       - Seed a test School ("Demo School", slug: "demo") with:
         - Default branch, 5 default roles (school_admin, teacher, student, parent, accountant)
         - Assign ALL permissions to school_admin role
         - Assign view-only permissions to teacher role (+ create/edit for attendance, exams)
         - Admin user: admin@demo.school / password: "Demo@12345"
         - Subscription: Basic plan, TRIALING, trial ends in 14 days
         - SmsWallet with 100 credits

    7. Update `package.json` to add seed script:
       ```json
       "prisma": {
         "seed": "npx tsx prisma/seed.ts"
       }
       ```
       Also `pnpm add -D tsx` for running TypeScript seed files.

    IMPORTANT:
    - seed.ts must be idempotent (use upsert or deleteMany + create)
    - All UUIDs in seed should be deterministic (use specific UUID strings) for reproducibility
    - seed.ts must work with ESM (use `import` not `require`)

  </action>
  <verify>
    cd backend && npx tsc --noEmit --pretty 2>&1 | head -30
  </verify>
  <done>
    - RBAC guard checks user's role permissions before allowing access
    - Feature guard checks school's subscription plan features
    - @RequirePermission and @RequireFeature decorators work on controller methods
    - @CurrentUser() and @CurrentSchoolId() extract request user
    - Seed creates 4 plans with features, 70 permissions, and a demo school
    - All guards properly handle super admin bypass
    - Project compiles without errors
  </done>
</task>

<task type="checkpoint:human-verify">
  <name>Verify end-to-end auth + multi-tenancy + feature gating</name>
  <files>
    backend/prisma/schema.prisma
    backend/src/auth/auth.controller.ts
    backend/src/common/guards/rbac.guard.ts
    backend/src/common/guards/subscription-feature.guard.ts
  </files>
  <action>
    After implementation, verify the full pipeline works:
    1. Start PostgreSQL (Docker or local)
    2. Run `npx prisma db push` to sync schema
    3. Run `npx prisma db seed` to populate seed data
    4. Start the server: `pnpm start:dev`
    5. Test endpoints:
       - POST /api/v1/auth/login with demo school admin credentials
       - GET /api/v1/auth/me with the returned token
       - Verify token contains schoolId and feature list
  </action>
  <verify>
    echo "Manual verification checkpoint — user confirms auth flow works"
  </verify>
  <done>
    - Login returns valid JWT with schoolId in payload
    - /me endpoint returns user, school, roles, and active features
    - Multi-tenancy: queries are auto-filtered by schoolId
    - Unauthorized requests are rejected with 401
    - Missing features return 403 with upgrade message
  </done>
</task>

## Success Criteria

- [ ] School registration creates full tenant (school + branch + roles + trial subscription)
- [ ] Login returns JWT with schoolId, user info, role list, and active features
- [ ] RBAC guard blocks users without required permissions (403)
- [ ] Feature guard blocks schools without required plan features (403)
- [ ] Database seeded with 4 plans, 70 permissions, and a demo school
- [ ] End-to-end flow testable with real database
