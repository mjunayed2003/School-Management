# Notices & Events Calendar Module

## 1. Overview & Architectural Principles

The Notices & Events Calendar subsystem provides centralized institutional communication, public information dissemination, and academic scheduling across Bangladeshi educational institutions (KG, school, madrasa, college, polytechnic). The subsystem consists of two cooperating modules adhering strictly to `AGENTS.md`:

1. **Notices & Announcements Subsystem (`backend/src/modules/notices`)**:
   - Manages official institutional notices, administrative memos, exam notifications, and emergency circulars.
   - Enforces **audience targeting**: broadcasts can be scoped to `ALL`, specific roles (`ROLE`), academic levels (`LEVEL`), class sections (`SECTION`), or specific users (`INDIVIDUAL`).
   - Supports limited rich text through a **strict allowlist HTML sanitizer**; raw or unsafe HTML (scripts, iframes, styles, inline event handlers, `javascript:` protocols) is completely excised.
   - Enforces publication lifecycle and scheduling: `DRAFT`, `PENDING_APPROVAL`, `PUBLISHED`, `ARCHIVED`, `REJECTED`. Scheduled notices are quarantined and invisible to out-of-scope viewers until the publication timestamp arrives.
   - Post-publication content edits are **versioned and audited** in an immutable `NoticeVersion` snapshot table.
   - Optional read receipts: when enabled, tracking records the reader's identity, timestamp, and metadata.
   - SMS and Push integration via `NotificationsPublicService` with real-time wallet cost estimation shown prior to dispatch.
   - Public notice board: unauthenticated public endpoint (`GET /api/v1/notices/public`) that strictly filters for published, non-expired notices marked `isPublic: true`.

2. **Events Calendar & iCal Feed Subsystem (`backend/src/modules/events-calendar`)**:
   - Manages institutional schedules: academic calendar milestones, government and institutional holidays, exam periods, parent-teacher meetings, sports, and cultural events.
   - Holiday synchronization: holidays can automatically mirror to the `AttendanceHoliday` table for attendance calculations.
   - Audience targeting: calendar events respect the same role, level, section, and individual audience scoping rules as notices.
   - Event RSVP: supports mandatory or optional RSVP tracking (`ATTENDING`, `DECLINED`, `MAYBE`) with an enforceable **capacity ceiling** (`maxAttendees`).
   - Bilingual & Hijri dates: supports gregorian date storage in UTC, Asia/Dhaka formatting, and dynamic tabular Hijri calendar representations (`I18nService.gregorianToHijri`) for madrasas.
   - Unguessable, revocable **iCal feed subscription**: generates RFC 5545 standard `.ics` feeds for subscription in external calendar applications (Google Calendar, Apple Calendar, Outlook) using a 64-character high-entropy token encoding tenant-safe scope and instant revocation.

---

## 2. Permissions Matrix

| Permission       | Description                                                                                                   | Allowed Roles                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `notice.read`    | View published notices matching the user's targeted audience, download attachments, acknowledge read receipts | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `VICE_PRINCIPAL`, `HEADMASTER`, `ADMIN`, `TEACHER`, `STAFF`, `ACCOUNTANT`, `STUDENT`, `GUARDIAN` |
| `notice.publish` | Create notices, upload attachments, edit owned notices, schedule publications, trigger SMS broadcasts         | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `VICE_PRINCIPAL`, `HEADMASTER`, `ADMIN`, `TEACHER`, `STAFF`                                      |
| `notice.approve` | Review, approve, or reject pending notice drafts submitted by staff                                           | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `VICE_PRINCIPAL`, `HEADMASTER`, `ADMIN`                                                          |
| `event.read`     | View calendar events within targeted audience, submit RSVPs, generate/revoke personal iCal token              | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `VICE_PRINCIPAL`, `HEADMASTER`, `ADMIN`, `TEACHER`, `STAFF`, `ACCOUNTANT`, `STUDENT`, `GUARDIAN` |
| `event.manage`   | Create, update, soft-delete calendar events, configure RSVPs, synchronize holidays                            | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `VICE_PRINCIPAL`, `HEADMASTER`, `ADMIN`, `STAFF`                                                 |

---

## 3. Database Schema & Tables

All tables are multi-tenant with `tenant_id NOT NULL`, forced PostgreSQL Row Level Security (RLS), composite foreign keys `(tenant_id, ...)`, and explicit DML grants to `app_runtime`:

### 3.1 `notices`

Stores the canonical notice record and audience settings.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `title` (VARCHAR 200, indexed)
- `body` (TEXT, sanitized)
- `is_rich_text` (BOOLEAN, default false)
- `target_type` (VARCHAR 30: `ALL`, `ROLE`, `LEVEL`, `SECTION`, `INDIVIDUAL`)
- `target_roles` (TEXT[])
- `target_level_ids` (TEXT[])
- `target_section_ids` (TEXT[])
- `target_user_ids` (TEXT[])
- `status` (VARCHAR 30: `DRAFT`, `PENDING_APPROVAL`, `PUBLISHED`, `ARCHIVED`, `REJECTED`)
- `is_pinned` (BOOLEAN, default false)
- `is_public` (BOOLEAN, default false, indexed)
- `track_read_receipts` (BOOLEAN, default false)
- `published_at` (TIMESTAMPTZ, indexed)
- `expires_at` (TIMESTAMPTZ, indexed)
- `author_id` (UUID)
- `approved_by_id` (UUID, nullable)
- `approved_at` (TIMESTAMPTZ, nullable)
- `current_version` (INTEGER, default 1)
- `sms_sent` (BOOLEAN, default false)
- `sms_cost_minor` (INTEGER, poisha)
- `sms_recipient_count` (INTEGER)

### 3.2 `notice_attachments`

Stores tenant-scoped file attachments.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `notice_id` (UUID, Composite FK `(tenant_id, notice_id)`)
- `file_name` (VARCHAR 255)
- `storage_key` (VARCHAR 255, random UUID prefix)
- `file_size` (INTEGER, max 10MB)
- `mime_type` (VARCHAR 100: PDF, JPEG, PNG, DOCX, XLSX)

### 3.3 `notice_versions`

Immutable append-only version snapshot of notices edited post-publication.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `notice_id` (UUID, Composite FK `(tenant_id, notice_id)`)
- `version_number` (INTEGER)
- `title` (VARCHAR 200)
- `body` (TEXT)
- `edited_by_id` (UUID)
- `change_summary` (VARCHAR 255)
- `created_at` (TIMESTAMPTZ)

### 3.4 `notice_read_receipts`

Tracks notice read receipts per user.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `notice_id` (UUID, Composite FK `(tenant_id, notice_id)`)
- `user_id` (UUID)
- `read_at` (TIMESTAMPTZ)
- `ip_address` (VARCHAR 45, nullable)
- `user_agent` (VARCHAR 255, nullable)
- Unique Constraint: `(tenant_id, notice_id, user_id)`

### 3.5 `calendar_events`

Stores academic and campus calendar events.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `title` (VARCHAR 200)
- `description` (TEXT, nullable)
- `location` (VARCHAR 255, nullable)
- `start_date` (TIMESTAMPTZ, indexed)
- `end_date` (TIMESTAMPTZ, indexed)
- `is_all_day` (BOOLEAN, default false)
- `event_type` (VARCHAR 40: `ACADEMIC`, `HOLIDAY`, `EXAM`, `PARENT_MEETING`, `SPORTS`, `CULTURAL`, `ACTIVITY`, `OTHER`)
- `audience_type` (VARCHAR 30: `ALL`, `ROLE`, `LEVEL`, `SECTION`, `INDIVIDUAL`)
- `target_roles`, `target_level_ids`, `target_section_ids`, `target_user_ids` (TEXT[])
- `is_rsvp_required` (BOOLEAN, default false)
- `max_attendees` (INTEGER, nullable)
- `linked_holiday_id` (UUID, nullable, linked to `attendance_holidays`)
- `created_by_id` (UUID)

### 3.6 `event_rsvps`

Stores individual RSVP responses to events.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `event_id` (UUID, Composite FK `(tenant_id, event_id)`)
- `user_id` (UUID)
- `status` (VARCHAR 30: `ATTENDING`, `DECLINED`, `MAYBE`)
- `response_notes` (VARCHAR 255, nullable)
- `responded_at` (TIMESTAMPTZ)
- Unique Constraint: `(tenant_id, event_id, user_id)`

### 3.7 `event_calendar_feed_tokens`

Stores unguessable 64-character tokens for external calendar feed synchronization.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `user_id` (UUID)
- `token` (VARCHAR 64, UNIQUE, indexed)
- `is_active` (BOOLEAN, default true)
- `last_accessed_at` (TIMESTAMPTZ, nullable)
- `revoked_at` (TIMESTAMPTZ, nullable)

---

## 4. Security & Compliance Controls

### 4.1 Strict Allowlist Rich Text Sanitizer (`html-sanitizer.util.ts`)

- Raw HTML is strictly forbidden. When rich text is enabled (`isRichText: true`), input is processed through an allowlist sanitizer.
- **Allowed Tags**: `p`, `br`, `strong`, `b`, `em`, `i`, `u`, `ul`, `ol`, `li`, `h1`, `h2`, `h3`, `h4`, `blockquote`, `a`, `span`.
- **Dangerous Blocks Stripped Completely**: `<script>`, `<style>`, `<iframe>`, `<object>`, `<embed>`, `<noscript>`, `<template>`, `<svg>`, `<canvas>`, `<form>`, `<input>`, `<button>`, `<textarea>` and their inner textual payload are eliminated.
- **Attribute Sanitization**: All inline `on*` event handlers (`onclick`, `onerror`, `onload`, `onmouseover`), `style`, `class`, and `id` attributes are completely stripped.
- **Anchor Protocol Allowlist**: `<a>` tags are only permitted with `href` protocols starting with `http://`, `https://`, `mailto:`, or internal relative paths (`/path`). `javascript:`, `data:`, and `vbscript:` are unconditionally excised. Outgoing anchors are forced to have `target="_blank"` and `rel="noopener noreferrer"`.
- Unicode Bangla and Arabic characters and diacritics are preserved intact.

### 4.2 Audience Targeting & Isolation Engine

- `ALL`: Visible to all authenticated users belonging to the tenant.
- `ROLE`: Matched against the token's authenticated role (`principal.role`).
- `INDIVIDUAL`: Matched against the token's user ID (`principal.userId`).
- `LEVEL` / `SECTION`: Dynamically resolved using `StudentsPublicService` for student users and `GuardiansPublicService` for guardian users (evaluating all linked children).
- Privileged administrators (`SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `VICE_PRINCIPAL`, `HEADMASTER`, `ADMIN`) bypass audience filters.
- Out-of-scope users receive `ForbiddenException` when attempting to fetch by ID and out-of-scope items are omitted from lists.

### 4.3 Quarantined Future Notices & Public Board Isolation

- **Scheduled Notices**: If `publishedAt` is in the future, the notice is quarantined: out-of-scope users and students receive `ForbiddenException`, and the notice is excluded from general lists until its publication timestamp has passed.
- **Expired Notices**: If `expiresAt` is in the past, regular users receive `NotFoundException` while managers can inspect expired records.
- **Public Notice Board**: `GET /api/v1/notices/public` does not require login. It enforces a strict filter: `deletedAt IS NULL`, `isPublic = true`, `status = 'PUBLISHED'`, `publishedAt <= NOW()`, and `expiresAt >= NOW()`. Internal circulars or unapproved drafts cannot be viewed on the public board.

### 4.4 File Attachment Security & Signed URLs

- Allowed MIME types: PDF, JPEG, PNG, DOCX, XLSX.
- Verification checks both declared MIME type and binary **magic bytes** (`%PDF-`, `\xFF\xD8\xFF`, `\x89PNG`, `PK\x03\x04`). Executables (`MZ`, ELF, shell scripts) are rejected even if renamed to `.pdf`.
- File size ceiling: 10MB.
- Private storage keys: files are stored under random UUID paths; no raw bucket paths or public file URLs are exposed.
- Signed URLs: downloads use HMAC-SHA256 signatures (`/download?exp=<epoch>&sig=<hash>`) with a 15-minute expiration window. Tampered signatures and expired links are rejected with `ForbiddenException`.

### 4.5 Post-Publication Edit Versioning

- Updating the title or body of a published notice triggers an atomic snapshot into `notice_versions` preserving the previous content, editor identity, and version number.
- Every update and deletion is logged in `AuditLog` within the same database transaction.

### 4.6 iCal Feed Subscription Security

- Feed URL: `GET /api/v1/events/ical/:token`
- Token format: 64-character hexadecimal token consisting of the tenant's UUID hex prefix (32 characters) and 16 bytes of cryptographically secure random entropy (32 characters).
- This design satisfies PostgreSQL Row Level Security (RLS) without requiring session cookies or basic auth headers.
- **Audience Scope in Feed**: The feed generator validates the token, touches `last_accessed_at`, resolves the owner's audience scope, and serializes **only** allowed events into RFC 5545 format.
- **Revocation**: A user can revoke their token via `DELETE /api/v1/events/ical/token`, instantly invalidating the feed URL.

### 4.7 RSVP Capacity Ceiling Defense

- When `isRsvpRequired: true` and `maxAttendees` is set, concurrent `ATTENDING` submissions are counted inside a tenant transaction.
- If the ceiling is reached, new `ATTENDING` responses are blocked with `BadRequestException('RSVP capacity reached')`.
- Users can always switch to `DECLINED` or `MAYBE`.

---

## 5. Public API & Module Integration Contracts

### 5.1 `NoticesPublicService`

```typescript
export interface NoticesPublicService {
  getPublicNotices(tenantId: string, limit?: number): Promise<NoticeSummary[]>;
  getNoticeById(
    tenantId: string,
    noticeId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeSummary>;
}
```

### 5.2 `EventsCalendarPublicService`

```typescript
export interface EventsCalendarPublicService {
  getHolidaysInRange(
    tenantId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<CalendarEventDetail[]>;
}
```

---

## 6. Verification & Automated Testing

The subsystem contains two automated test suites executed via Vitest:

- `backend/src/modules/notices/tests/notices-security.spec.ts` (18 tests)
- `backend/src/modules/events-calendar/tests/events-calendar-security.spec.ts` (10 tests)

Total: **28 passing tests**, verifying rich text XSS neutralization, role/level/individual audience containment, scheduled publication quarantine, public board isolation, HMAC attachment URL tamper resistance, post-publish edit versioning, read receipts, RSVP capacity limits, iCal token lifecycle, RFC 5545 `.ics` formatting, and multi-tenant isolation.
