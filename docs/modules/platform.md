# Platform Module & Super Admin Layer (`/platform`)

## Overview

The Platform Module (`backend/src/modules/platform`) provides a protected operations and administration layer for platform super administrators. It governs cross-tenant management, tenant lifecycle (creation, suspension, reactivation), plan/institution-type updates, per-tenant feature flags, usage statistics, and audited, time-limited user impersonation.

All platform routes are grouped under the `/platform` URL path (e.g. `/api/v1/platform/...`) and are strictly protected by `SuperAdminGuard` and `PlatformCorsGuard`.

---

## Security Model & Guards

### 1. `SuperAdminGuard`

- **Role & User Type**: Access is strictly limited to principals with `userType: 'super_admin'`. Tenant administrators, principals, and ordinary users receive **HTTP 403 Forbidden** on all `/platform` routes.
- **Mandatory 2FA**: The current session must have `mfaVerified: true`. Super admins without completed two-factor verification are denied access.
- **Deny-by-Default**: Any missing claim, invalid token, or unexpected principal structure results in immediate rejection.
- **No Public API Creation**: Super admins cannot be created via any API endpoint. Creation is strictly performed via a protected CLI command.

### 2. Dedicated Cookies & Shorter Lifetimes

To prevent credential mixing and privilege escalation, platform super admins use distinct cookies and tighter expiration windows:

- **Cookie Names**:
  - Access Token: `sc_plat_access_token`
  - Refresh Token: `sc_plat_refresh_token`
- **Lifetimes**:
  - Access Token: 10 minutes (vs 15 minutes for tenant sessions)
  - Refresh Token: 4 hours (vs 7 days for tenant sessions)
- **Stricter Rate Limiting**:
  - General platform operations: max 30 requests/minute
  - Sensitive operations (creation, suspension, impersonation): max 10-20 requests/minute

### 3. Real Client IP Allowlist (`PLATFORM_ALLOWED_IPS`)

- Super administrative access can be restricted to designated IP addresses via `PLATFORM_ALLOWED_IPS`.
- IP matching evaluates `req.ip` safely, properly handling IPv4/IPv6 mapped addresses and proxy hops via Express `trust proxy` configuration without trusting spoofed client headers.

### 4. Cross-Boundary Token Isolation

- **Tenant Token $\rightarrow$ Platform**: Denied with `403 Forbidden` (`SuperAdminGuard`).
- **Super Admin Token $\rightarrow$ Tenant Routes**: Denied with `403 Forbidden` (`TenantAuthGuard`) unless operating under an active, verified impersonation session.

---

## Platform Endpoints (`/platform`)

| Method  | Endpoint                              | Description                                                                   |
| :------ | :------------------------------------ | :---------------------------------------------------------------------------- |
| `GET`   | `/platform/tenants`                   | List all tenants (paginated, search by name/subdomain, filter by status/type) |
| `POST`  | `/platform/tenants`                   | Provision a new tenant institution with initial `ADMIN` role                  |
| `GET`   | `/platform/tenants/:id`               | View detailed tenant metadata, user count, role count, flags                  |
| `POST`  | `/platform/tenants/:id/suspend`       | Suspend tenant access with mandatory written reason                           |
| `POST`  | `/platform/tenants/:id/reactivate`    | Reactivate suspended tenant with mandatory written reason                     |
| `PATCH` | `/platform/tenants/:id/plan-and-type` | Update plan tier (`BASIC`, `STANDARD`, `PREMIUM`) and institution type        |
| `GET`   | `/platform/tenants/:id/features`      | Inspect per-tenant feature flags and quotas                                   |
| `PUT`   | `/platform/tenants/:id/features`      | Set or override feature flags and quota limits                                |
| `GET`   | `/platform/stats`                     | View aggregated platform usage statistics                                     |
| `POST`  | `/platform/impersonate`               | Initiate time-limited, audited user impersonation session                     |
| `POST`  | `/platform/impersonate/:id/revoke`    | Revoke active impersonation session immediately                               |
| `GET`   | `/platform/impersonate/active`        | List all active impersonation sessions                                        |

---

## Impersonation Workflow & Guardrails

Impersonation allows super administrators to investigate support tickets and errors while enforcing non-repudiation and privacy guarantees:

1. **Mandatory Written Reason**: Minimum 10 characters explaining why access is necessary.
2. **Strict Time Limit**: Hard maximum of 30 minutes (defaults to 15 minutes).
3. **Read-Only by Default**: Flagged `isReadOnly: true` unless explicitly overridden.
4. **Credential Modification Protection**:
   - Impersonated tokens **CANNOT** modify passwords (`/auth/change-password`).
   - Impersonated tokens **CANNOT** enroll, verify, or disable 2FA (`/auth/2fa/*`).
   - Impersonated tokens **CANNOT** terminate other user sessions (`/auth/sessions/:id`).
5. **Auditing & User Visibility**:
   - `PLATFORM_IMPERSONATION_STARTED` is recorded directly in the tenant's immutable hash-chained audit log.
   - Every audit record created during an impersonated turn includes `isImpersonating: true` and `impersonatedBy: superAdminId`.
   - The impersonated user can inspect all platform accesses to their account via `GET /api/v1/auth/impersonation-history`.

---

## Super Admin Creation CLI

Super administrators cannot be created via HTTP. To bootstrap a super administrator, run:

```bash
pnpm --filter @smart-campus/backend run platform:create-super-admin
```

This interactive CLI:

1. Prompts for email, full name, and strong password.
2. Validates password complexity against the common-passwords list and personal info checks.
3. Hashes the password using Argon2id (`m=65536, t=3, p=4`).
4. Generates an RFC 4226/6238 Base32 TOTP secret and encrypts it using AES-256-GCM.
5. Displays the `otpauth://` URI and secret once for enrollment in an authenticator app.
