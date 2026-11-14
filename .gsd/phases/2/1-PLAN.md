---
phase: 2
plan: 1
wave: 1
---

# Plan 2.1: Super Admin Guard, Schemas & SaaS School Management

## Objective

Implement SuperAdminGuard, validation schemas, and SaaS School Management APIs (onboarding schools with custom plans, school list with metrics, school details, update status/deactivate, and audit logging).

## Context

- .gsd/SPEC.md — Module 1: SaaS Core & Super Admin
- backend/prisma/schema.prisma — School, Plan, Subscription, SystemAuditLog
- backend/src/auth/ — Auth services and guards

## Tasks

<task type="auto">
  <name>Create SuperAdminGuard and Zod schemas for SaaS management</name>
  <files>
    backend/src/saas/guards/super-admin.guard.ts
    backend/src/saas/schemas/create-school.schema.ts
    backend/src/saas/schemas/update-school.schema.ts
    backend/src/saas/schemas/update-subscription.schema.ts
    backend/src/saas/schemas/create-invoice.schema.ts
    backend/src/saas/schemas/recharge-sms.schema.ts
    backend/src/saas/schemas/update-setting.schema.ts
  </files>
  <action>
    1. Create SuperAdminGuard:
       - Checks request.user
       - Requires `isSuperAdmin === true`
       - Throws ForbiddenException if not super admin
    2. Create Zod schemas:
       - createSchoolSchema: schoolName, schoolSlug, address, phone, email, adminFirstName, adminLastName, adminEmail, adminPassword, planId, trialDays
       - updateSchoolSchema: name, phone, email, address, website, isActive
       - updateSubscriptionSchema: planId, status, extendDays, billingCycle
       - createInvoiceSchema: amount, dueDate, notes
       - rechargeSmsSchema: credits, amountPaid, reference
       - updateSettingSchema: value (JSON object)
  </action>
  <verify>
    cd backend && npx tsc --noEmit
  </verify>
  <done>
    - SuperAdminGuard enforces platform admin security
    - All validation schemas typed and exported
  </done>
</task>

<task type="auto">
  <name>Implement SaaS School Management & Audit Logging Service</name>
  <files>
    backend/src/saas/saas.service.ts
    backend/src/saas/saas.controller.ts
    backend/src/saas/saas.module.ts
  </files>
  <action>
    Implement:
    1. getDashboardStats(): total schools, active subscriptions, revenue this month, total users
    2. listSchools(query): list schools with pagination, filter by status, search by name/slug
    3. getSchoolDetails(id): school with subscription, branches, users count, invoices, sms wallet
    4. createSchool(dto): atomic onboarding with custom plan, admin user, initial branch, wallet
    5. updateSchool(id, dto): update details and log to system_audit_logs
    6. getAuditLogs(query): paginated audit log list
  </action>
  <verify>
    cd backend && npx tsc --noEmit
  </verify>
  <done>
    - Super Admin can list, onboard, update and view schools
    - System audit logs track all administrative actions
  </done>
</task>

## Success Criteria

- [ ] SuperAdminGuard rejects non-super admins (403)
- [ ] Super Admin can onboard schools with specific plans
- [ ] Super Admin dashboard stats return platform overview
- [ ] TypeScript compiles cleanly
