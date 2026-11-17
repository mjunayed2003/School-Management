# Frontend Foundation Module

**Location:** `/frontend`
**Stack:** Next.js 15 (App Router), React 19, TypeScript (strict, `exactOptionalPropertyTypes`), Tailwind CSS v3, Vitest, Happy-DOM.

---

## 1. Architectural Overview

The frontend layer is structured as a security-first, multi-tenant Next.js application that adheres strictly to the Smart Campus SaaS architecture guidelines defined in `AGENTS.md`.

```
frontend/
├── public/
│   └── fonts/
│       ├── NotoSansBengali-Regular.ttf     (Self-hosted, zero external CDN)
│       └── NotoNaskhArabic-Regular.ttf     (Self-hosted, zero external CDN)
├── src/
│   ├── app/
│   │   ├── (public)/                       (Unauthenticated: Login, Password Reset, Admission Form)
│   │   ├── (dashboard)/                    (Staff: Teachers, Accountants, Principals, Admins)
│   │   ├── (portal)/                       (Students and Guardians)
│   │   └── (platform)/                     (Super Admin Platform Management)
│   ├── components/
│   │   ├── auth/                           (<Can />, InactivityTracker)
│   │   ├── ui/                             (Button, Input, Select, Textarea, Checkbox, Modal, ConfirmDialog, Toast, Skeleton, EmptyState, ErrorState, DataTable)
│   │   └── providers.tsx                   (Client root wrapper for I18n, Branding, Auth, Toast)
│   ├── hooks/
│   │   └── use-sessions.ts                 (Active session query and revocation hooks)
│   ├── lib/
│   │   ├── api-client.ts                   (Typed HTTP client, silent 401 refresh, CSRF double-submit, PII log scrubber)
│   │   ├── auth/                           (AuthProvider, navigation filter, permission checks)
│   │   ├── branding/                       (Host-based tenant branding, CSS custom properties, hex validation)
│   │   └── i18n/                           (Bangla default, English, Arabic RTL, Asia/Dhaka dates, Hijri, BDT minor units)
│   ├── middleware.ts                       (Nonce-based CSP, HSTS, frame-ancestors none, route redirect protection)
│   └── tests/                              (Vitest test suites for storage, CSP, boundaries, i18n, auto-logout, XSS rules)
```

---

## 2. Route Groups & Architectural Boundary Enforcement

To maintain clear domain separation, four distinct route groups are implemented:

1. `(public)`: Public access routes (`/login`, `/reset`, `/admissions`).
2. `(dashboard)`: Educational staff operations (`/dashboard`, `/attendance`, `/finance`).
3. `(portal)`: Student and guardian portal (`/portal`, `/student`, `/guardian`).
4. `(platform)`: Super admin tenant and system management (`/platform`, `/tenants`).

### ESLint Boundary Rules (`eslint.config.mjs`)

Cross-imports between `(platform)`, `(dashboard)`, and `(portal)` are strictly banned at the linter level using both `no-restricted-imports` and AST `no-restricted-syntax`:

- Files in `(dashboard)` cannot import from `(portal)` or `(platform)`.
- Files in `(portal)` cannot import from `(dashboard)` or `(platform)`.
- Files in `(platform)` cannot import from `(dashboard)` or `(portal)`.

---

## 3. Security Specifications

### A. Strict Content-Security-Policy & Headers (`src/middleware.ts`)

- **Nonce-based CSP:** Every request generates a cryptographically random UUID nonce encoded in Base64 (`nonce-${nonce}`).
- **No Unsafe Inline/Eval:** Directives specify `'self' 'nonce-${nonce}' 'strict-dynamic'` for scripts. `'unsafe-inline'` and `'unsafe-eval'` are strictly excluded.
- **Clickjacking Defense:** `frame-ancestors 'none'`, `X-Frame-Options: DENY`.
- **MIME Sniffing Defense:** `X-Content-Type-Options: nosniff`.
- **HSTS:** `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
- **Referrer & Permissions:** `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), browsing-topics=()`.

### B. Authentication & Storage Rules

- **No Token in Web Storage:** Zero tokens or secrets are stored in `window.localStorage` or `window.sessionStorage`.
- **HttpOnly Cookies:** Authentication relies exclusively on backend-issued `httpOnly`, `Secure`, `SameSite=Strict` cookies (`accessToken`, `refreshToken`, `session_id`).
- **CSRF Defense:** State-changing requests (POST, PUT, PATCH, DELETE) automatically attach double-submit cookie `csrf_token` via `X-CSRF-Token` and `X-Requested-With: XMLHttpRequest`.
- **Middleware Redirects:** Unauthenticated requests to protected route groups are redirected to `/login?returnUrl=...`. Authenticated users visiting auth routes are routed to their designated home. UI element hiding is purely ergonomic; the backend is the authoritative security boundary.

### C. Ban on `dangerouslySetInnerHTML`

The ESLint AST rule:

```javascript
{
  selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
  message: 'dangerouslySetInnerHTML is strictly banned across the codebase to prevent XSS vulnerabilities.',
}
```

completely prohibits direct HTML injection across all `.tsx` components.

---

## 4. API Client (`src/lib/api-client.ts`)

- **Typed Execution:** Methods `get<T>`, `post<T>`, `put<T>`, `patch<T>`, `delete<T>` with optional Zod schema validation (`schema.safeParse`).
- **Automatic Silent 401 Refresh:** Mutex-controlled single-flight token refresh against `/api/auth/refresh`. Retries original request once on success. On failure, dispatches `auth:session-expired` and redirects to login.
- **Sensitive Data Sanitization:** PII and credentials (`password`, `token`, `otp`, `nid`, `phone`, `cardNumber`, etc.) are masked (`[REDACTED]`) before logging.
- **Timeouts & AbortSupport:** Default 15,000ms timeout with linked `AbortController`.
- **Unified Error Handling:** `ApiClientError` includes `status`, `code`, `requestId`, `userMessage`, and `validationErrors`.

---

## 5. i18n & Localization (`src/lib/i18n/`)

- **Locales:** `bn` (Bangla - default), `en` (English), `ar` (Arabic).
- **RTL-Safe Layout:** `dir="rtl"` applied for Arabic, with RTL utility support.
- **Self-Hosted Fonts:** `Noto Sans Bengali` and `Noto Naskh Arabic` served locally from `/fonts/` with zero external CDN dependencies.
- **Bengali & Arabic Digit Formatting:** `toBengaliDigits` and `toArabicDigits` convert ASCII 0-9 to native Unicode scripts.
- **Asia/Dhaka Dates:** `formatDhakaDate` enforces `timeZone: 'Asia/Dhaka'`.
- **Islamic (Hijri) Calendar:** `formatHijriDate` formats dates via `u-ca-islamic-umalqura`.
- **Currency Arithmetic:** `formatBDT` calculates BDT (৳) from integer minor units (poisha).

---

## 6. Accessible Reusable UI Kit (`src/components/ui/`)

- `Input`, `Select`, `Textarea`, `Checkbox`: Fully accessible with `aria-invalid`, `aria-describedby` linked to helper text and alert error messages.
- `DataTable`: Server-side pagination, sorting, accessible table markup (`role="table"`, `<th scope="col" aria-sort="...">`), empty states, and loading skeletons.
- `Modal`: Accessible dialog with focus trapping, `Escape` key dismiss, and focus restoration.
- `ConfirmDialog`: Specialized destructive modal that focuses the "Cancel" button by default to prevent accidental destructive actions.
- `Toast`: Non-intrusive alerts (`role="status"`, `aria-live="polite"`), auto-dismiss.
- `InactivityTracker`: Activity listener for 15-minute idle periods with 2-minute countdown warning dialog and session refresh ping.
- `<Can />`: Role and permission-aware component rendering based on `@smart-campus/shared` constants.
