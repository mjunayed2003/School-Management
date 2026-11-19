# Frontend Platform Module (Super Admin Console)

## 1. Overview

The `(platform)` route group in `frontend/src/app/(platform)` provides the isolated, high-security console for platform Super Administrators to manage multi-tenant institutions, subscription plan tiers, server-side feature flags, usage statistics, cross-tenant audit trails, and audited impersonation sessions.

In compliance with `AGENTS.md`, the platform console maintains strict architectural isolation with zero imports from `(dashboard)` or `(portal)`.

---

## 2. Route Hierarchy & Pages

| Route               | Page                  | Purpose & Security Controls                                                                                                                                                                                                                          |
| :------------------ | :-------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/platform/login`   | Super Admin Login     | Dedicated login path with mandatory 2FA TOTP code, generic errors (no user enumeration), and rate limit messaging.                                                                                                                                   |
| `/platform`         | Overview              | Platform metrics: institutions by status and type (School, Madrasa, College, Polytechnic, KG), student counts, and total transaction volume in integer poisha / BDT.                                                                                 |
| `/platform/tenants` | Tenants Management    | Server-paginated listing, search/filters, tenant creation validated with `createTenantSchema`, tenant suspension and reactivation with mandatory written audit reasons, and impersonation launcher.                                                  |
| `/platform/plans`   | Plans & Feature Flags | Subscription tiers (`BASIC`, `STANDARD`, `PREMIUM`) configuration and per-tenant server-side feature flag toggles (`online_payments`, `sms_gateway`, `advanced_grading`, `biometric_attendance`, `mobile_app`, `audit_export`, `admissions_portal`). |
| `/platform/usage`   | Usage Statistics      | Platform-wide and per-tenant resource consumption: active students, SMS segments used vs quota, transaction volume in BDT, and storage consumption.                                                                                                  |
| `/platform/audit`   | Platform Audit Viewer | Cross-tenant immutable audit trail viewer with action/tenant filters, actor tracking, IP addresses, diff inspector for `oldValues` vs `newValues`, and cryptographic SHA-256 hash chain verification.                                                |

---

## 3. Impersonation Architecture & Controls

Impersonation is a high-risk capability and is strictly audited and constrained:

1. **Mandatory Written Justification**: The super admin must supply an audit reason (minimum 5-10 characters) detailing the support ticket or incident before starting a session.
2. **Persistent Visible Banner (`ImpersonationBanner`)**:
   - Fixed at the top across every screen when an impersonation session is active.
   - Displays tenant name, audit justification reason, and an explicit **Read-Only Mode (`🔒 শুধুমাত্র পাঠযোগ্য মোড`)** indicator badge.
   - Real-time countdown timer (`MM:SS`) ticking down to automatic session expiration (15m, 30m, 60m).
   - High-visibility **"ইম্পারসনেশন সমাপ্ত করুন" (End Session)** action button.
3. **Session Revocation**:
   - Super admin can terminate the session at any time with one click.
   - Session automatically terminates upon countdown expiration.
   - When active, backend `POST /api/platform/impersonate` and revocation `POST /api/platform/impersonate/:id/revoke` record entries in the immutable audit log chain.
   - Impersonated tokens are forbidden from modifying passwords, changing 2FA, or bypassing RLS.

---

## 4. Session Security & Isolation

- **Isolated Cookie**: Authenticated platform sessions require the `platform_token` cookie and are separate from standard tenant sessions.
- **Shorter Inactivity Timeout**: The platform console enforces a strict 10-minute inactivity timeout (`PLATFORM_INACTIVITY_TIMEOUT_MS = 600,000ms`, compared to 15 minutes for tenant users). User input events (`mousedown`, `keydown`, `scroll`, `touchstart`) reset the timer; after 10 minutes of idle time, the user is immediately logged out and redirected to `/platform/login`.
- **403 Forbidden Handling**: If a non-super-admin (e.g. `TEACHER`, `ADMIN`, `GUARDIAN`, `STUDENT`) attempts to access platform pages, the layout captures the unauthorized state and renders a clean 403 Forbidden card without leaking any tenant metadata or system health statistics.
- **Boundary Rule**: Enforced by ESLint and tested in `route-boundaries.spec.ts`: any import from `(dashboard)` or `(portal)` into `(platform)` fails the build.

---

## 5. Verification & Tests

- **Unit & Integration Suite (`frontend/src/tests/platform-flows.spec.tsx`)**:
  - `ImpersonationBanner` always visible during active impersonation with real-time countdown.
  - Revoking impersonation cleanly unmounts the banner.
  - Automatic expiration on countdown reaching zero.
  - Non-super-admin access rejection (403 Forbidden without data leakage).
  - 10-minute session inactivity timer resets on user activity and auto-logouts on idle timeout.
  - Impersonation start rejects missing or short justification reasons.
  - Platform login enforces generic error messaging.
- **Route Boundaries (`frontend/src/tests/route-boundaries.spec.ts`)**:
  - Verifies zero cross-boundary imports between `(platform)`, `(dashboard)`, and `(portal)`.
- **E2E Playwright Suite (`frontend/e2e/platform.spec.ts`)**:
  - Super admin login to `/platform/login`.
  - Impersonation banner persistence across view navigation.
  - Non-super-admin 403 access control.
  - Tenant suspension with required reason.
