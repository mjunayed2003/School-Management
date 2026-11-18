# Mobile-First PWA Portal Module (Guardian & Student)

**Location:** `/frontend/src/app/(portal)`, `/frontend/public`, `/frontend/e2e/portal.spec.ts`  
**Stack:** Next.js 15 App Router, React 19, TypeScript strict (`exactOptionalPropertyTypes`), Tailwind CSS v3, Service Worker, Web App Manifest, Playwright, Vitest.

---

## 1. Architectural Overview & PWA Design

The `(portal)` route group is built as an offline-resilient, mobile-first Progressive Web App (PWA) supporting Bangla, English, and Arabic. It serves students and guardians, offering a responsive interface optimized for mobile viewport sizes ($\ge 44\text{px}$ touch targets, bottom navigation bar, and install banner).

```
frontend/
├── public/
│   ├── manifest.json                  (PWA Web App Manifest, standalone display, Bangla metadata)
│   ├── sw.js                          (Privacy-first Service Worker: static assets & /offline only)
│   └── icons/                         (App icons: 192x192, 512x512)
├── src/
│   ├── app/
│   │   ├── offline/page.tsx           (Offline fallback screen with retry connection)
│   │   └── (portal)/
│   │       ├── layout.tsx             (Mobile bottom nav, header children switcher, PWA banner)
│   │       ├── page.tsx               (Portal dashboard, child summary hero, urgent dues, notices)
│   │       ├── attendance/page.tsx    (Monthly calendar with Asia/Dhaka dates & percentage stats)
│   │       ├── fees/
│   │       │   ├── page.tsx           (Dues, online checkout modal with disclosed gateway charge, receipts)
│   │       │   └── payment-return/    (Backend-verified return status; ignores forged URL params)
│   │       │       └── page.tsx
│   │       ├── results/page.tsx       (Exam marks, GPA, subject breakdown, PDF report card download)
│   │       ├── notices/page.tsx       (Announcements board with category filters: exams, holidays, fees)
│   │       ├── profile/page.tsx       (Student/guardian details, cookie-persisted language selector)
│   │       └── sessions/page.tsx      (Active sessions list with IP/device and single/bulk revoke)
│   ├── components/
│   │   └── portal/
│   │       └── pwa-install-banner.tsx (Custom install prompt listening to beforeinstallprompt)
│   ├── lib/
│   │   ├── portal/
│   │   │   └── portal-child-context.tsx (Guardian children switcher & strict child data isolation)
│   │   └── pwa/
│   │       └── pwa-utils.ts           (Service worker registration & complete storage purge on logout)
│   └── tests/
│       └── portal-pwa.spec.tsx        (Vitest unit & integration tests for portal & PWA security)
└── e2e/
    └── portal.spec.ts                 (Playwright E2E security & accessibility test suite)
```

---

## 2. Privacy & Security Architecture

### 2.1 Static-Only Service Worker Caching (Zero PII Cache)

- **Strict Fetch Filtering (`public/sw.js`)**:
  - The service worker strictly checks `url.pathname.startsWith('/api')`, `url.pathname.includes('/auth')`, and `event.request.method !== 'GET'`.
  - Under NO circumstances are API responses, student records, fee statements, or authentication cookies intercepted or cached.
  - The cache (`smart-campus-static-v1`) only stores `.js`, `.css`, fonts, icons, `/manifest.json`, and the static `/offline` page.
- **No Personal Data in Web Storage**:
  - `localStorage` and `sessionStorage` contain zero auth tokens, credentials, or student PII.
  - Auth tokens live exclusively in HTTP-only, Secure, SameSite cookies.
- **Complete Storage & Cache Purge on Logout**:
  - `clearClientCachesAndStorage()` executes during logout:
    1. Iterates and deletes all `CacheStorage` instances (`caches.delete()`).
    2. Wipes `localStorage.clear()` and `sessionStorage.clear()`.
    3. Unregisters all active service worker registrations (`registration.unregister()`).

### 2.2 Children Switcher & Cross-Child Data Isolation

- Guardians with multiple children have an active child switcher (`usePortalChild`).
- Switching children (`setActiveChildId`) re-scopes all views (Dashboard, Attendance, Fees, Results) exclusively to the selected child ID.
- Students are strictly locked to their single authenticated profile.

### 2.3 Payment Return UX & Anti-Forgery Defense

- **Zero URL Parameter Trust**:
  - When payment gateways redirect the user back to `/portal/fees/payment-return?reference=REF-123&status=SUCCESS&amount=999999`, the client **NEVER** trusts `status=SUCCESS` from query params.
  - The component reads only the transaction `reference` and executes a server-to-server query to the backend:
    `GET /api/v1/payments/verify?reference=...`
  - The UI displays `PAID` or `FAILED` strictly based on the backend's cryptographic signature verification, defeating URL tampering attacks.
- **Upfront Surcharge Disclosure**:
  - The checkout modal explicitly displays the base fee, the payment gateway convenience fee (bKash 1.5%, Nagad 1.2%, SSLCommerz 2.0%), and the net total before redirecting.

---

## 3. Automated Test Coverage

1. **Playwright E2E (`frontend/e2e/portal.spec.ts`)**:
   - `1. Guardian sees only linked children and switching child scopes data strictly`
   - `2. Service Worker Cache contains ONLY static assets and NEVER API or personal data`
   - `3. Logout clears all CacheStorage, Service Workers, and Web Storage`
   - `4. Offline Fallback Page works when network fails`
   - `5. Payment Return Page strictly ignores forged URL parameters and queries backend verification`
   - `6. PWA Accessibility & Mobile Touch Targets (minimum 44px tap targets)`

2. **Vitest Unit & Integration (`frontend/src/tests/portal-pwa.spec.tsx`)**:
   - Children switcher isolation and student single-profile lockdown.
   - Forged query parameter defense in payment return screen.
   - Offline fallback page rendering.
   - CacheStorage and storage wipe on logout.
