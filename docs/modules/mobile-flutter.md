# Smart Campus Mobile App (`mobile/`) — Flutter / Dart (Android First, iOS Ready)

## 1. Overview

The `mobile/` workspace contains the native cross-platform Flutter/Dart mobile application for the Smart Campus Management Platform, designed **Android-first** for Bangladeshi KG, School, Madrasa, College, and Polytechnic institutions while remaining **100% iOS-compatible** from Day 1.

- **Application ID / Bundle ID:** `com.softdhara.smart_campus_mobile`
- **Flutter SDK:** `3.50.4` (stable), Dart `3.14.4`
- **Localization:** First-class **Bangla (`bn_BD`, bundled `NotoSansBengali`)** and **English (`en_US`)**
- **Money & Timezone:** Integer minor units (`int` poisha, zero floating-point arithmetic) formatted with South Asian grouping (`৳`) and `Asia/Dhaka` (`UTC+06:00`) display conversion.

---

## 2. Backend Mobile Integration

### Opt-In Mobile Bearer Auth Mode (`backend/src/modules/auth/auth.controller.ts`)

Web browser sessions remain strictly `httpOnly` cookie-only. Native mobile clients send:

- `X-Client-Type: mobile`
- `X-Tenant-Slug: <slug>` (pre-login institution selection validated against `^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$`)

When `X-Client-Type: mobile` is set, `POST /api/v1/auth/login`, `POST /api/v1/auth/demo-login`, `POST /api/v1/auth/2fa/verify`, `POST /api/v1/auth/2fa/confirm`, and `POST /api/v1/auth/refresh` return:

```json
{
  "success": true,
  "user": { "...": "..." },
  "tokens": {
    "accessToken": "...",
    "refreshToken": "...",
    "tokenType": "Bearer",
    "expiresIn": 86400
  }
}
```

without setting browser cookies. Post-authentication tenant isolation continues to derive `tenant_id` **exclusively** from the verified JWT payload (`JwtAuthGuard` + `TenantAuthGuard` + PostgreSQL RLS).

---

## 3. Architecture & Directory Structure

```text
mobile/
├── android/                  # Android config (minSdk 23, usesCleartextTraffic=false in release)
├── ios/                      # iOS config (Camera, FaceID, PhotoLibrary usage descriptions)
├── assets/fonts/             # Bundled NotoSansBengali-Regular.ttf
├── lib/
│   ├── main.dart
│   ├── app.dart              # Material 3 dynamic tenant branding + l10n + InactivityGuard
│   ├── core/
│   │   ├── config/           # AppConfig (--dart-define API_BASE_URL, domains)
│   │   ├── l10n/             # AppStrings (bn, en, ar RTL) & localeProvider
│   │   ├── network/          # ApiClient (Dio) + single-flight 401 MobileAuthInterceptor
│   │   ├── realtime/         # Socket.IO live notification client (/api/v1/socket.io)
│   │   ├── router/           # GoRouter + RouteAccessPolicy (deny-by-default & role boundaries)
│   │   ├── security/         # 15-minute InactivityGuard (pointer + lifecycle resume)
│   │   ├── storage/          # HardwareSecureTokenStorage (Keystore / Keychain)
│   │   ├── tenancy/          # TenantNotifier (/tenants/by-subdomain/:slug + /branding/public)
│   │   └── utils/            # MoneyFormatter (int poisha), DhakaTime (UTC+6), LogSanitizer
│   └── features/
│       ├── school_picker/    # Institution slug lookup & Demo Sandbox entry
│       ├── auth/             # Login, TOTP 2FA verification, Active Sessions, Branch Switching
│       ├── shell/            # Web-matched AppShell (Branch pill, BN/EN toggle, Bell, Profile avatar, Suspended banner, Scrollable Bottom Nav + Grouped Drawer)
│       ├── home/             # Full web-matched Dashboard (`dashboard_state.dart` + `widgets/dashboard_widgets.dart`): Banner, Role KPIs, Attendance Overview (Today/Month + 5-status breakdown), Dual Donut & 8-bar Analytics, Core/Teacher Modules, Notices, Security Footer
│       ├── dashboard/        # Unified `/dashboard/*` live workspace screens (`dashboard_catalog.dart`, `dashboard_module_screen.dart`)
│       ├── attendance/       # Teacher 1-tap bulk roll-call + Student/Guardian calendar + QR Scanner
│       ├── fees/             # Due invoices (integer poisha)
│       ├── notices/          # Live notifications feed + Institution noticeboard
│       ├── results/          # Exam results list
│       └── profile/          # Language switcher (bn/en), sessions, secure logout
└── test/                     # Unit, negative security, cache isolation, interceptor, router, and widget tests
```

---

## 3.1 Event-Driven In-Memory API Caching (`core/network/api_client.dart`)

To prevent redundant API calls when navigating across bottom-bar modules, switching sub-tabs, or revisiting `/home`:

- **Load-Once, Persist-Until-Invalidated (RAM Heap Only):** Safe `GET` responses are cached in Dart heap memory (scoped by `tenantId|userId|activeBranchId|role`, bounded LRU max 300 entries, **never persisted to disk**). Revisiting any screen renders cached data immediately via `peekCachedJson` + `dashboardProvider` with **zero duplicate HTTP calls**.
- **In-Flight GET Deduplication:** Concurrent identical `GET` requests share one `Future` so only a single HTTP call reaches the backend.
- **Automatic Invalidation on New Data:**
  - Any `POST` / `PUT` / `PATCH` / `DELETE` automatically invalidates the mutated module and dependent modules (e.g., `students` -> `fee-structure, certificates, admissions, attendance`; `attendance` -> `attendance, hr`; `notices` -> `notifications`).
  - Incoming Socket.IO `notification:new` events automatically invalidate the affected category's cache (`/notifications/realtime/feed`, `/notices`, `/attendance`, `/finance`, `/exams`, `/hr`).
  - Explicit pull-to-refresh or tapping **Refresh** passes `forceRefresh: true`.
  - Switching tenant, switching branch (`POST /branches/switch`), logging out, or 401 session expiry wipes the entire cache immediately to prevent cross-tenant or cross-branch data leakage.
- **Sensitive Routes Excluded:** `/auth/*`, `/sessions`, `/audit`, `/public/*`, `/pdf`, `/download`, `/export`, `/reveal`, `pii`, `qr-token`, `reasonCode=`, `/discipline/*`, `/health-records`, `/health/students/*`, `/counseling`, and `/form-fillup/board-registrations/*` are **never** cached.

---

## 4. Security Controls

1. **Encrypted Token Storage Only:** Access/refresh tokens are stored strictly in Android Keystore (`EncryptedSharedPreferences`) / iOS Keychain via `flutter_secure_storage`. Zero student PII, health data, or passwords are persisted on disk.
2. **Single-Flight Refresh Mutex:** `MobileAuthInterceptor` queues concurrent `401` responses behind one `Completer` so rotating refresh tokens are never replayed concurrently. Failed refreshes wipe storage and force logout.
3. **15-Minute Inactivity Auto-Logout:** `InactivityGuard` tracks pointer interactions and app background/resume duration.
4. **Deny-By-Default Routing & Role Guards:** `RouteAccessPolicy` blocks unauthenticated, unselected-tenant, 2FA-pending, and non-staff access to teacher-only routes (`/qr-scan`).
5. **Transport & Backup Hardening:** Release `AndroidManifest.xml` enforces `usesCleartextTraffic="false"`, `allowBackup="false"`, and `fullBackupContent="false"`. Cleartext localhost (`127.0.0.1:4000` for `adb reverse`) is permitted **only** in `android/app/src/debug/AndroidManifest.xml`.
6. **Log Redaction:** `LogSanitizer` strips passwords, JWTs, refresh tokens, NIDs, and phone numbers.

---

## 5. Dependencies Added (and Why)

| Package                  | Purpose                                                                   |
| :----------------------- | :------------------------------------------------------------------------ |
| `material_ui`            | Flutter 3.50+ Material 3 UI library & localization delegates              |
| `flutter_riverpod`       | Compile-safe reactive state management with clean logout reset            |
| `go_router`              | Declarative auth/role/tenant guarded navigation & deep links              |
| `dio`                    | HTTP client with queued single-flight 401 refresh interceptor             |
| `flutter_secure_storage` | Hardware-backed encrypted token storage (Android Keystore / iOS Keychain) |
| `socket_io_client`       | Real-time notifications over backend `/api/v1/socket.io`                  |
| `mobile_scanner`         | Cross-platform (MLKit + AVFoundation) QR / Student ID attendance scanner  |
| `url_launcher`           | Opening external links/receipts in system browser/custom tabs             |
| `intl`                   | Internationalization support (`bn_BD`, `en_US`, `ar_SA`)                  |
| `uuid`                   | Per-request `X-Request-Id` correlation headers                            |

---

## 6. Running on a Real Android Phone (USB Debugging)

```bash
# 1. Start backend locally (port 4000)
pnpm --filter @smart-campus/backend dev

# 2. Connect Android phone via USB (USB Debugging ON) and forward port 4000
adb reverse tcp:4000 tcp:4000
flutter devices

# 3. Run the Flutter app on the connected phone
cd mobile
flutter run

# 4. Production Android App Bundle (.aab) build (HTTPS API)
flutter build appbundle --release --obfuscate --split-debug-info=build/symbols \
  --dart-define=API_BASE_URL=https://api.softdhara.com/api/v1 \
  --dart-define=TENANT_BASE_DOMAIN=softdhara.com
```

## Performance Optimizations (Refresh Latency)

- **RAM-Cached Secure Token Storage (`HardwareSecureTokenStorage`):** Keeps `accessToken`, `refreshToken`, `tenantSlug`, and `localeCode` in process-local RAM with in-flight read deduplication so concurrent HTTP requests do not serialize behind Android Keystore / `EncryptedSharedPreferences` platform channel reads. Cache entries are immediately updated/wiped on token rotation, logout (`clearTokens`), or `clearAll`.
- **Single-Request Dashboard Refresh (`DashboardNotifier`):** Loads and refreshes the dashboard via `GET /api/v1/reporting/dashboard-overview` (1 request instead of 11), hydrating KPIs, sections, branches, recent notices, attendance overview, and realtime notification feed together, with automatic fallback to legacy endpoints if an older backend is encountered.
- **Staff Daily List Quick-Mark (`AttendanceCalendarScreen`):** Principal-only **Calendar View | Daily List (Quick Mark)** toggle on Teachers, Accountants, and Librarians tabs for instant 1-tap `Present` / `Absent` / `Late` / `Leave` / `Half Day` updates (`POST /attendance/staff`) and **Mark All Present** (`POST /attendance/staff/bulk`) when biometric devices are offline.
