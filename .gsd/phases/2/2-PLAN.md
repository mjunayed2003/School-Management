---
phase: 2
plan: 2
wave: 2
depends_on: [1]
---

# Plan 2.2: Impersonation Mode, Billing & Add-ons, Global Configs & Tenant Discovery

## Objective

Implement Impersonation Mode (super admin login as school admin without password), Subscription billing & Invoicing (generate invoice, mark paid, grace period), SMS Wallet Recharge & Add-on Store, Global System Settings (SMS/Email/Payment gateways), Public Tenant Discovery API, and Seed Super Admin.

## Context

- .gsd/SPEC.md — Module 1: Impersonation, Billing, Add-on Store, Global Configurations
- backend/prisma/schema.prisma — SystemSetting, SmsWallet, SmsTransaction, SaasInvoice
- backend/src/saas/ — SaaS services and controller

## Tasks

<task type="auto">
  <name>Implement Impersonation Mode, Billing, SMS Store and Global Settings</name>
  <files>
    backend/src/saas/saas.service.ts
    backend/src/saas/saas.controller.ts
    backend/src/saas/public-tenant.controller.ts
    backend/src/saas/saas.module.ts
  </files>
  <action>
    1. Impersonation Mode:
       - `POST /api/v1/saas/schools/:id/impersonate`
       - Finds target school and its school_admin user
       - Issues JWT with `schoolId: targetSchool.id`, `isImpersonated: true`, `impersonatorId: superAdmin.id`
       - Logs impersonation in `system_audit_logs`
    2. Subscription & Billing:
       - `PATCH /api/v1/saas/schools/:id/subscription` (change plan, extend dates, status)
       - `POST /api/v1/saas/schools/:id/invoices` (create SaaS invoice)
       - `GET /api/v1/saas/invoices` (list SaaS invoices across platform)
       - `PATCH /api/v1/saas/invoices/:id/pay` (mark paid, record payment method & reference)
    3. Add-on Store:
       - `POST /api/v1/saas/schools/:id/sms-wallet/recharge` (credit balance, record transaction)
       - `GET /api/v1/saas/schools/:id/sms-wallet` (balance + transaction history)
    4. Global Settings:
       - `GET /api/v1/saas/settings`
       - `PATCH /api/v1/saas/settings/:key` (update SMS/SMTP/Payment config)
    5. Public Tenant Discovery API:
       - `GET /api/v1/public/tenant-info?domain=...` or `?slug=...`
       - Returns public school info (name, slug, logo, address, phone, website) for subdomain portal routing
  </action>
  <verify>
    cd backend && npx tsc --noEmit
  </verify>
  <done>
    - Impersonation token generated with audit log
    - Invoices generated and marked paid
    - SMS credits recharged and tracked in wallet
    - Global gateway configurations manageable
    - Public tenant discovery loads branding
  </done>
</task>

<task type="auto">
  <name>Update seed with Super Admin user and default system settings, write unit tests</name>
  <files>
    backend/prisma/seed.ts
    backend/src/saas/saas.service.spec.ts
  </files>
  <action>
    1. Update seed.ts:
       - Add Super Admin user: `superadmin@yoursaas.com` / `SuperAdmin@12345` with `isSuperAdmin: true`, `schoolId: null`
       - Add default SystemSettings:
         - `sms_gateway`: `{ provider: 'greenweb', apiKey: 'test_key', senderId: 'SCHOOL' }`
         - `email_gateway`: `{ provider: 'smtp', host: 'smtp.mailtrap.io', port: 587, user: '', pass: '', from: 'noreply@yoursaas.com' }`
         - `payment_gateway`: `{ provider: 'bkash', appKey: '', appSecret: '', isSandbox: true }`
    2. Write unit tests in `src/saas/saas.service.spec.ts`:
       - Test dashboard metrics
       - Test school creation
       - Test impersonation token generation
       - Test SMS wallet recharge
       - Test invoice payment
  </action>
  <verify>
    cd backend && pnpm test && pnpm lint && pnpm build
  </verify>
  <done>
    - Super Admin user and default settings seeded
    - All SaaS service unit tests pass
    - Oxlint and Nest build succeed with 0 warnings
  </done>
</task>

## Success Criteria

- [ ] Super Admin can impersonate any school without knowing password
- [ ] SaaS invoices can be created and marked paid
- [ ] SMS credits recharge and transaction history recorded
- [ ] Public tenant discovery endpoint returns school branding
- [ ] All unit tests pass and code builds cleanly
