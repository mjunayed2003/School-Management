# Adversarial Security Review: RBAC, Access Policies & Platform Modules

**Assessment Date**: 2026-11-15  
**Scope**: `backend/src/modules/platform`, `backend/src/core/access`, `backend/src/modules/auth`, `backend/src/modules/tenants`  
**Review Type**: Threat Modeling, Penetration Testing & Adversarial Code Audit

---

## Executive Summary

An adversarial security audit was conducted against the RBAC engine, Object-Level Access Control layer, Authentication & Invitation subsystem, and the Super Admin Platform layer.

The audit identified **8 security findings**, including **2 Critical** vulnerabilities (Scope Filter Overwrite / Filter Hijacking in access queries, and Unrestricted Invitation Creation privilege escalation) and **5 High** vulnerabilities (Impersonation Token Reuse after revocation, Missing Read-Only enforcement on impersonation tokens, Impersonated Session termination of victim user sessions, Super Admin privilege confusion via tenant role seeding, and Unprotected Tenant Creation routes).

All critical and high severity vulnerabilities have been remediated in code and verified with 10 regression test suites in `backend/src/modules/platform/tests/rbac-adversarial.spec.ts`.

---

## Vulnerability Findings & Remediation

### Finding 1: Scope Filter Hijacking via Query Parameter Overwrite

- **Severity**: **CRITICAL**
- **Location**: `backend/src/core/access/example/student-example.service.ts` (L79-84)
- **CWE**: CWE-639 (Authorization Bypass Through User-Controlled Key)
- **Vulnerability Mechanism**:
  In `listStudents`, query-level scope filters were merged with client-supplied filters using a shallow object spread:
  ```typescript
  const combinedFilter: StudentQueryFilter = {
    ...scope.filter,
    ...(userFilter?.classId ? { classId: userFilter.classId } : {}),
  };
  ```
- **Exploit Steps**:
  1. An authenticated Teacher assigned exclusively to `class-10` calls `GET /students?classId=class-11`.
  2. The policy generated `{ classId: 'class-10' }`.
  3. The shallow spread replaced `'class-10'` with `'class-11'`.
  4. The query executed against PostgreSQL with `classId = 'class-11'`, successfully returning records outside the teacher's authorized assignment.
- **Fix**:
  Implemented safe query constraint narrowing. Client query parameters are strictly intersected against policy scope filters. If a client attempts to query a resource outside their authorized set, an empty set (`[]`) is immediately returned before query execution:
  ```typescript
  const allowed = requestedClasses.filter((c) => authorizedClasses.includes(c));
  if (allowed.length === 0) return [];
  ```
- **Regression Test**: `rbac-adversarial.spec.ts` > _Finding 1 Regression_

---

### Finding 2: Unrestricted Invitation Creation & Vertical Privilege Escalation

- **Severity**: **CRITICAL**
- **Location**: `backend/src/modules/auth/auth.controller.ts` (L352-368), `auth.service.ts` (L726-736)
- **CWE**: CWE-269 (Improper Privilege Management)
- **Vulnerability Mechanism**:
  `POST /auth/invitations` was protected only by `JwtAuthGuard` and `TenantAuthGuard`, without verifying that the caller held an administrative role. Furthermore, `createInvitation` did not check the inviter's role hierarchy or restrict assigning `SUPER_ADMIN`.
- **Exploit Steps**:
  1. An attacker registers or compromises a `STUDENT` or `GUARDIAN` account.
  2. The attacker calls `POST /auth/invitations` specifying the UUID of the `ADMIN` role.
  3. The system issued a valid 48-hour invitation link with the `ADMIN` role.
  4. The attacker accepted the token, escalating privileges to full institutional administrator.
- **Fix**:
  1. Added inviter role verification in `AuthService.createInvitation`: only `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, and `ADMIN` are allowed to create invitations.
  2. Enforced role hierarchy checks: non-owners cannot invite `OWNER`.
  3. Prohibited inviting or assigning `SUPER_ADMIN` in tenant invitation workflows.
- **Regression Test**: `rbac-adversarial.spec.ts` > _Finding 2 & 3 Regression_

---

### Finding 3: Super Admin Privilege Confusion via Tenant Role Seeding

- **Severity**: **HIGH**
- **Location**: `packages/shared/src/constants/index.ts` (L5-16), `tenants.service.ts` (L74-85)
- **CWE**: CWE-250 (Execution with Unnecessary Privileges)
- **Vulnerability Mechanism**:
  `USER_ROLES` in `@smart-campus/shared` included `'SUPER_ADMIN'`, causing `TenantsService` to automatically seed a role named `SUPER_ADMIN` inside every tenant institution database table. Users assigned this role in a tenant could trigger logic expecting platform super admins.
- **Exploit Steps**:
  1. An institutional admin assigned a user the tenant-level `SUPER_ADMIN` role.
  2. The JWT access token reflected `role: 'SUPER_ADMIN'`.
  3. Access control layers checking `role === 'SUPER_ADMIN'` granted platform-level privileges or bypassed tenant checks.
- **Fix**:
  Separated `PLATFORM_ROLES` (`['SUPER_ADMIN']`) from `TENANT_ROLES` (`['OWNER', 'PRINCIPAL', 'ADMIN', ...]`). `TenantsService` now exclusively seeds `TENANT_ROLES`.
- **Regression Test**: `rbac-adversarial.spec.ts` > _Finding 2 & 3 Regression_

---

### Finding 4: Impersonation Token Reuse After Revocation

- **Severity**: **HIGH**
- **Location**: `backend/src/core/tenancy/tenant-auth.guard.ts`
- **CWE**: CWE-613 (Insufficient Session Expiration)
- **Vulnerability Mechanism**:
  When a super admin clicked "Revoke Impersonation" (`POST /platform/impersonate/:id/revoke`), the database flag `isRevoked: true` was updated. However, the issued JWT had a 30-minute expiration window and `TenantAuthGuard` never consulted the revocation status.
- **Exploit Steps**:
  1. A super admin generated an impersonation token for 30 minutes.
  2. The super admin completed the task and revoked the session after 3 minutes.
  3. An attacker intercepting the token could continue executing tenant requests for the remaining 27 minutes.
- **Fix**:
  Added live revocation checks in `TenantAuthGuard`: when `principal.isImpersonating` is true, the guard validates that the `impersonationSessionId` has not been marked revoked or expired in the database.
- **Regression Test**: `rbac-adversarial.spec.ts` > _Finding 4, 5 & 6 Regression_

---

### Finding 5: Missing Read-Only Enforcement on Impersonation Sessions

- **Severity**: **HIGH**
- **Location**: `backend/src/core/tenancy/tenant-auth.guard.ts`
- **CWE**: CWE-285 (Improper Authorization)
- **Vulnerability Mechanism**:
  `ImpersonateDto` accepted `isReadOnly: true` (default), and the claim was stored in the JWT. However, no guard or interceptor prevented mutating HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`) from executing on tenant endpoints while carrying a read-only impersonation token.
- **Exploit Steps**:
  1. A super admin started a read-only session to inspect a tenant student record.
  2. A malicious or accidental script sent `DELETE /students/:id` using the read-only token.
  3. The record was deleted because no guard checked the `isReadOnly` flag.
- **Fix**:
  Enforced read-only protection directly in `TenantAuthGuard`: if `principal.isImpersonating && principal.isReadOnly`, any HTTP method in `['POST', 'PUT', 'PATCH', 'DELETE']` throws **HTTP 403 Forbidden**.
- **Regression Test**: `rbac-adversarial.spec.ts` > _Finding 4, 5 & 6 Regression_

---

### Finding 6: Impersonated Session Termination of Victim User Sessions

- **Severity**: **HIGH**
- **Location**: `backend/src/modules/auth/auth.controller.ts` (L279-305)
- **CWE**: CWE-284 (Improper Access Control)
- **Vulnerability Mechanism**:
  An impersonated token carrying the victim user's identity could invoke `POST /auth/logout` or `POST /auth/logout-all`, revoking all of the target user's active sessions across devices.
- **Exploit Steps**:
  1. An operator impersonated a principal to troubleshoot an issue.
  2. Calling logout terminated the real principal's active sessions, causing denial of service.
- **Fix**:
  Added `if (user.isImpersonating) throw new ForbiddenException(...)` to `logout`, `logoutAll`, `changePassword`, `disableTwoFactor`, and `revokeSession`.
- **Regression Test**: `rbac-adversarial.spec.ts` > _Finding 4, 5 & 6 Regression_

---

### Finding 7: Unprotected Public Tenant Creation & Role Spoofing

- **Severity**: **HIGH**
- **Location**: `backend/src/modules/tenants/controllers/tenants.controller.ts` (L32-42)
- **CWE**: CWE-306 (Missing Authentication for Critical Function)
- **Vulnerability Mechanism**:
  `POST /tenants` had no guards and defaulted `actorRole` to `'SUPER_ADMIN'` for unauthenticated requests, allowing anyone to provision tenants without authorization.
- **Fix**:
  Bound `POST /tenants` strictly to `SuperAdminGuard`.
- **Regression Test**: `rbac-adversarial.spec.ts` > _Finding 7 & 8 Regression_

---

### Finding 8: Cross-Tenant IDOR on Tenant Metadata Inspection

- **Severity**: **MEDIUM**
- **Location**: `backend/src/modules/tenants/controllers/tenants.controller.ts` (L44-47)
- **CWE**: CWE-639 (Authorization Bypass Through User-Controlled Key)
- **Vulnerability Mechanism**:
  `GET /tenants/:id` allowed any tenant user to inspect other tenants by providing their UUID.
- **Fix**:
  Enforced tenant boundary check: if `user.userType !== 'super_admin' && user.tenantId !== id`, throws **404 Not Found** (preventing existence leaks).
- **Regression Test**: `rbac-adversarial.spec.ts` > _Finding 7 & 8 Regression_

---

## Verification Status & Limitations

### Verified:

1. Filter hijacking via query parameter tampering blocked.
2. Tenant users cannot create invitations or escalate to `SUPER_ADMIN`.
3. Tenant system roles do not contain `SUPER_ADMIN`.
4. Revoked impersonation tokens are immediately rejected.
5. Read-only impersonation blocks all mutating HTTP requests.
6. Impersonated tokens cannot touch credentials, 2FA, or terminate sessions.
7. Unauthenticated tenant creation blocked; tenant metadata cross-tenant IDOR returns 404.
8. Suspended tenant users cannot log in.
9. All 28 test suites (195 tests) passing cleanly.

### What Could Not Be Verified Automatically in This Test Run:

1. **Network Hardware Proxies**: Live validation of reverse proxy `X-Forwarded-For` header stripping in production (requires real NGINX / Cloudflare deployment).
2. **Distributed Redis Invalidation**: If active permission caches are migrated to Redis cluster in production, Redis Pub/Sub invalidation must be benchmarked under high concurrence.
