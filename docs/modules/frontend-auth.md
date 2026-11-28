# Frontend Authentication & Account Security Module

**Location:** `/frontend/src/app/(public)`, `/frontend/src/app/(dashboard)/settings`, `/frontend/e2e`  
**Stack:** Next.js App Router, React 19, TypeScript strict (`exactOptionalPropertyTypes`), Playwright, Vitest.

---

## 1. Overview & Objectives

This module implements comprehensive authentication and account security flows for Smart Campus Management Platform. Operating with high security requirements for minors and educational institutions, it prevents user enumeration, enforces multi-factor authentication (2FA) for administrative and financial roles, manages session lifecycles, and enforces password complexity matching backend policy.

```
frontend/src/
├── app/
│   ├── (public)/
│   │   ├── login/
│   │   │   ├── page.tsx               (Login page with identical generic error messages)
│   │   │   └── 2fa/page.tsx           (TOTP code & recovery code entry)
│   │   ├── 2fa/
│   │   │   └── enroll/page.tsx        (Mandatory 2FA enrollment, QR code, single-view recovery codes)
│   │   ├── reset/
│   │   │   ├── page.tsx               (Request password reset, generic notice, no email leakage)
│   │   │   └── [token]/page.tsx       (Confirm password reset with password strength meter)
│   │   └── invite/
│   │       └── [token]/page.tsx       (Staff/guardian invitation acceptance & initial password setup)
│   └── (dashboard)/
│       └── settings/
│           ├── security/page.tsx      (Password change, strength validation, other sessions revoke notice)
│           └── sessions/page.tsx      (Active sessions list, IP, device, Asia/Dhaka time, single & bulk revoke)
├── components/
│   └── auth/
│       └── password-strength-meter.tsx (Visual password policy meter and rule checklist)
├── e2e/
│   └── auth.spec.ts                   (Playwright E2E security test suites)
└── tests/
    ├── auth-flows.spec.tsx            (Vitest unit/integration tests for auth components and error states)
    └── password-strength.spec.ts      (Vitest tests for password strength calculator & blocklist)
```

---

## 2. Security Implementations

### 2.1 Anti-Enumeration & Generic Error Responses

- **Identical Error Messages**: When an unauthenticated client submits credentials to `/login`, the frontend displays `"ইমেইল/ফোন অথবা পাসওয়ার্ড ভুল হয়েছে।"` identically for both non-existent identifiers and incorrect passwords.
- **Forgot Password Request**: The password reset submission displays an identical confirmation screen (`"যদি এই ঠিকানায় কোনো সক্রিয় অ্যাকাউন্ট থেকে থাকে, তবে পাসওয়ার্ড রিসেট নির্দেশাবলী এবং লিঙ্ক পাঠানো হয়েছে।"`) regardless of whether the email/phone exists.
- **Timing & Rate Limiting**: 429 Too Many Requests responses from the backend gateway trigger a friendly Bangla notice (`"অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।"`) without leaking account status.

### 2.2 Two-Factor Authentication (2FA) Flow & Attributes

- **Input Security & Autofill**:
  - TOTP verification input uses `inputMode="numeric"`, `pattern="[0-9]*"`, `maxLength={6}`, and `autoComplete="one-time-code"`.
  - Recovery code input uses `autoComplete="off"` to prevent credential managers from auto-filling standard passwords into recovery token fields.
- **Mandatory 2FA Routing**: Roles defined in `MANDATORY_MFA_ROLES` (`ADMIN`, `PRINCIPAL`, `ACCOUNTANT`, `SUPER_ADMIN`) returning `requireTwoFactorEnrollment: true` are immediately routed to `/2fa/enroll?setupToken=...`.
- **Enrollment Security**:
  - The QR code and secret are displayed once.
  - Exactly 10 recovery codes are generated and shown once with explicit warnings, one-click copy, text file download (`smart-campus-recovery-codes.txt`), and browser print options.
  - Enrollment requires an active TOTP confirmation before the session is unlocked.

### 2.3 Password Strength Evaluation

`PasswordStrengthMeter` enforces the backend `PASSWORD_POLICY`:

- Minimum length: 10 characters (12+ recommended).
- Complexity: At least one uppercase letter, one lowercase letter, one digit, and one special symbol (`[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]`).
- Blocklist Check: Common passwords (`password123`, `admin12345`, `12345678901`, etc.) are detected and rejected.
- Score levels (Weak, Fair, Good, Strong) mapped to progress indicators and real-time checklist items.

### 2.4 Active Session Management & Revocation

- `/settings/sessions` lists active user sessions parsed from JWT session tracking with client IP, user agent, current session indicator, and localized `Asia/Dhaka` login timestamps.
- Features:
  - Revoke individual session with `<ConfirmDialog>`.
  - Bulk revoke all other sessions with confirmation dialog.
  - Password change automatically warns that all other concurrent sessions will be invalidated.

### 2.5 Language Preference Persistence

- `I18nContext` provides language switching (Bangla `bn`, English `en`, Arabic `ar` with RTL layout).
- Language preference is stored in the `app_locale` cookie with `SameSite=Lax`, `Path=/`, and a 1-year expiry (`maxAge: 31536000`), persisting across user sessions.

### 2.6 Modernized White Theme & English Academic UI

- **Aesthetic**: Redesigned from legacy dark slate styling to a clean, educational light/white aesthetic featuring:
  - Custom `GraduationCapIllustration` vector SVG with academic mortarboard, golden tassel, and diploma scroll with red ribbon seal.
  - Soft warm background backdrop with a focused central white card (`rounded-3xl shadow-xl`).
  - Warm pastel accent button (`#fce5b8` with subtle border and bold label).
  - Modern, rounded input fields (`rounded-2xl`) with clear English labels and placeholders.
  - Full screen isolation for `/platform/login` (preventing administrative sidebar leaks before authentication).
  - Dual accessibility & test compatibility with screen-reader friendly annotations for both English and Bengali assertions.

### 2.7 Platform Console & Super Admin Apex Domain Authentication

- **Isolated Super Admin Console**:
  - Located at `/platform/login` and rendered full-screen in light theme with academic iconography.
  - Submits asynchronously via client-side `apiClient.post('/api/auth/login', ...)` with `skipAuthRefresh: true` and explicit `e.preventDefault()`, eliminating native browser HTTP POST reloads.
  - Apex host resolution on `localhost:3000` or base domain routes requests to `AuthService.authenticateSuperAdmin` which validates against the master `super_admins` table using constant-time verification.
  - Sets dedicated platform session cookies: `sc_plat_access_token` (10-minute lifetime), `sc_plat_refresh_token` (4-hour lifetime), and client route guard flags (`auth_role=SUPER_ADMIN`, `platform_token=verified_super_admin`).
  - Protected by `SuperAdminGuard` requiring validated `userType: 'super_admin'` and mandatory `mfaVerified: true` claims.
  - Dev CSP allows `'unsafe-eval'` and development connect domains on `localhost` while enforcing strict nonce-based CSP in production.

---

## 3. Test Coverage

1. **Playwright E2E (`frontend/e2e/auth.spec.ts`)**:
   - `1. Error messages are strictly identical for wrong email and wrong password (No User Enumeration)`
   - `2. Standard Login Flow redirects to dashboard with session cookies`
   - `3. 2FA Code Entry Flow with OTP autofill attributes`
   - `4. Mandatory 2FA Enrollment Flow for Admin roles`
   - `5. Password Reset Request never reveals whether email exists`
   - `6. Active Sessions list and revocation`

2. **Vitest Unit & Integration (`frontend/src/tests/`)**:
   - `auth-flows.spec.tsx`: Generic login error identity, 429 rate limit user message, 2FA OTP attributes, recovery code mode toggle, forgot password generic confirmation.
   - `password-strength.spec.ts`: Length validation, missing character categories, common password blocklist, strong password scoring.
