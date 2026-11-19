# Adversarial Security Review: Frontend (`/frontend`)

**Audit Date:** 2026-11-18  
**Scope:** `@smart-campus/frontend` (Next.js 15 App Router, TypeScript strict, TailwindCSS, Service Worker PWA, API client, Auth, Route Groups: `(public)`, `(dashboard)`, `(portal)`, `(platform)`)  
**Lead Adversarial Reviewer:** Antigravity AI Security Auditor

---

## 1. Executive Summary

An adversarial review was conducted targeting all security boundaries and user-facing workflows across `/frontend`. The audit specifically focused on vulnerabilities that could compromise student/minor personal identifiable information (PII), administrative sessions, or institutional integrity in multi-tenant Bangladeshi educational contexts (schools, madrasas, colleges, polytechnics).

### Findings Summary

| ID            | Title                                                                    | Severity   | Status    | Remediated In                                                                                                |
| ------------- | ------------------------------------------------------------------------ | ---------- | --------- | ------------------------------------------------------------------------------------------------------------ |
| **SEC-FE-01** | Open Redirect via Unvalidated `returnUrl` in Login & 2FA Flows           | **HIGH**   | **FIXED** | `frontend/src/lib/auth/redirect-validator.ts`, `login/page.tsx`, `login/2fa/page.tsx`, `2fa/enroll/page.tsx` |
| **SEC-FE-02** | CSP `connect-src` Wildcard `https://*` Allowing Data Exfiltration        | **HIGH**   | **FIXED** | `frontend/src/middleware.ts`                                                                                 |
| **SEC-FE-03** | Shared Terminal PII / Financial Data Leakage via Browser Cache & bfcache | **HIGH**   | **FIXED** | `frontend/src/middleware.ts`                                                                                 |
| **SEC-FE-04** | Service Worker Over-Caching Risk for Student Uploads & Documents         | **MEDIUM** | **FIXED** | `frontend/public/sw.js`                                                                                      |
| **SEC-FE-05** | Production Browser Source Maps Not Explicitly Suppressed                 | **MEDIUM** | **FIXED** | `frontend/next.config.ts`                                                                                    |
| **SEC-FE-06** | Framework Information Leakage via Default Error & 404 Pages              | **MEDIUM** | **FIXED** | `frontend/src/app/error.tsx`, `frontend/src/app/not-found.tsx`                                               |

All critical and high-severity findings have been resolved, hardened with defense-in-depth controls, verified via Next.js production build (`next build`), and protected against regressions through automated unit and integration tests (`vitest`).

---

## 2. In-Depth Adversarial Analysis & Exploitation Attempts

### 2.1 XSS (Cross-Site Scripting)

- **Vectors Analyzed:**
  - `dangerouslySetInnerHTML`: Formally banned via custom ESLint rule `ban-dangerously-set-inner-html` and verified by `src/tests/dangerously-set-inner-html.spec.ts`. Automated AST scanning verifies zero occurrences across entire codebase.
  - Reflected XSS via URL params (`returnUrl`, `token`, `setupToken`, `trackingCode`, `ref`): Values read from `useSearchParams()` are either sanitized (`sanitizeReturnUrl`), passed into typed fetch bodies (`apiClient.post`), or rendered as plain React text children `{trackingCode}` where React escapes HTML entities (`&lt;`, `&gt;`, `&quot;`).
  - Markdown/Rich Text: Notices and announcements render strictly as plain text or structured cards. No third-party HTML/markdown renderers (`react-markdown`, `marked`) are present in client bundles.
  - SVG Uploads: Admissions uploads (`src/lib/admissions/document-validator.ts`) validate binary magic bytes. SVG is explicitly disallowed for document uploads (`PDF`, `JPEG`, `PNG` only) preventing embedded SVG script payloads.

### 2.2 CSP (Content Security Policy) & Nonce Handling

- **Evaluation:** Strict nonce-based CSP implemented in `src/middleware.ts`.
- **Finding (SEC-FE-02 - HIGH):** `connect-src` previously contained `https://*`, allowing potential exfiltration of credentials or session state if any script execution occurred.
- **Exploitation Scenario:** If an attacker injected a client payload, they could send stolen credentials or form state to `https://attacker-controlled-server.com/collect?token=...` without CSP interception.
- **Remediation:** Removed wildcard `https://*`. In production, `connect-src` is strictly locked to `'self'` (plus explicitly configured `NEXT_PUBLIC_API_URL`). In development, it permits only `localhost:*` and `ws://localhost:*`.

### 2.3 Token Leakage to Storage, Logs, and URLs

- **Tokens in Storage:** Comprehensive inspection of `localStorage`, `sessionStorage`, and `IndexedDB` confirms zero tokens or session identifiers are written.
- **Cookie Security:** Auth tokens (`accessToken`, `refreshToken`, `platform_token`) are managed solely via `httpOnly`, `Secure`, `SameSite=Strict` cookies issued by the backend. Client code cannot access tokens via JavaScript (`document.cookie` cannot read `httpOnly` cookies).
- **Log Scrubbing:** `src/lib/api-client.ts` sanitizes all logged request/response payloads, stripping JWTs (`[REDACTED_JWT]`) and sensitive keys (`password`, `token`, `secret`, `nid`, `birthregistration`, `phone`, etc.).
- **URL Inspection:** Tokens are never placed in persistent browser history or shareable URLs. Temporary tokens (`twoFactorToken`, `setupToken`) are short-lived, single-use, and cleared upon completion.

### 2.4 CSRF (Cross-Site Request Forgery)

- **Protection Mechanism:** Double-submit cookie pattern combined with strict SameSite cookies.
- **Implementation:** `src/middleware.ts` automatically issues a random UUID `csrf_token` cookie with `SameSite=Strict` and `Secure`.
- **Client Handling:** `src/lib/api-client.ts` automatically extracts the `csrf_token` cookie and sends it in the `X-CSRF-Token` header on all mutating HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`). The backend verifies that the header matches the cookie in the same request.

### 2.5 Open Redirects (SEC-FE-01 - HIGH)

- **Affected Files:**
  - `frontend/src/app/(public)/login/page.tsx:85`
  - `frontend/src/app/(public)/login/2fa/page.tsx:54`
  - `frontend/src/app/(public)/2fa/enroll/page.tsx:133`
- **Exploit Steps:**
  1. Attacker sends phishing link: `https://school.campus.bd/login?returnUrl=https://attacker-phish.com` or protocol-relative `https://school.campus.bd/login?returnUrl=//attacker-phish.com`.
  2. Victim enters credentials and completes 2FA.
  3. Client script executed `router.push(returnUrl)`, instantly redirecting the user to `attacker-phish.com` disguised as an internal screen to steal additional data or credentials.
- **Fix:**
  - Implemented `sanitizeReturnUrl` in `src/lib/auth/redirect-validator.ts`.
  - Rejects any URL not starting with `/`, protocol-relative `//`, backslash bypasses `/\` or `\\`, control characters, or embedded schemes (`javascript:`, `http:`).
  - Applied across `login/page.tsx`, `login/2fa/page.tsx`, and `2fa/enroll/page.tsx`.

### 2.6 Clickjacking Defense

- **Headers:** `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'` are attached by `src/middleware.ts` to every response, including redirects.
- **Verification:** Automated tests in `src/tests/csp-security.spec.ts` and `src/tests/security-adversarial.spec.ts` assert the presence of both directives on all responses.

### 2.7 Service Worker Caching & Minor Student PII (SEC-FE-04 - MEDIUM)

- **File:** `frontend/public/sw.js`
- **Vulnerability:** Generic `.png` and `.svg` regex matching in `isStaticAsset` could inadvertently cache student profile photos, uploaded ID documents, or fee receipt images into Cache Storage.
- **Fix:**
  - Added an explicit privacy blocklist immediately aborting cache interception for `/api`, `/uploads`, `/documents`, `/storage`, `/reports`, `/receipts`, `/students`, `/guardians`, and `/auth`.
  - Refined static asset matching strictly to static build output (`/_next/static/`), `/fonts/`, `/icons/`, `/manifest.json`, and `/offline`.

### 2.8 Sensitive Data in Browser Cache & bfcache (SEC-FE-03 - HIGH)

- **Vulnerability:** Protected routes lacked explicit `Cache-Control: no-store` headers. On shared computers (e.g. school computer labs, public internet cafes), clicking the browser "Back" button after logout could render cached student PII, grades, and financial records from bfcache.
- **Fix:**
  - `src/middleware.ts` now identifies sensitive routes (`/dashboard`, `/portal`, `/platform`, `/admissions/status`, `/account`, `/2fa`).
  - Sets `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`, `Pragma: no-cache`, and `Expires: 0`.

### 2.9 IDOR via URL Manipulation in Portal

- **Evaluation:** In `/portal` (`attendance`, `fees`, `results`), the active student is selected via `PortalChildProvider` (`src/lib/portal/portal-child-context.tsx`).
- **Control:** The client only lists children returned by the backend's authenticated `/api/portal/children` endpoint. If an attacker tampers with query parameters or local storage to inject another student ID, all data queries pass through the backend where multi-tenant row-level security (`app.tenant_id`) and composite foreign keys reject unauthorized access with 403 Forbidden.

### 2.10 Secrets & Production Source Maps (SEC-FE-05 - MEDIUM)

- **Bundle Inspection:** Evaluated all `.next/static` output chunks for credentials, database connection strings, and private keys. Only public constants (`NEXT_PUBLIC_`) and localized text exist.
- **Source Maps:** Added `productionBrowserSourceMaps: false` and `poweredByHeader: false` to `frontend/next.config.ts`. Verified that 0 `.map` files are generated in `.next/static`.

### 2.11 Information Leaks in Error Boundaries (SEC-FE-06 - MEDIUM)

- **Vulnerability:** Missing custom `app/error.tsx` and `app/not-found.tsx` allowed unhandled exceptions to surface Next.js default overlays, potentially leaking component names, internal paths, and framework versions.
- **Fix:**
  - Created localized, friendly `src/app/error.tsx` displaying an anonymized Request ID and retry option without printing raw stack traces.
  - Created `src/app/not-found.tsx` with friendly Bangla guidance and safe redirection.

---

## 3. Regression Testing

A comprehensive test suite `frontend/src/tests/security-adversarial.spec.ts` was implemented covering:

1. **Open Redirect Defense:** 6 unit test scenarios verifying rejection of schemes, protocol-relative paths, backslashes, and control characters while preserving valid paths.
2. **CSP Hardening:** Verification that `https://*` wildcard is disallowed, `script-src` prohibits `unsafe-eval`/`unsafe-inline`, and `frame-ancestors 'none'` is present.
3. **Cache-Control Verification:** Verifying `Cache-Control: no-store` on `/dashboard`, `/portal`, `/platform`, and `/admissions/status`.
4. **Service Worker Privacy:** Verifying exclusion of `/uploads`, `/documents`, `/storage`, and `/reports`.
5. **CSRF Generation:** Verifying `csrf_token` cookie with `SameSite=strict`.

### Test Execution Results

```
 ✓ src/tests/csp-security.spec.ts (4 tests)
 ✓ src/tests/security-adversarial.spec.ts (15 tests)
 ✓ src/tests/inactivity-logout.spec.tsx (2 tests)
 ✓ src/tests/i18n-rendering.spec.tsx (7 tests)
 ✓ src/tests/portal-pwa.spec.tsx (6 tests)
 ✓ src/tests/auth-flows.spec.tsx (5 tests)
 ✓ src/tests/staff-screens.spec.tsx (5 tests)
 ✓ src/tests/platform-flows.spec.tsx (8 tests)
 ✓ src/tests/admissions-public.spec.tsx (12 tests)
 ✓ src/tests/auth-storage.spec.ts (1 test)
 ✓ src/tests/password-strength.spec.ts (4 tests)
 ✓ src/app/page.spec.tsx (1 test)
 ✓ src/tests/dangerously-set-inner-html.spec.ts (2 tests)
 ✓ src/tests/route-boundaries.spec.ts (4 tests)

 Test Files  14 passed (14)
      Tests  76 passed (76)
```

---

## 4. Unverified Items & Limitations

Due to the sandboxed local development environment, the following could not be verified in live external production infrastructure:

1. **Third-Party Dependency Audit Network Call:** `pnpm audit` could not establish an external connection to the npm registry from within the offline sandbox. Dependency versions were inspected manually in `package.json` (all modern, minimal dependencies: Next.js 15, React 19, TailwindCSS, Zod).
2. **Physical Multi-Browser Disk Cache Implementation:** While HTTP headers (`Cache-Control: no-store`) are confirmed via automated middleware tests, specific mobile browser quirks (e.g. Safari iOS aggressive bfcache handling) should be re-validated on physical devices during staging QA.
3. **Payment Gateway External Redirect Handshake:** Verification was performed using mock payment return queries; live bKash/Nagad/SSLCommerz iframe and redirect behaviors require backend sandbox environment testing.
