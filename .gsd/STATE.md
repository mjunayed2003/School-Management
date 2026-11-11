# GSD State

## Current Position
- **Phase**: 2 — SaaS Core & Super Admin Panel
- **Status**: Completed ✓
- **Next Phase**: 3 — Core Academic Management

## Completed in Phase 2
- **2.1 SaaS School Management & Provisioning**:
  - `SuperAdminGuard`: Protects platform-level endpoints from regular school users.
  - `saas.service.ts` & `saas.controller.ts`:
    - `POST /api/v1/saas/schools`: Super Admin custom onboarding with plan, branch, initial credit, and admin account.
    - `GET /api/v1/saas/schools`: Paginated school directory with active subscription, student limits, user count, and SMS wallet balance.
    - `GET /api/v1/saas/schools/:id`: School 360° overview.
    - `PATCH /api/v1/saas/schools/:id`: Update details or activate/suspend school.
    - `GET /api/v1/saas/dashboard/stats`: Platform metrics (total schools, active/trial breakdown, revenue, users, upcoming expirations).
    - `GET /api/v1/saas/audit-logs`: Audit trail for administrative actions.
- **2.2 Impersonation Mode, Billing, SMS Store & Global Configurations**:
  - `POST /api/v1/saas/schools/:id/impersonate`: Login as school admin without password; issues 2-hour JWT token with audit log.
  - `PATCH /api/v1/saas/schools/:id/subscription`: Upgrade/downgrade plan, extend end date, adjust grace period.
  - `POST /api/v1/saas/schools/:id/invoices`: Generate SaaS subscription invoice.
  - `GET /api/v1/saas/invoices`: List SaaS invoices platform-wide.
  - `PATCH /api/v1/saas/invoices/:id/pay`: Mark invoice paid; auto-renews/activates subscription with audit logging.
  - `POST /api/v1/saas/schools/:id/sms-wallet/recharge`: Add SMS credits and record transaction history.
  - `GET /api/v1/saas/schools/:id/sms-wallet`: Check balance and view transactions.
  - `GET /api/v1/saas/settings` & `PATCH /api/v1/saas/settings/:key`: Global gateway configs for Master SMS (Greenweb/Twilio), SMTP Mail, and Payment Gateway.
  - `GET /api/v1/public/tenant-info`: Public discovery endpoint for subdomain portal branding.
  - `prisma/seed.ts`: Seeded Super Admin user (`superadmin@yoursaas.com` / `SuperAdmin@12345`) and default Master Gateway configurations.
  - Unit tests: 24 test cases passing across all modules.

## Next Steps
1. Execute Phase 3: Core Academic Management (Academic Sessions, Shifts, Classes, Sections, Groups, Subjects, Smart Routine Builder with Teacher Conflict Detection, Syllabus & Lesson Plans).
