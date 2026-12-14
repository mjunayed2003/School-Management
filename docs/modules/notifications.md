# Notifications Module: Multi-Tenant SMS & Email Engine

## 1. Overview & Architecture

The **Notifications** module (`backend/src/modules/notifications`) provides a hardened, multi-tenant SMS and email notification engine specifically designed for Bangladeshi educational institutions. It handles mission-critical alerts including admissions notifications, attendance alerts, fee collection reminders, OTP verifications, and general institutional broadcasts.

In strict compliance with `AGENTS.md`:

1. **Multi-Tenancy & Forced RLS**: All notification records (`sms_wallets`, `sms_wallet_ledger`, `notification_templates`, `notification_logs`, `notification_opt_outs`) are tenant-scoped with `tenant_id NOT NULL`, composite foreign keys `(tenant_id, id)`, and PostgreSQL Row-Level Security enabled and forced (`FORCE ROW LEVEL SECURITY`). Missing `app.tenant_id` yields zero rows.
2. **Prepaid Wallet Architecture**: SMS dispatch is strictly prepaid. Credits are tracked as integer minor units (`balance_poisha`), never floating-point numbers. Deductions are atomic, preventing race-condition overdrawing or negative balances.
3. **Provider Adapter Pattern**: Abstract interfaces for SMS and Email gateways decouple the core business logic from specific vendors. A `FakeSmsProvider` and `FakeEmailProvider` are used in local development and testing. Real vendor credentials are categorically rejected when `NODE_ENV === 'development'`.
4. **Bangla & Arabic Typography**: First-class handling of Unicode (Bangla and Arabic) vs standard GSM-7 text with accurate SMS segment calculation (GSM-7: 160/153 vs UCS-2: 70/67 characters per segment) and upfront cost estimation.
5. **Robust Queueing & Idempotency**: Powered by BullMQ and Redis with exponential backoff retries, dead-letter queue (DLQ), and message-level idempotency keys to guarantee that network hiccups never cause double-dispatch or double-billing.
6. **Abuse Protection & Anti SMS-Pumping**: Comprehensive defenses against SMS toll fraud / pumping on OTP endpoints, recipient flood limits, daily tenant caps, emergency number blocking, and blind-indexed opt-out list suppression.
7. **Strict PII Encryption**: Recipient phone numbers and email addresses are encrypted at the application level using AES-256-GCM, with HMAC-SHA256 blind indexing for exact-match deduplication and rate-limiting lookups.

---

## 2. Architecture & Data Flow

```
                      ┌────────────────────────────────────────┐
                      │    Domain Modules (Admissions, etc.)   │
                      └──────────────────┬─────────────────────┘
                                         │
             Calls NotificationsPublicApi OR Emits NotificationRequestedEvent
                                         │
                                         ▼
                      ┌────────────────────────────────────────┐
                      │          NotificationsService          │
                      │ ────────────────────────────────────── │
                      │  • Recipient E.164 normalization       │
                      │  • Number classification & blocklist   │
                      │  • Abuse & anti-pumping rate check     │
                      │  • Opt-out suppression check           │
                      │  • Dynamic template rendering          │
                      │  • Segment & cost calculation          │
                      │  • Atomic wallet balance pre-check     │
                      └──────────────────┬─────────────────────┘
                                         │
                                   Enqueues Job
                                         │
                                         ▼
                      ┌────────────────────────────────────────┐
                      │        BullMQ Dispatch Queue           │
                      └──────────────────┬─────────────────────┘
                                         │
                               Worker Processes Job
                                         │
                   ┌─────────────────────┴─────────────────────┐
                   ▼                                           ▼
       ┌───────────────────────┐                   ┌───────────────────────┐
       │   Atomic SMS Wallet   │                   │   Provider Adapter    │
       │   Deduction (Poisha)  │                   │ (Fake / BD Gateway)   │
       │ • Append-Only Ledger  │                   │ • Masking/Non-Masking │
       └───────────────────────┘                   └───────────────────────┘
```

---

## 3. Database Schema & Multi-Tenancy

Every table includes `tenant_id NOT NULL`, composite primary or unique constraints `(tenant_id, id)`, and forced RLS with `USING (tenant_id = current_setting('app.tenant_id', true)::uuid)`:

### Tables

1. **`sms_wallets`**:
   - `id`, `tenant_id` (unique per tenant).
   - `balance_poisha` (integer, default 0, check `balance_poisha >= 0`).
   - `currency` (default `'BDT'`).
   - `is_active` (boolean).
2. **`sms_wallet_ledger`**:
   - Append-only transactional audit trail.
   - `entry_type`: `'TOPUP'`, `'USAGE_DEBIT'`, `'REFUND'`, `'ADJUSTMENT'`.
   - `amount_poisha`, `balance_before`, `balance_after`.
   - `reference_id` (notification log ID or payment reference).
   - `notes`, `created_at`.
3. **`notification_templates`**:
   - `code` (e.g., `'ADMISSION_SUBMITTED'`, `'STUDENT_ABSENT'`), `language` (`'bn'`, `'en'`, `'ar'`).
   - `version` (auto-incrementing version per code and language).
   - `title`, `body`.
   - `allowed_variables` (JSON array of whitelisted placeholders).
   - `is_active`.
4. **`notification_logs`**:
   - Records every dispatched message, channel (`'SMS'`, `'EMAIL'`), recipient ciphertext & blind index, segment count, cost in poisha, dispatch status (`'QUEUED'`, `'SENT'`, `'FAILED'`, `'DELIVERED'`, `'OPTED_OUT'`), gateway message ID, and delivery error details.
5. **`notification_opt_outs`**:
   - Recipient ciphertext, recipient blind index, channel, reason, and active status.

---

## 4. SMS Segment Calculation & Unicode Engine

Bangladeshi SMS gateways charge per SMS segment based on international telecommunication standards:

### Character Encoding Detection

- **GSM 7-bit Default Alphabet**: Standard ASCII characters, basic punctuation, digits, and GSM extension characters (e.g., `|`, `^`, `{`, `}`, `~`, `€`).
- **UCS-2 (16-bit Unicode)**: Activated immediately if the message contains any character outside the GSM 7-bit character set (including Bangla script `[\u0980-\u09FF]` or Arabic script `[\u0600-\u06FF]`).

### Segment Boundaries

| Encoding                    | Single Message Limit | Multipart Segment Limit  | User Data Header (UDH) |
| --------------------------- | -------------------- | ------------------------ | ---------------------- |
| **GSM-7**                   | 160 characters       | 153 characters / segment | 7 octets per segment   |
| **UCS-2 (Bangla / Arabic)** | 70 characters        | 67 characters / segment  | 6 octets per segment   |

### Cost Calculation Formula

$$\text{Total Cost (poisha)} = \text{Segments} \times \text{Rate Per Segment (poisha)}$$

Default rates are configurable via environment variables (`SMS_MASKING_RATE_POISHA`, default: 45 poisha; `SMS_NON_MASKING_RATE_POISHA`, default: 25 poisha).

---

## 5. Atomic Prepaid Wallet & Ledger

To prevent race conditions, double-spending, and negative wallet balances under high concurrent loads:

### Concurrency-Safe Deduction

Wallet deduction uses an atomic database condition inside a transactional unit:

```sql
UPDATE sms_wallets
SET balance_poisha = balance_poisha - :costPoisha, updated_at = NOW()
WHERE tenant_id = :tenantId AND balance_poisha >= :costPoisha;
```

If the balance is insufficient, zero rows are affected and an `InsufficientBalanceException` is thrown before any network call or gateway request is initiated.

### Append-Only Ledger

Every balance alteration writes an immutable record to `sms_wallet_ledger`:

- `TOPUP`: Credited when an admin purchases SMS credits.
- `USAGE_DEBIT`: Debited when an SMS message is dispatched.
- `REFUND`: Credited back to the wallet if the gateway permanently rejects the message or queue DLQ triggers.
- `ADJUSTMENT`: Reconciled by authorized super-admins with a mandatory audit reason.

Cross-tenant wallet access is cryptographically and architecturally prevented via TenantDb transactions setting `app.tenant_id`.

---

## 6. Template Engine & Security Hardening

The template engine (`NotificationTemplateService`) renders dynamic notifications while neutralizing injection and prototype pollution vulnerabilities:

1. **Strict Variable Whitelisting**: Every template specifies an immutable `allowed_variables` array. If an unwhitelisted variable is provided in the render payload, rendering fails with `400 Bad Request`.
2. **Missing Variable Protection**: All variables declared inside `{{variable}}` must be explicitly provided. Unresolved variables reject rendering.
3. **Prototype Pollution Defense**: Variable keys are checked against dangerous prototype properties (`__proto__`, `constructor`, `prototype`).
4. **No Code Execution**: Uses regex-based literal text replacement (`String(val)`), eliminating any possibility of SSTI (Server-Side Template Injection) or arbitrary JavaScript execution.
5. **Template Versioning**: Updating a template increments its version number; historical logs retain links to the exact version used for dispatch.

---

## 7. Abuse Protection & Anti SMS-Pumping

SMS endpoints—particularly public-facing OTP and status inquiry endpoints—are high-value targets for SMS toll fraud (SMS-pumping):

1. **Anti SMS-Pumping on OTP**:
   - Strict rate limits: Maximum 3 OTP requests per phone number within a rolling 10-minute window.
   - Enforced in-memory and via distributed Redis counters.
2. **Recipient Flood Protection**:
   - Maximum 10 messages per hour to any single recipient across a tenant.
3. **Daily Tenant Budget Caps**:
   - Maximum 5,000 SMS dispatches per calendar day per tenant (configurable per plan).
4. **Phone Number Sanitization & Filtering**:
   - Normalizes all local numbers (`017...`, `88017...`) into standard E.164 (`+88017...`).
   - Rejects invalid prefixes (only valid Bangladeshi mobile operators: `013`, `014`, `015`, `016`, `017`, `018`, `019`).
   - Automatically blocks emergency and shortcode numbers (`999`, `16XXX`, `10X`, `333`) to prevent accidental spoofing.
   - Rejects international/foreign numbers unless explicitly enabled on the tenant's plan.
5. **Opt-Out Suppression**:
   - Recipients who request opt-out are recorded in `notification_opt_outs` using blind-indexed hashes.
   - Dispatches to opted-out recipients are immediately suppressed as `OPTED_OUT` without debiting the wallet.

---

## 8. Queueing, Retries & Delivery Webhook Callbacks

1. **BullMQ Worker Queue**:
   - Dispatches are offloaded to Redis-backed queues, keeping API responses sub-100ms.
   - Exponential backoff: Initial delay 2s, up to 3 retries.
   - Dead-Letter Queue (DLQ): If all retries fail, the job is moved to DLQ, the notification log marked `FAILED`, and the pre-deducted cost is automatically refunded to the tenant's wallet.
2. **Idempotency Protection**:
   - Each dispatch generates a unique `idempotencyKey` (`tenantId:recipientBlindIndex:messageHash`).
   - Retried jobs check the key; duplicate runs within a 24-hour window return the existing result and prevent duplicate billing or delivery.
3. **Delivery Webhook Signature Verification**:
   - Gateway delivery receipts are received at `/api/v1/notifications/callback`.
   - Requires an `X-Signature` header computed using HMAC-SHA256 over `messageId:status:recipient` with the tenant's webhook secret.
   - Unsigned or mismatched signatures are rejected with `401 Unauthorized`.

---

## 9. RBAC & Permissions

| Permission          | Role Assignment              | Description                                                          |
| ------------------- | ---------------------------- | -------------------------------------------------------------------- |
| `notification.send` | Admin, Teacher, Office Staff | Send individual or bulk SMS/Email notifications, test templates      |
| `notification.read` | Admin, Accountant, Viewer    | View notification logs, delivery reports, and wallet balance         |
| `wallet.manage`     | Admin, Accountant            | Top-up SMS wallet, view balance ledger, configure low-balance alerts |

---

## 10. Public API for Other Modules

Other domain modules (e.g. `admissions`, `fees`, `attendance`) must interact with notifications exclusively through `NotificationsPublicApi` or the NestJS event bus:

```typescript
// Via Public API
await this.notificationsPublicApi.sendSms(tenantId, {
  recipient: '01711223344',
  message: 'Your admission application has been approved.',
  templateCode: 'ADMISSION_APPROVED',
  templateVariables: { applicantName: 'Rahim' },
});

// Via Event Bus
this.eventEmitter.emit(
  'notification.requested',
  new NotificationRequestedEvent({
    tenantId,
    channel: 'SMS',
    recipient: '01711223344',
    message: 'Payment received.',
  }),
);
```

No external module may import `SmsProvider`, `SmsWalletService`, or direct Prisma tables from the notifications module.

---

## Real-Time Socket.IO & Browser Web Push Notifications

- **Core Gateway (`backend/src/core/realtime/`):**
  - `RealtimeNotificationsService` attaches a `socket.io` server to NestJS's HTTP server at `/api/v1/socket.io` (skipped in unit tests and `VERCEL` serverless runtimes).
  - Handshake verifies the JWT from the `access_token` httpOnly cookie, `auth.token`, or `Authorization: Bearer` header, rejects missing/invalid/partial-2FA tokens, and joins only server-derived rooms (`tenant:<tenantId>`, `tenant:<tenantId>:user:<userId>`, `tenant:<tenantId>:role:<role>`).
  - `WebPushService` delivers standards-compliant VAPID Web Push payloads (`web-push`) when `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are configured in `.env`, enforces HTTPS-only subscription endpoints, caps subscriptions to 5 devices per user, and automatically removes stale `404`/`410` endpoints.
- **Authenticated User Endpoints (`RealtimeNotificationsController`):**
  - `GET /api/v1/notifications/realtime/feed` — Fetch tenant-isolated live feed, unread count, and optional `vapidPublicKey`.
  - `POST /api/v1/notifications/realtime/read` — Mark one or all notifications read for the current user.
  - `POST /api/v1/notifications/push/subscribe` — Register an HTTPS browser `PushSubscription`.
  - `DELETE /api/v1/notifications/push/unsubscribe` — Remove a browser `PushSubscription`.
  - `POST /api/v1/notifications/realtime/test` — Trigger a self-targeted live Socket.IO + Push test alert.
- **Event Triggers:**
  - Staff attendance (`markStaffAttendance`, `bulkMarkStaffAttendance`, `grantStaffLeaveRange`, `swapStaffDay`) emits live notifications to the affected staff user.
  - Student attendance (`markStudentSingleDay`, `grantStudentLeaveRange`, `swapStudentDay`) emits live notifications to the student and linked guardians.
  - Notices (`createNotice` / `approveNotice` when published immediately) broadcasts to targeted users or the tenant room.

---

## Manual SMS Top-up Requests & Super Admin Approval

To allow Bangladeshi institutions to recharge their prepaid SMS wallet via bKash, Nagad, Rocket, or Bank Transfer without requiring an immediate automated payment gateway integration, the module implements a two-step manual approval workflow:

1. **Database Table (`sms_topup_requests`)**:
   - Tenant-owned table (`tenant_id NOT NULL`, composite unique `(tenant_id, id)`), with `ENABLE` and `FORCE ROW LEVEL SECURITY`.
   - RLS policy grants visibility strictly when `app.is_platform = 'true'` (set only inside `TenantDbService.runPlatform()`) OR `tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid` (missing context returns zero rows).
   - Partial unique index on `(payment_method, transaction_id) WHERE status IN ('PENDING', 'APPROVED')` prevents duplicate/replayed `TrxID` submission across tenants while still permitting corrected resubmission if a request was `REJECTED`.
   - Optional `sender_number_enc` is encrypted at the application layer with AES-256-GCM (`FieldEncryptionService`), masked in tenant responses and audit logs, and decrypted only for authenticated Super Admins with 2FA.
   - Optional payment screenshot (`proof_storage_key`, `proof_mime_type`, `proof_size_bytes`) is compressed client-side (`compressFileForUpload`) and re-validated/compressed server-side via Sharp (`FileOptimizerService`: magic-byte check, EXIF/GPS strip, WebP output, max 1600px, max 5 MB) before uploading to Cloudflare R2 under tenant-scoped random UUID keys (`<tenantId>/sms-topup-proofs/<uuid>.webp`). Orphaned R2 files are deleted if DB creation fails.
   - Least-privilege `app_runtime` grants: `SELECT, INSERT, UPDATE` only (no `DELETE`).

2. **Direct Top-up Lockdown**:
   - `POST /api/v1/notifications/wallet/topup` is restricted strictly to platform `SUPER_ADMIN` (`userType === 'super_admin'`). Tenant admins and accountants can no longer credit their own wallets directly.

3. **Tenant Endpoints (`NotificationsController`, requires `wallet.manage`)**:
   - `POST /api/v1/notifications/wallet/topup-requests` — Rate-limited (`10/min`). Validates strict allowlist schema (`amountPoisha` between 1,000 and 50,000,000, `paymentMethod`, `transactionId`, optional `senderNumber`, `paymentProofBase64`, & `note`), checks platform-wide active TrxID uniqueness, uploads compressed WebP screenshot to Cloudflare R2, creates a `PENDING` request, and records `SMS_TOPUP_REQUEST_SUBMITTED` audit log.
   - `GET /api/v1/notifications/wallet/topup-requests` — Paginated (max 50/page) list of the institution's requests with masked sender numbers and Super Admin review status.
   - `GET /api/v1/notifications/wallet/topup-requests/:id/proof` (and `/proof/file` fallback) — Returns a short-lived (300s) Cloudflare R2 signed read URL strictly scoped to the requesting tenant.

4. **Super Admin Endpoints (`PlatformSmsTopupController`, guarded by `PlatformCorsGuard` + `SuperAdminGuard` + 2FA)**:
   - `GET /api/v1/platform/sms-topup-requests` — Paginated cross-tenant queue with status/method filters, search by TrxID or institution name/subdomain, and summary counts (`pendingCount`, `approvedCount`, `rejectedCount`, `pendingAmountPoisha`).
   - `GET /api/v1/platform/sms-topup-requests/:id/proof` (and `/proof/file` fallback) — Returns a short-lived (300s) Cloudflare R2 signed read URL so Super Admin can visually inspect the payment screenshot before approving.
   - `POST /api/v1/platform/sms-topup-requests/:id/approve` — Executes a single atomic tenant-scoped transaction (`tenantDb.run(req.tenantId, ...)`): conditionally updates `status = 'APPROVED'` (`WHERE status = 'PENDING'`), credits `sms_wallets` and writes `sms_wallet_ledger` via `SmsWalletService.topupWallet(..., tx)` with deterministic `idempotencyKey = sms_topup_req:<requestId>`, and records `SMS_TOPUP_REQUEST_APPROVED` audit log. Prevents double-credit under concurrent requests.
   - `POST /api/v1/platform/sms-topup-requests/:id/reject` — Requires `reviewNote` (min 3 chars), atomically marks `REJECTED`, writes `SMS_TOPUP_REQUEST_REJECTED` audit log, and never modifies `sms_wallets`.
