# Phase 5A Adversarial Security Review: Multi-Branch & Reporting Modules

**Reviewer**: Adversarial Security Red Team & Auditor  
**Date**: 2026-11-21  
**Target Scope**:
- Multi-Branch Architecture (`backend/src/modules/branches`, `docs/architecture/adr/multi-branch.md`)
- Safe Report Builder & Government Reporting (`backend/src/modules/reporting`, `backend/src/modules/gov-reports`)
- Database Migrations & Session Policies:
  - `backend/prisma/migrations/20261121030000_multi_branch_support/migration.sql`
  - `backend/prisma/migrations/20261121040000_reporting_and_gov_reports/migration.sql`
  - `backend/src/core/database/tenant-db.service.ts`
- Frontend Scopes & Screens (`frontend/src/app/(dashboard)/branches`, `frontend/src/app/(dashboard)/reports`, `frontend/src/app/(dashboard)/gov-reports`)

---

## Executive Summary

An exhaustive adversarial audit was conducted against the Multi-Branch Campus support and the Reporting & Government Compliance subsystems. The assessment analyzed 11 critical attack vectors including PostgreSQL Row-Level Security (RLS) bypasses, `branch_id` tampering, transaction-local session state leakage, report builder query manipulation, side-channel inference on sensitive columns, signed download URL replay attacks, and cross-tenant leakage.

A total of **8 vulnerabilities** (2 Critical, 4 High, 2 Medium) were uncovered during active exploitation attempts. All Critical and High vulnerabilities have been remediated, accompanied by automated regression security tests.

| ID | Vulnerability | Severity | Status | Remediated In |
|---|---|---|---|---|
| SEC-5A-01 | Cross-Tenant Query & Export via Client-Supplied `x-tenant-id` Header | **CRITICAL** | Fixed & Verified | `reporting.controller.ts`, `gov-reports.controller.ts` |
| SEC-5A-02 | Role Scope Escalation & Branch Isolation Bypass via Dashboard Role Parameter | **CRITICAL** | Fixed & Verified | `dashboard-aggregate.service.ts`, `reporting.controller.ts` |
| SEC-5A-03 | Sensitive-Field Side-Channel Inference via Filter & Sort Oracle Injection | **HIGH** | Fixed & Verified | `report-builder.service.ts` |
| SEC-5A-04 | Unchecked Permissions for Direct Email Recipients in Scheduled Reports | **HIGH** | Fixed & Verified | `scheduled-report.service.ts` |
| SEC-5A-05 | `branch_id` Tampering & Uncontrolled Org-Wide Report Def Insertion | **HIGH** | Fixed & Verified | `saved-report.service.ts`, `scheduled-report.service.ts`, `migration.sql` |
| SEC-5A-06 | Missing Branch RLS Policy on `teachers` Table in Multi-Branch Migration | **HIGH** | Fixed & Verified | `20261121030000_multi_branch_support/migration.sql` |
| SEC-5A-07 | Cache Namespace Collision Between Branch Named "org" and Org-Wide Dashboards | **MEDIUM** | Fixed & Verified | `dashboard-aggregate.service.ts` |
| SEC-5A-08 | ReDoS / Memory Exhaustion via Unbounded Filter String Length | **MEDIUM** | Fixed & Verified | `report-builder.service.ts` |

---

## Detailed Vulnerability Analysis

### SEC-5A-01: Cross-Tenant Query & Export via Client-Supplied `x-tenant-id` Header
- **Severity**: **CRITICAL** (CVSS 9.8)
- **Vector**: Cross-Tenant Access
- **File & Line**: `backend/src/modules/reporting/reporting.controller.ts:79-240`, `backend/src/modules/gov-reports/gov-reports.controller.ts:42-100`
- **Exploit Steps**:
  1. Attacker authenticates as an administrative or staff user in Tenant A, obtaining a valid JWT token.
  2. Attacker issues a `POST /api/v1/reporting/query` or `POST /api/v1/gov-reports/preview` request.
  3. Attacker adds `x-tenant-id: <Victim-Tenant-B-UUID>` in the HTTP request headers.
  4. The controller extracted `tenantId` from `@Headers('x-tenant-id') tenantId: string` instead of `req.user.tenantId`, and passed it to `TenantDbService.run(tenantId, ...)`.
  5. The interactive transaction executed `set_config('app.tenant_id', '<Victim-Tenant-B-UUID>', true)`.
  6. PostgreSQL RLS selected records belonging exclusively to Tenant B, returning them to the attacker in Tenant A.
- **Root Cause**: Controller violated AGENTS.md Rule 2: *"tenant_id comes only from the authenticated token, never from client input."*
- **Remediation**:
  - Removed all `@Headers('x-tenant-id')` parameter injections from `ReportingController` and `GovReportsController`.
  - Enforced `const tenantId = req.user!.tenantId` from the cryptographically verified JWT principal.
  - For unauthenticated signed export downloads, `tenantId` is bound in the cryptographic HMAC-SHA256 signature and verified against the file record.

---

### SEC-5A-02: Role Scope Escalation & Branch Isolation Bypass via Dashboard Role Parameter
- **Severity**: **CRITICAL** (CVSS 9.1)
- **Vector**: Role Scope Escalation & Branch RLS Bypass
- **File & Line**: `backend/src/modules/reporting/services/dashboard-aggregate.service.ts:116`, `backend/src/modules/reporting/reporting.controller.ts:210-225`
- **Exploit Steps**:
  1. A low-privilege staff member or teacher assigned strictly to Branch A1 holds basic `report.view` permission.
  2. Attacker invokes `GET /api/v1/reporting/dashboards/owner`.
  3. The controller extracted `role = 'OWNER'` from the URL path parameter.
  4. In `computeMetrics()`, the service set `isOrgWide: role === 'OWNER' ? true : principal.isOrgWide`.
  5. Because `role` matched `'OWNER'`, `TenantDbService.run` was executed with `isOrgWide: true`, executing `set_config('app.is_org_wide', 'true', true)` in PostgreSQL!
  6. Inner branch RLS policies (`sections_branch_isolation_policy`, `students_branch_isolation_policy`) were bypassed, exposing total institution revenues, student counts, and cross-branch operational figures.
- **Root Cause**: Trusting client-supplied route parameter `role` to dictate database transaction scoping flags without checking user credentials.
- **Remediation**:
  - Implemented strict authorization in `getDashboardMetrics`: When `role === 'OWNER'`, explicitly verify `principal.role === 'SUPER_ADMIN' || principal.role === 'ADMIN' || (principal.isOrgWide && principal.permissions?.includes('org.dashboard.read'))`. Reject unauthorized calls with `ForbiddenException`.
  - Disconnected `isOrgWide` from the requested dashboard role; `isOrgWide` in the database transaction is now derived strictly from authenticated user authority.

---

### SEC-5A-03: Sensitive-Field Side-Channel Inference via Filter & Sort Oracle Injection
- **Severity**: **HIGH** (CVSS 7.5)
- **Vector**: Sensitive-Field Exfiltration & Report Builder Injection
- **File & Line**: `backend/src/modules/reporting/services/report-builder.service.ts:65-106`
- **Exploit Steps**:
  1. Attacker holds `report.view` and `report.build` permissions, but lacks `report.sensitive`.
  2. Attacker queries dataset `students_enrollment` or `teacher_workload`.
  3. To bypass the `selectedFields` check (which blocks selecting `phone` or `salaryAmountPoisha`), the attacker requests only public fields (`studentCode`, `nameEn`), but adds a filter:
     `{ field: 'phone', operator: 'contains', value: '01712' }` or sorts by `salaryAmountPoisha`.
  4. The service verified `fieldDef.filterable`, but completely omitted checking `fieldDef.sensitivity`.
  5. By examining the returned row count or ordering, the attacker conducted oracle/binary search attacks to determine phone numbers, salary brackets, and medical conditions without possessing `report.sensitive`.
- **Root Cause**: Field sensitivity checks were only enforced on `selectedFields`, not on `filters` or `sorts`.
- **Remediation**:
  - In `report-builder.service.ts`, iterate over `dto.filters` and `dto.sorts`.
  - If any referenced field has `sensitivity === 'SENSITIVE'` or `sensitivity === 'RESTRICTED'`, verify `hasSensitivePermission`.
  - Throw `ForbiddenException` immediately if the permission is absent.
  - Set `hasSensitiveFields = true` to guarantee mandatory append-only transaction audit logs whenever sensitive filters or sorts are executed.

---

### SEC-5A-04: Unchecked Permissions for Direct Email Recipients in Scheduled Reports
- **Severity**: **HIGH** (CVSS 8.2)
- **Vector**: Scheduled Report Delivery to Unauthorized Users
- **File & Line**: `backend/src/modules/reporting/services/scheduled-report.service.ts:229-250`
- **Exploit Steps**:
  1. An authorized user creates a scheduled report containing sensitive staff or student records.
  2. The creator inputs arbitrary emails into `recipientEmails` (e.g. `student@alpha.edu.bd`).
  3. When `executeScheduledDelivery` ran, while `recipientUserIds` were strictly checked for active status and `REPORT_VIEW` + `REPORT_SENSITIVE` permissions, `recipientEmails` merely queried `tx.user.findFirst({ where: { tenantId, email, status: 'ACTIVE' } })`.
  4. Finding an active user account, it pushed the email into `authorizedEmails` without verifying user roles or permissions.
  5. Confidential reports were dispatched to accounts (e.g. students, drivers) possessing zero reporting clearance.
- **Root Cause**: Asymmetric security validation between `recipientUserIds` and `recipientEmails`.
- **Remediation**:
  - Re-implemented `recipientEmails` verification: Joined `userRoles`, `role`, and `rolePermissions`.
  - Verified that the user account behind the email has `report.view`, and if `schedule.includeSensitive` is enabled, `report.sensitive`.
  - Unauthorized or insufficient-privilege emails are rejected, logged with `AUDIT_ACTIONS.SCHEDULED_REPORT_RECIPIENT_REJECTED`, and omitted from delivery.

---

### SEC-5A-05: `branch_id` Tampering & Uncontrolled Org-Wide Report Def Insertion
- **Severity**: **HIGH** (CVSS 7.7)
- **Vector**: `branch_id` Tampering & Branch RLS Bypass
- **File & Line**: `backend/src/modules/reporting/services/saved-report.service.ts:53`, `backend/src/modules/reporting/services/scheduled-report.service.ts:70`, `backend/prisma/migrations/20261121040000_reporting_and_gov_reports/migration.sql:198`
- **Exploit Steps**:
  1. A branch-scoped staff member (assigned only to Branch A1) creates a saved report or scheduled report.
  2. The user passes `branchId: null` or omits it.
  3. In `migration.sql`, the RLS policy had: `USING ("branch_id" IS NULL OR "is_org_wide" = true OR ...) WITH CHECK ("branch_id" IS NULL OR ...)`.
  4. Because `"branch_id" IS NULL` was allowed unconditionally under `WITH CHECK`, the database permitted the insert.
  5. The report definition became organization-wide (`branch_id = NULL`), allowing staff in Branch A2, A3, etc. to view and run reports across other branches.
  6. Additionally, if the user passed `branchId: '<unauthorized-branch-uuid>'`, the service failed to validate `principal.allowedBranchIds`.
- **Root Cause**: Permissive `WITH CHECK` on nullable `branch_id` and absence of branch allowlist validation on creation DTOs.
- **Remediation**:
  - In `saved-report.service.ts` and `scheduled-report.service.ts`: If `!principal.isOrgWide`, verify that the specified `branchId` is within `principal.allowedBranchIds`. Prohibit non-org-wide users from setting `branchId = null`.
  - Updated RLS `WITH CHECK` clause: Enforced that when `app.is_org_wide` is not `true`, `branch_id` MUST be NOT NULL and must match `app.branch_ids`.

---

### SEC-5A-06: Missing Branch RLS Policy on `teachers` Table in Multi-Branch Migration
- **Severity**: **HIGH** (CVSS 7.4)
- **Vector**: Missing Branch RLS Policy
- **File & Line**: `backend/prisma/migrations/20261121030000_multi_branch_support/migration.sql:190-212`
- **Exploit Steps**:
  1. Migration `20261121030000_multi_branch_support` added `branch_id` to `sections`, `teachers`, `students`, and `student_enrollments`.
  2. Policies were created for `sections`, `students`, and `student_enrollments`.
  3. However, `teachers` table had NO branch isolation policy created (`teachers_branch_isolation_policy` was omitted).
  4. Any branch-restricted staff member querying the database directly or via ORM could view teachers across all other branches within the tenant.
- **Root Cause**: Omission of policy creation statement in SQL migration.
- **Remediation**:
  - Added `teachers_branch_isolation_policy` to `migration.sql` with full `USING` and `WITH CHECK` clauses referencing `app.tenant_id`, `app.is_org_wide`, and `app.branch_ids`.
  - Added CI policy completeness verification test in `branches-security.spec.ts`.

---

### SEC-5A-07: Cache Namespace Collision Between Branch Named "org" and Org-Wide Dashboards
- **Severity**: **MEDIUM** (CVSS 5.3)
- **Vector**: Cache Cross-Contamination
- **File & Line**: `backend/src/modules/reporting/services/dashboard-aggregate.service.ts:32-34`
- **Exploit Steps**:
  1. A tenant creates a campus branch whose code or identifier is `org`.
  2. When users query metrics for branch `org`, the cache key generated was: `rpt:dash:${tenantId}:org:${role}`.
  3. When an organization owner requested the tenant-wide dashboard without a target branch, the fallback `|| 'org'` generated the identical key: `rpt:dash:${tenantId}:org:${role}`.
  4. Single-branch metrics and organization-wide consolidated metrics overwrote each other in Redis.
- **Root Cause**: Ambiguous delimiter / lack of prefix separation between branch identifiers and the org-wide indicator.
- **Remediation**:
  - Refactored cache key structure to:
    `rpt:dash:${tenantId}:scope:${targetBranchId ? 'branch_' + targetBranchId : 'org_wide'}:${role}`
  - Updated invalidation routines to match the namespaced pattern.

---

### SEC-5A-08: ReDoS / Memory Exhaustion via Unbounded Filter String Length
- **Severity**: **MEDIUM** (CVSS 5.3)
- **Vector**: Report Builder Denial of Service
- **File & Line**: `backend/src/modules/reporting/services/report-builder.service.ts:86-90`
- **Exploit Steps**:
  1. An attacker sends a filter payload with a multi-megabyte string value.
  2. The server ran complex regular expression evaluation `SQL_INJECTION_PATTERN.test(filter.value)` without bounding string length, resulting in CPU thread starvation.
- **Root Cause**: Absence of max length validation on user-supplied filter strings.
- **Remediation**:
  - Bound filter string values to a maximum length of 500 characters. Values exceeding 500 characters throw `BadRequestException`.

---

## Verification & Automated Regression Tests

All fixes were tested against the full regression suite in both `branches-security.spec.ts` and `reporting-security.spec.ts`:

1. **Filtering & Sorting Sensitive Fields**:
   - Negative test: Non-privileged user querying `students_enrollment` with filter on `phone` is rejected (`403 Forbidden`).
   - Negative test: Non-privileged user sorting `teacher_workload` by `salaryAmountPoisha` is rejected (`403 Forbidden`).
2. **ReDoS String Limits**:
   - Negative test: 501-character string in filter value is rejected (`400 Bad Request`).
3. **Role Escalation Protection**:
   - Negative test: Branch viewer requesting `role = 'OWNER'` dashboard is rejected (`403 Forbidden`).
4. **Branch Tampering**:
   - Negative test: Branch A1 staff creating saved report for Branch A2 is rejected (`403 Forbidden`).
   - Negative test: Branch A1 staff creating schedule for Branch A2 is rejected (`403 Forbidden`).
5. **Scheduled Email Recipient Verification**:
   - Negative test: Recipient email of user without reporting permissions is rejected and audited with `INSUFFICIENT_PERMISSIONS`.
6. **Cache Key Distinctness**:
   - Proved that cache keys for `branch_org` and `org_wide` never collide.
7. **Cross-Tenant Export Rejection**:
   - Proved that attempting to download an export with a different tenant ID is rejected (`403 Forbidden`).
8. **CI Migration Policy Integrity**:
   - Proved that `students`, `sections`, `teachers`, and `student_enrollments` all possess forced branch RLS policies and composite constraints.

---

## What Could Not Be Verified Locally (Open Risks & Assumptions)

1. **Physical AWS S3 / GCS Bucket IAM Policies**:
   - In production, exported report files should be offloaded to cloud object storage (S3/GCS) with tenant-prefixed KMS keys. In local development, tenant-isolated local filesystem paths (`storage/reports/<tenantId>`) are used.
2. **PgBouncer / Managed Session Pooler in Transaction Mode**:
   - We verified that `TenantDbService.run` uses `set_config(..., true)` which is transaction-local and cleaned up on `COMMIT`/`ROLLBACK`. In production with PgBouncer in transaction pooling mode, transaction-local settings are safely discarded at transaction termination. However, any connection-level session settings executed outside interactive transactions would leak across pooled sessions.
3. **Worker Queue Redis High Availability**:
   - BullMQ export processing falls back safely to in-process execution when Redis is offline. Under multi-node production deployment, Redis cluster failover and job deduplication must be monitored for distributed worker queues.
