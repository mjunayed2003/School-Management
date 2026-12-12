# Communication Module: Messaging, Complaints & Suggestions, and Visitors Management

## 1. Overview & Architecture

The Communication module suite provides institutional communication channels, stakeholder feedback, and physical campus access control while strictly enforcing student data protection, tenant isolation, and deny-by-default access policies.

It comprises three core sub-domains:

1. **Parent-Teacher Messaging (`backend/src/modules/messaging`)**: Secure, auditable, relationship-derived asynchronous messaging between guardians and teachers/administrators.
2. **Complaints & Suggestions (`backend/src/modules/complaints`)**: Institutional accountability system with SLA-driven routing, internal investigations, and anonymous whistleblower/suggestion intake with zero IP tracking.
3. **Visitors Management (`backend/src/modules/visitors`)**: Campus gate security, pre-registration, automated blacklist defense, visitor badge generation, host notifications, and overstay monitoring.

---

## 2. Parent-Teacher Messaging

### 2.1 Communication Topology & Authorization

- **Derived Authorization**: Messaging is permitted strictly between a guardian and the teachers assigned to their enrolled child (verified dynamically via `GuardiansPublicService`, `StudentsPublicService`, and `TeachersPublicService`).
- **No Arbitrary Recipients**: Arbitrary client-supplied recipients are rejected with `ForbiddenException`.
- **Topological Restrictions**:
  - Guardian-to-Guardian communication is strictly **forbidden**.
  - Student messaging is disabled by default; enabled only if tenant configuration explicitly sets `allowStudentMessaging: true` (e.g. for high school or polytechnic institutions).
  - Guardians can message administrative staff (Principal, Vice Principal, Headmaster) for official inquiries.
- **Block Protection**: Users can block harassing counterparts (`UserBlock`). Active blocks immediately reject further incoming messages with `ForbiddenException`.

### 2.2 Content Security & Abuse Filtering

- **Strict Plain Text**: All HTML tags and scripts are stripped (`/<[^>]*>/g`). Rich HTML is rejected.
- **Bilingual Abuse Filter**: An automated evaluation engine (`scanForAbuse`) scans incoming content against Bangla (Unicode and Banglish transliteration) and English abusive terms, vulgarities, and threats, including common leetspeak substitutions (`@` -> `a`, `$` -> `s`, `0` -> `o`, `!` -> `i`).
- **Moderation Queue**: Messages flagged by the abuse engine (`isAbuseFlagged: true`, `PENDING_REVIEW`) or formally reported by participants are listed via `GET /api/v1/messaging/moderation/queue` with status filtering (`PENDING`, `REVIEWED`, `DISMISSED`, `ACTION_TAKEN`, `ALL`), search, bounded pagination (`limit <= 100`), status summary KPIs, and decrypted reporter/sender context for moderators (`message.moderate`).
- **Moderation Enforcement & Audit**: Reviewing a report (`POST /api/v1/messaging/moderation/reports/:reportId/review`) records an `AuditService` entry in the same transaction, soft-deletes and blocks messages (`MESSAGE_DELETED`), blocks conversations and records `UserBlock` entries (`USER_BLOCKED`), approves cleared messages (`DISMISSED`), and rejects duplicate re-reviews of finalized reports.
- **Dashboard Moderation & Policy UI**: `/dashboard/moderation` is gated by `<Can permission="messaging.moderate">` and provides both the Reported Queue tab and the institutional Safety & Quiet Hours tab (`GET/PUT /api/v1/messaging/config`).
- **Validated Attachments**: Document attachments (PDF, DOCX, XLSX, JPEG, PNG) are validated by content magic bytes and restricted to 10MB. Files are stored in tenant-scoped storage and downloaded via authenticated (`JwtAuthGuard`, `TenantAuthGuard`) 15-minute HMAC-SHA256 signed URLs signed with the configured `JWT_ACCESS_SECRET` (no hardcoded fallback secret).

### 2.3 Quiet Hours & Privacy

- **Quiet Hours**: Configurable per tenant (default: 16:00 UTC to 01:00 UTC, i.e., 10:00 PM to 7:00 AM BST). Messages sent during quiet hours are stored immediately, but push/SMS notifications are held until morning (`notificationHeldUntil`).
- **Notification Safety**: Push/SMS alerts NEVER include message content, sender name, or personal details. Only generic notices are dispatched: `"Smart Campus: You have received a new message on the portal."`
- **Soft Deletion**: Senders can soft-delete messages (`hiddenBySender: true`), which hides the message only in their own view while preserving the recipient's record and legal audit trail.
- **Automated Retention**: Tenant-configured retention window (default 365 days); `cleanupExpiredMessages` hard-purges expired records and attachments.

---

## 3. Complaints & Suggestions

### 3.1 Submission Modes & Whistleblower Protection

- **Authenticated Mode**: Students, guardians, and staff can submit complaints or feedback under their authenticated profile. Non-anonymous `submitterName` and `assignedUserName` are resolved only for authorized `complaint.manage` reviewers.
- **Anonymous Mode**: Whistleblowers or students can submit complaints anonymously (`isAnonymous: true`). No `userId`, role, or IP address is persisted in the database record or audit log.
- **Non-PII Public Tracking**: Anonymous submitters receive an unguessable receipt code (`CMP-` + 16 random hex characters, e.g., `CMP-9A3F18BC204D5E7A`) allowing them to track resolution status on a public portal endpoint without authentication.
- **Internal Investigation Notes & Routing**: Staff with `complaint.manage` can attach internal investigation notes (`ComplaintNote` with `isInternal: true`, recording `User.fullName` rather than raw email PII) and route tickets via `assignedRole` or tenant-validated `assignedUserId` inside `PUT /api/v1/complaints/:id/status`. Internal notes are strictly stripped from submitter views and public tracking endpoints.
- **Inbox Filtering & Summary KPIs**: `GET /api/v1/complaints` returns paginated `{ data, total, meta, summary }` supporting `status`, `category`, `priority`, `type`, and `search` filters; `/dashboard/complaints` gates access with `<Can permission="complaint.manage">`.

### 3.2 SLA Management

- Priority-driven due dates:
  - `URGENT`: 24-hour SLA
  - `HIGH`: 3-day SLA
  - `MEDIUM` / `NORMAL`: 7-day SLA
  - `LOW`: 14-day SLA
- Lifecycle statuses: `OPEN` -> `IN_PROGRESS` -> `RESOLVED` -> `CLOSED`.

---

## 4. Visitors Management

### 4.1 Gate Check-in & Security Blacklist

- **Institutional Blacklist**: Pre-registration and gate check-in dynamically compare visitor name, phone number, and national ID against `VisitorBlacklist`. Any match raises a Security Alert (`BadRequestException`) and records a `DENIED` entry.
- **Sensitive ID Encryption**: National ID, passport, and driving license numbers are encrypted using AES-256-GCM (`FieldEncryptionService.encryptField`). Deterministic blind indexes (`blindIndex`) allow exact-match blacklist queries.
- **Data Masking**: All API responses display masked identifiers (e.g. `******7890`), preventing shoulder-surfing or exposure to unauthorized staff.
- **Printable Visitor Badge**: Gate check-in generates an expiring visitor badge with a cryptographic hash token (`badgeToken`) and end-of-day expiry.
- **Daily Monitoring & Overstay Detection**: Tracks campus occupancy in real-time and alerts on visitors remaining on campus for more than 8 hours without checkout.

---

## 5. Security & Tenancy Rules

| Rule                       | Implementation                                                                                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Multi-Tenancy**          | Every table has `tenant_id NOT NULL`, composite foreign keys `(tenant_id, id)`, forced Row Level Security (RLS) with `current_setting('app.tenant_id', true)::uuid`. |
| **No Direct PrismaClient** | All queries executed strictly inside `TenantDbService.run(tenantId, tx => ...)`.                                                                                     |
| **Deny-by-Default RBAC**   | Secured with `TenantAuthGuard`, `MessagingPermissionGuard`, `ComplaintsPermissionGuard`, and `VisitorsPermissionGuard`.                                              |
| **Admin Snooping Defense** | Administrators and Principals CANNOT read arbitrary private conversations without an active pending `MessageReport`.                                                 |
| **Audit Logging**          | Every creation, state change, and moderation review is recorded in append-only `AuditService` in the same transaction.                                               |
