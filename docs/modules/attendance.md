# Attendance & Leave Management Module

## 1. Overview & Architecture

The **Attendance** module (`backend/src/modules/attendance`) delivers an enterprise-grade, multi-tenant student and staff attendance and leave tracking engine tailored for Bangladeshi educational institutions (KG, school, college, madrasa, and polytechnic).

In strict adherence to `AGENTS.md`:

1. **Multi-Tenancy & Forced RLS**: All 8 attendance tables (`attendance_settings`, `attendance_holidays`, `student_attendance_records`, `staff_attendance_records`, `staff_leave_types`, `staff_leave_balances`, `staff_leave_requests`, `qr_attendance_scans`) feature `tenant_id NOT NULL`, composite primary/foreign keys `(tenant_id, id)`, and PostgreSQL Row-Level Security enabled and forced (`FORCE ROW LEVEL SECURITY`). Missing `app.tenant_id` settings return zero rows.
2. **Access Policy & Teacher Scoping**: Teachers can only mark attendance for sections they are explicitly assigned to (as subject teacher or class teacher), verified via `TeachersPublicService`.
3. **Cryptographically Signed Rotating QR Attendance**: Short-lived, HMAC-SHA256 signed QR codes rotate every 30-60 seconds to defeat screenshots, relay attacks, and offline sharing. Replays within the same time window are cryptographically rejected.
4. **Historical Edit Locking**: Attendance records lock after a configurable institutional window (default 24 hours). Modifications to locked records require the explicit permission `attendance.override`, a mandatory reason, and full audit logging of old and new values.
5. **Configurable Holiday & Weekend Engine**: Supports Bangladeshi institutional weekend schedules (Friday/Saturday or Friday-only) alongside national and religious holidays.
6. **Automated Guardian Absent Alerts**: Triggers real-time SMS notifications via the notifications module when a student is marked absent, with mathematical deduplication per student per calendar day.
7. **Staff Leave Approval Workflow**: Configurable institutional leave types (Casual, Sick, Earned, Maternity, Unpaid) with annual balance tracking and multi-stage approval.
8. **IDOR & Object-Level Scoping**: Guardians can only view attendance for their own linked children, returning `404 Not Found` (never 403) on unlinked IDs to prevent student existence enumeration.

---

## 2. Architecture & Data Flow

```
                                  ┌─────────────────────────────┐
                                  │      Client Applications    │
                                  │  (Teacher / Student / Web)  │
                                  └──────────────┬──────────────┘
                                                 │
                                                 ▼
                                  ┌─────────────────────────────┐
                                  │    AttendanceController     │
                                  │  • TenantAuthGuard (JWT)    │
                                  │  • AttendancePermissionGuard│
                                  │  • Zod Allowlist Validation │
                                  └──────────────┬──────────────┘
                                                 │
                  ┌──────────────────────────────┼──────────────────────────────┐
                  ▼                              ▼                              ▼
      ┌───────────────────────┐      ┌───────────────────────┐      ┌───────────────────────┐
      │StudentAttendanceServ. │      │ StaffAttendanceServ.  │      │AttendanceReportServ.  │
      │ • Teacher Assignment  │      │ • Daily staff check-in│      │ • Daily & monthly     │
      │ • Bulk mark (Idempot.)│      │ • Leave balance check │      │ • Student percentage  │
      │ • Rotating QR verify  │      │ • Leave approval flow │      │ • Section summaries   │
      │ • Anti-replay windows │      │ • Auto ON_LEAVE mark  │      │ • Guardian IDOR scope │
      └───────────┬───────────┘      └───────────┬───────────┘      └───────────────────────┘
                  │                              │
                  ▼                              ▼
      ┌───────────────────────┐      ┌───────────────────────┐
      │ AttendanceLockService │      │  AttendanceCalendar   │
      │ • Edit lock window    │      │ • Weekly-off (Fri/Sat)│
      │ • override permission │      │ • National holidays   │
      │ • Audit log with diff │      │ • Working day checker │
      └───────────┬───────────┘      └───────────────────────┘
                  │
                  ▼
      ┌───────────────────────┐
      │ AttendanceEventList.  │
      │ • StudentAbsentEvent  │
      │ • Deduplicated SMS    │
      └───────────────────────┘
```

---

## 3. Database Schema & RLS

All attendance tables are isolated using composite foreign keys referencing parent entities within the same tenant:

| Table Name                   | Primary / Unique Constraints                                          | Foreign Keys (Composite)                                                               | Security   |
| ---------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------- |
| `attendance_settings`        | `(tenant_id, id)`, `(tenant_id)`                                      | `(tenant_id)` $\to$ `tenants(id)`                                                      | RLS Forced |
| `attendance_holidays`        | `(tenant_id, id)`                                                     | `(tenant_id)` $\to$ `tenants(id)`                                                      | RLS Forced |
| `student_attendance_records` | `(tenant_id, id)`, `(tenant_id, student_id, date, period)`            | `(tenant_id, student_id)` $\to$ `students`, `(tenant_id, section_id)` $\to$ `sections` | RLS Forced |
| `staff_attendance_records`   | `(tenant_id, id)`, `(tenant_id, teacher_id, date)`                    | `(tenant_id, teacher_id)` $\to$ `teachers`                                             | RLS Forced |
| `staff_leave_types`          | `(tenant_id, id)`, `(tenant_id, code)`                                | `(tenant_id)` $\to$ `tenants(id)`                                                      | RLS Forced |
| `staff_leave_balances`       | `(tenant_id, id)`, `(tenant_id, teacher_id, leave_type_id, year)`     | `(tenant_id, teacher_id)`, `(tenant_id, leave_type_id)`                                | RLS Forced |
| `staff_leave_requests`       | `(tenant_id, id)`                                                     | `(tenant_id, teacher_id)`, `(tenant_id, leave_type_id)`                                | RLS Forced |
| `qr_attendance_scans`        | `(tenant_id, id)`, `(tenant_id, student_id, date, period, qr_window)` | `(tenant_id, student_id)`, `(tenant_id, section_id)`                                   | RLS Forced |

---

## 4. Student Attendance & Teacher Scope Enforcement

### Teacher Assignment Check

When a request to mark attendance arrives at `POST /api/v1/attendance/students/bulk`:

1. If the user is an `ADMIN`, `OWNER`, or `SUPER_ADMIN`, tenant-wide access is granted.
2. If the user is a `TEACHER`, `StudentAttendanceService` queries `TeachersPublicService`:
   - Checks `getTeacherAssignedSectionIds(tenantId, principal.userId)`
   - Checks `getClassTeacherSectionId(tenantId, principal.userId)`
3. If `sectionId` is not found in the teacher's assignments, the request is rejected with `403 Forbidden`.

### Idempotency Guarantee

The composite unique constraint `(tenant_id, student_id, date, period)` ensures that marking attendance multiple times for the same student on the same date/period is an idempotent update. It updates the status and remarks without duplicating rows.

---

## 5. Signed Rotating QR Attendance & Anti-Replay

To enable automated classroom check-ins while preventing attendance fraud (e.g. students taking screenshots of QR codes and sharing them on messaging apps):

### QR Token Structure

$$\text{Payload} = \{\text{tenantId}, \text{sectionId}, \text{date}, \text{period}, \text{window}, \text{exp}, \text{nonce}\}$$
$$\text{Signature} = \text{HMAC-SHA256}_{\text{serverSecret}}(\text{base64url}(\text{Payload}))$$
$$\text{Token} = \text{base64url}(\text{Payload}) \,.\, \text{Signature}$$

### Verification & Defense Mechanism

1. **Short Expiry Window**: The token is valid for only $30 \text{ to } 60$ seconds (`qr_validity_seconds`).
2. **Timing-Safe HMAC Verification**: Any tampering with the section ID, date, or expiry time invalidates the signature and throws `400 Bad Request`.
3. **Replay Protection**: When a student scans the QR code, a record is inserted into `qr_attendance_scans` with constraint `(tenant_id, student_id, date, period, qr_window)`. Duplicate scans within the same window fail with `409 Conflict`.
4. **Cross-Tenant Barrier**: Tokens generated for Tenant A are rejected under Tenant B.

---

## 6. Historical Edit Lock & Override Auditing

Institutions require attendance records to become immutable after the marking day to prevent unauthorized retroactive alterations.

1. **Lock Trigger**: A record is locked if `record.is_locked = true` OR $\text{Now} - \text{recordDate} > \text{editLockWindowMinutes} \times 60 \times 1000$.
2. **Override Permission**: Modifying locked records requires the explicit permission `attendance.override`.
3. **Mandatory Reason**: An override reason of at least 3 characters is mandatory. Requests without a reason fail with `400 Bad Request`.
4. **Append-Only Audit**: Every override records an audit trail in `audit_logs` storing the actor ID, reason, old status, and new status.

---

## 7. Staff Leave & Approval Workflow

### Configurable Leave Types

Institutions configure leave types with annual quotas:

- `CASUAL`: 10 days/year (Paid)
- `SICK`: 14 days/year (Paid)
- `EARNED`: 15 days/year (Paid)
- `MATERNITY`: 120 days/year (Paid)
- `UNPAID`: 30 days/year (Unpaid)

### Leave Workflow

```
[ Request Submitted ] ──> Balance Check (allocated - used - pending >= days)
          │
          ▼
   Status: PENDING ──> pending_days += requested_days
          │
     (Reviewer)
    ┌─────┴─────┐
    ▼           ▼
[ APPROVED ]  [ REJECTED ]
    │             │
    ├─ pending_days -= days    └─ pending_days -= days
    ├─ used_days += days
    └─ Auto-mark working days in date range as ON_LEAVE
```

---

## 8. Automated Absent Alerts to Guardians

When students are marked `ABSENT`:

1. `StudentAttendanceService` checks tenant settings (`enable_absent_sms`).
2. Retrieves the student's emergency guardian phone number.
3. Dispatches a `StudentAbsentEvent`.
4. `AttendanceEventListener` generates an idempotency key:
   $$\text{IdempotencyKey} = \text{"absent\_sms:"} + \text{tenantId} + \text{":"} + \text{studentId} + \text{":"} + \text{date}$$
5. Invokes `NotificationsPublicService.sendTemplatedSms`:
   - Checks recipient opt-out suppression.
   - Normalizes to Bangladeshi E.164 (`+8801...`).
   - Ensures only one SMS alert is delivered per student per day, regardless of re-marking or retries.

---

## 9. Reports & Anti-IDOR Scoping

1. **Daily Attendance Report** (`/api/v1/attendance/reports/daily`): Aggregates total students, present, absent, late, half-day, leave, holiday, and overall attendance percentage for a date.
2. **Monthly Attendance Report** (`/api/v1/attendance/reports/monthly`): Monthly calendar grid with day-by-day counts and working day flags.
3. **Section Summary Report** (`/api/v1/attendance/reports/section`): Paginated student attendance breakdown per section.
4. **Student Percentage Report** (`/api/v1/attendance/reports/student`):
   - **Guardian Scoping**: If the authenticated user is a `GUARDIAN`, their linked students are checked via `GuardiansPublicService`.
   - If the student is not linked to the guardian, the service throws `404 Not Found` (never 403), completely preventing IDOR-based student existence enumeration.

---

## 10. Permissions Matrix

| Permission Code       | Role Assignment                               | Description                                                      |
| --------------------- | --------------------------------------------- | ---------------------------------------------------------------- |
| `attendance.read`     | Admin, Teacher, Accountant, Guardian, Student | View attendance records, calendar, and reports                   |
| `attendance.mark`     | Admin, Principal, Assigned Teacher            | Mark daily/period student and staff attendance; generate/scan QR |
| `attendance.override` | Principal, Headmaster, Admin                  | Modify locked historical attendance records with audit reason    |
| `leave.request`       | Teacher, Staff                                | Submit staff leave requests and view leave balances              |
| `leave.approve`       | Admin, Principal, HR Manager                  | Approve or reject staff leave requests                           |

---

## 11. Staff Daily List Quick-Mark View (Device-Offline Manual Fallback)

- Both Web (`DashboardAttendanceHub`) and Mobile (`AttendanceCalendarScreen`) provide a **Calendar View | Daily List (Quick Mark)** switcher inside the Principal-only **Teachers**, **Accountants**, and **Librarians** tabs.
- Backed by existing Principal-guarded endpoints: `GET /api/v1/attendance/staff/roster`, `POST /api/v1/attendance/staff` (1-click instant update with optimistic UI + rollback on error), and `POST /api/v1/attendance/staff/bulk` (**Mark All Present**).
- All manual updates are recorded with `markMethod = 'MANUAL'` in PostgreSQL under RLS and audit-logged.
