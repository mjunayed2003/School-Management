# Smart Campus Management Platform: Dependency-Ordered Implementation Plan

## 1. Plan Overview & Execution Principles

This document establishes the authoritative, dependency-ordered engineering implementation roadmap for the **Smart Campus Management Platform**. It decomposes the 34 domain modules into granular, sequentially ordered engineering tasks adhering to the working rules specified in [AGENTS.md](file:///D:/Node%20Project/School_Management_System/backend/AGENTS.md):

- **Atomic Sizing:** Every task is scoped to a single focused unit of work that can be planned, coded, and verified with automated tests in one development task.
- **Security & Negative Testing:** Every task mandates automated unit and integration tests covering negative scenarios: cross-tenant data access, privilege escalation, Insecure Direct Object References (IDOR), and malformed inputs.
- **Strict Monorepo Layout:** Work is distributed across `apps/api` (NestJS), `apps/web` (Next.js/PWA), `packages/shared` (DTOs, interfaces, constants), and `docs/`.
- **Launch Phasing:**
  - **[MVP] (Minimum Viable Product):** The irreducible operational baseline required for an educational institution in Bangladesh to operate digitally: authentication, academic hierarchy, student master registry, daily roll-call attendance, fee billing with counter receipts, examination mark entry with report cards, and automated SMS alerts.
  - **[POST-MVP]:** Standard, Premium, and Enterprise operational extensions (e.g., full double-entry accounting, payroll, GPS bus fleet tracking, biometric turnstiles, LMS, and AI predictive features).

---

## 2. Phase 0: Monorepo Foundation & Tooling [MVP]

---

### Task 0.1: Monorepo Workspace & Shared Package Setup

- **Objective:** Establish the TypeScript strict-mode monorepo structure with pnpm workspaces, shared linting, and core typings.
- **MVP:** `[MVP]`
- **Dependencies:** None.
- **Scope / Files:**
  - Root: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.eslintrc.js`
  - `packages/shared/package.json`, `packages/shared/tsconfig.json`
  - `packages/shared/src/types/`, `packages/shared/src/constants/`
- **Acceptance Criteria & Tests:**
  1. `pnpm install` and `pnpm build` succeed with zero TypeScript warnings in strict mode.
  2. Shared package exports minor currency units helper (`poishaToBdt`, `bdtToPoisha`) and UTC-to-Dhaka date utilities with 100% unit test coverage.

---

### Task 0.2: PostgreSQL Database Harness & Migration Framework

- **Objective:** Configure database connection pools, migration runner, and Row-Level Security test harness.
- **MVP:** `[MVP]`
- **Dependencies:** Task 0.1.
- **Scope / Files:**
  - `apps/api/src/database/database.module.ts`, `apps/api/src/database/database.config.ts`
  - `apps/api/migrations/0001_initial_schema_harness.sql`
  - `apps/api/test/helpers/database-test-harness.ts`
- **Acceptance Criteria & Tests:**
  1. Migration script successfully provisions `app_user` (restricted DML, RLS enabled) and `migration_user` (DDL, bypass RLS) roles.
  2. Test harness verifies that queries executed without setting `app.current_tenant_id` return zero rows on RLS-protected mock tables.

---

### Task 0.3: Redis & BullMQ Asynchronous Processing Scaffold

- **Objective:** Initialize Redis connection, caching service, and typed BullMQ queue module in NestJS.
- **MVP:** `[MVP]`
- **Dependencies:** Task 0.1.
- **Scope / Files:**
  - `apps/api/src/redis/redis.module.ts`, `apps/api/src/redis/redis.service.ts`
  - `apps/api/src/queues/queue.module.ts`, `apps/api/src/queues/queue.constants.ts`
- **Acceptance Criteria & Tests:**
  1. Queue module initializes named queues (`critical`, `communication`, `billing`, `reports`).
  2. Test verifies job enqueueing, worker processing, and automatic retries with exponential backoff on transient errors.

---

## 3. Phase 1: Core Platform, Identity & Multi-Tenancy [MVP]

---

### Task 1.1: Platform Core - Tenant Registry & Context Interceptor

- **Objective:** Implement tenant entity, tenant resolution middleware, and `AsyncLocalStorage` context.
- **MVP:** `[MVP]`
- **Dependencies:** Task 0.2.
- **Scope / Files:**
  - `apps/api/src/modules/platform-core/`
  - `apps/api/src/common/interceptors/tenant-context.interceptor.ts`
  - `packages/shared/src/dto/tenant/`
- **Acceptance Criteria & Tests:**
  1. Ingress requests resolve `tenant_id` from custom domain, subdomain, or JWT claims.
  2. **Security Test:** Request with invalid or suspended tenant header returns `404 Not Found` or `403 Forbidden`; no DB query executed.

---

### Task 1.2: Platform Core - Append-Only Immutable Audit Logger

- **Objective:** Build audit logging service capturing actor, IP, timestamp, and encrypted state diffs.
- **MVP:** `[MVP]`
- **Dependencies:** Task 1.1.
- **Scope / Files:**
  - `apps/api/src/modules/platform-core/audit/audit.service.ts`
  - `apps/api/src/modules/platform-core/audit/audit.entity.ts`
- **Acceptance Criteria & Tests:**
  1. Sensitive entity changes trigger audit record persistence in PostgreSQL.
  2. **Security Test:** Direct `UPDATE` or `DELETE` SQL queries against `audit_logs` table executed as `app_user` fail with permission denied.

---

### Task 1.3: Auth & RBAC - User Entity, Argon2id & Registration

- **Objective:** Implement user storage, Argon2id password hashing, and user credential verification.
- **MVP:** `[MVP]`
- **Dependencies:** Task 1.1, Task 1.2.
- **Scope / Files:**
  - `apps/api/src/modules/auth/entities/user.entity.ts`
  - `apps/api/src/modules/auth/services/password.service.ts`
  - `apps/api/src/modules/auth/services/auth.service.ts`
- **Acceptance Criteria & Tests:**
  1. Passwords hashed using Argon2id with memory cost >= 64MB and time cost >= 3.
  2. **Negative Test:** Brute-force simulation locks account after 5 consecutive failed attempts for 15 minutes.

---

### Task 1.4: Auth & RBAC - JWT Issuance & Rotating Refresh Tokens

- **Objective:** Implement short-lived access tokens (15m) and rotating refresh tokens with reuse detection.
- **MVP:** `[MVP]`
- **Dependencies:** Task 1.3.
- **Scope / Files:**
  - `apps/api/src/modules/auth/services/token.service.ts`
  - `apps/api/src/modules/auth/guards/jwt-auth.guard.ts`
- **Acceptance Criteria & Tests:**
  1. Successful login issues RS256/Ed25519 JWT and sets HttpOnly Secure refresh token cookie.
  2. **Security Test:** Presenting a previously used refresh token triggers immediate revocation of all user sessions and emits a security alert.

---

### Task 1.5: Auth & RBAC - TOTP Multi-Factor Authentication (MFA)

- **Objective:** Implement mandatory 2FA for Super Admin, Principal, and Accountant personas.
- **MVP:** `[MVP]`
- **Dependencies:** Task 1.4.
- **Scope / Files:**
  - `apps/api/src/modules/auth/services/totp.service.ts`
  - `apps/api/src/modules/auth/controllers/mfa.controller.ts`
- **Acceptance Criteria & Tests:**
  1. Users with privileged roles attempting login receive a temporary session token requiring TOTP verification.
  2. **Security Test:** API endpoints reject temporary MFA tokens until 6-digit TOTP code is cryptographically verified against the user's secret.

---

### Task 1.6: Auth & RBAC - Fine-Grained Permissions & Deny-by-Default Guard

- **Objective:** Build `@RequirePermissions()` decorator, RBAC guard, and permission mapping.
- **MVP:** `[MVP]`
- **Dependencies:** Task 1.4.
- **Scope / Files:**
  - `apps/api/src/common/decorators/permissions.decorator.ts`
  - `apps/api/src/common/guards/permissions.guard.ts`
  - `apps/api/src/modules/auth/entities/role.entity.ts`
- **Acceptance Criteria & Tests:**
  1. Every unannotated route denies access by default.
  2. **Security Test:** User with role `Teacher` attempting access to an accountant endpoint (`finance.invoices.create`) receives `403 Forbidden`.

---

## 4. Phase 2: Academic Core & Master Data [MVP]

---

### Task 2.1: Academic Structure - Years, Shifts & Class Levels

- **Objective:** Implement academic years, operating shifts (Morning/Day), and class levels.
- **MVP:** `[MVP]`
- **Dependencies:** Task 1.6.
- **Scope / Files:**
  - `apps/api/src/modules/academic-structure/entities/academic-year.entity.ts`
  - `apps/api/src/modules/academic-structure/entities/shift.entity.ts`
  - `apps/api/src/modules/academic-structure/entities/class-level.entity.ts`
  - `apps/api/src/modules/academic-structure/services/academic-structure.service.ts`
- **Acceptance Criteria & Tests:**
  1. CRUD operations for academic calendar and shifts adhere to tenant isolation.
  2. **Security Test:** Querying class levels under Tenant A returns zero results from Tenant B.

---

### Task 2.2: Academic Structure - Sections & Room Allocations

- **Objective:** Implement class sections (e.g., Section A, Padma) and physical classroom mappings.
- **MVP:** `[MVP]`
- **Dependencies:** Task 2.1.
- **Scope / Files:**
  - `apps/api/src/modules/academic-structure/entities/section.entity.ts`
  - `apps/api/src/modules/academic-structure/entities/room.entity.ts`
- **Acceptance Criteria & Tests:**
  1. Sections enforce unique name per class level, academic year, and shift.
  2. Unit tests verify section capacity bounds checking.

---

### Task 2.3: Academic Structure - Subject Catalog & Class Allocations

- **Objective:** Implement subject registry (Bangla, English, Arabic) and allocation to classes.
- **MVP:** `[MVP]`
- **Dependencies:** Task 2.2.
- **Scope / Files:**
  - `apps/api/src/modules/academic-structure/entities/subject.entity.ts`
  - `apps/api/src/modules/academic-structure/entities/class-subject-allocation.entity.ts`
- **Acceptance Criteria & Tests:**
  1. Supports subject types: compulsory, elective, practical, and 4th-subject.
  2. Allocation validates total theory + MCQ + practical mark splits equal 100%.

---

## 5. Phase 3: Student Information & Admissions Core [MVP]

---

### Task 3.1: Student Information - Student Master Entity & PII Encryption

- **Objective:** Implement student entity with AES-256-GCM application encryption for Birth Registration Numbers and medical records.
- **MVP:** `[MVP]`
- **Dependencies:** Task 2.1.
- **Scope / Files:**
  - `apps/api/src/modules/student-information/entities/student.entity.ts`
  - `apps/api/src/common/services/encryption.service.ts`
  - `apps/api/src/modules/student-information/services/student.service.ts`
- **Acceptance Criteria & Tests:**
  1. Raw Birth Registration Number is never written to database in plaintext.
  2. **Security Test:** Database dump verification confirms ciphertext, IV, and tag are stored. Automated decryption only succeeds with server key.

---

### Task 3.2: Student Information - Guardian Profiles & Sibling Linkage

- **Objective:** Implement guardian master entity with encrypted NID/phone and multi-student relationship mapping.
- **MVP:** `[MVP]`
- **Dependencies:** Task 3.1.
- **Scope / Files:**
  - `apps/api/src/modules/student-information/entities/guardian.entity.ts`
  - `apps/api/src/modules/student-information/entities/student-guardian-map.entity.ts`
- **Acceptance Criteria & Tests:**
  1. Phone numbers hashed via HMAC-SHA256 for fast indexed lookups while preserving encrypted text at rest.
  2. Multiple students correctly link to a single guardian profile with pickup authorization flags.

---

### Task 3.3: Student Information - Annual Session Enrollment & Roll Allocation

- **Objective:** Implement `student_enrollments` linking students to active academic years, sections, and class roll numbers.
- **MVP:** `[MVP]`
- **Dependencies:** Task 3.1, Task 2.2.
- **Scope / Files:**
  - `apps/api/src/modules/student-information/entities/student-enrollment.entity.ts`
  - `apps/api/src/modules/student-information/services/enrollment.service.ts`
- **Acceptance Criteria & Tests:**
  1. Enforces uniqueness constraint on `(tenant_id, academic_year_id, section_id, roll_number)`.
  2. Duplicate roll assignment in the same section throws `409 Conflict`.

---

### Task 3.4: Admissions - Core Intake & Enrolment Promotion

- **Objective:** Implement admissions campaign, offline applicant intake form, and one-click conversion to enrolled student.
- **MVP:** `[MVP]`
- **Dependencies:** Task 3.3.
- **Scope / Files:**
  - `apps/api/src/modules/admissions/entities/admission-application.entity.ts`
  - `apps/api/src/modules/admissions/services/admissions.service.ts`
- **Acceptance Criteria & Tests:**
  1. Admitting an applicant emits `ApplicantAdmittedEvent`.
  2. Consuming worker automatically provisions `Student`, `Guardian`, and `StudentEnrollment` records within an atomic transaction.

---

## 6. Phase 4: Daily Academic Operations (Attendance & Timetable) [MVP]

---

### Task 4.1: Timetable - Time Slots & Class Schedule Grid

- **Objective:** Implement daily timetable time slots and section routine scheduling with teacher clash prevention.
- **MVP:** `[MVP]`
- **Dependencies:** Task 2.3.
- **Scope / Files:**
  - `apps/api/src/modules/timetable/entities/time-slot.entity.ts`
  - `apps/api/src/modules/timetable/entities/class-routine.entity.ts`
  - `apps/api/src/modules/timetable/services/timetable.service.ts`
- **Acceptance Criteria & Tests:**
  1. Conflict detection algorithm prevents double-booking a teacher or room in the same time slot and day.
  2. **Negative Test:** Attempting to schedule a teacher already booked in Section A to Section B at the same period throws `400 Bad Request`.

---

### Task 4.2: Attendance - Daily Roll-Call Service & PWA Ingress

- **Objective:** Implement high-speed daily classroom attendance recording optimized for teacher mobile PWA.
- **MVP:** `[MVP]`
- **Dependencies:** Task 3.3.
- **Scope / Files:**
  - `apps/api/src/modules/attendance/entities/daily-attendance.entity.ts`
  - `apps/api/src/modules/attendance/services/attendance.service.ts`
  - `apps/api/src/modules/attendance/controllers/attendance.controller.ts`
- **Acceptance Criteria & Tests:**
  1. Rapid roll-call endpoint accepts a list of absent student IDs, bulk-marking remaining section students `PRESENT` in under 150ms.
  2. **Security Test (Object Ownership):** Teacher can only submit attendance for sections where they are assigned as Class Teacher or Subject Teacher; other sections return `403 Forbidden`.

---

### Task 4.3: Attendance - Truancy Detection & Absentee Event Dispatcher

- **Objective:** Implement attendance finalization logic emitting `StudentAbsenteeEvent` to BullMQ.
- **MVP:** `[MVP]`
- **Dependencies:** Task 4.2, Task 0.3.
- **Scope / Files:**
  - `apps/api/src/modules/attendance/events/student-absentee.event.ts`
  - `apps/api/src/modules/attendance/services/truancy-scanner.service.ts`
- **Acceptance Criteria & Tests:**
  1. Submitting roll-call dispatches delayed jobs to `queue.communication` for all `ABSENT` students.
  2. Emits structured event containing `tenant_id`, `student_id`, and `guardian_phone`.

---

## 7. Phase 5: Financial Backbone: Fees & Basic Billing [MVP]

---

### Task 5.1: Fees & Finance - Fee Heads & Class Fee Structures

- **Objective:** Configure recurring tuition heads and annual class-level fee structures in 64-bit integer Poisha.
- **MVP:** `[MVP]`
- **Dependencies:** Task 2.1.
- **Scope / Files:**
  - `apps/api/src/modules/fees-finance/entities/fee-head.entity.ts`
  - `apps/api/src/modules/fees-finance/entities/fee-structure.entity.ts`
  - `apps/api/src/modules/fees-finance/services/fee-structure.service.ts`
- **Acceptance Criteria & Tests:**
  1. All fee amounts stored strictly as `BIGINT` minor units.
  2. Structure setup permits attaching mandatory vs optional fee heads (e.g., tuition vs transport).

---

### Task 5.2: Fees & Finance - Monthly Batch Invoice Generator

- **Objective:** Implement automated batch generation of monthly student fee invoices.
- **MVP:** `[MVP]`
- **Dependencies:** Task 5.1, Task 3.3.
- **Scope / Files:**
  - `apps/api/src/modules/fees-finance/entities/student-fee-invoice.entity.ts`
  - `apps/api/src/modules/fees-finance/services/billing-generator.service.ts`
- **Acceptance Criteria & Tests:**
  1. Billing runner creates unique invoices for enrolled students without duplicate generation for the same month.
  2. Supports scholarship waiver percentage deductions.

---

### Task 5.3: Fees & Finance - Counter Cash Desk & Thermal Receipting

- **Objective:** Build cashier POS payment collection endpoint and bilingual thermal receipt data generator.
- **MVP:** `[MVP]`
- **Dependencies:** Task 5.2.
- **Scope / Files:**
  - `apps/api/src/modules/fees-finance/entities/fee-payment-transaction.entity.ts`
  - `apps/api/src/modules/fees-finance/services/payment-collection.service.ts`
- **Acceptance Criteria & Tests:**
  1. Collecting cash marks invoice `PAID` or `PARTIALLY_PAID` and emits `FeePaymentCollectedEvent`.
  2. Generates serialized receipt number and tamper-evident printable receipt payload.

---

### Task 5.4: Fees & Finance - bKash & Nagad Online Payment Webhook

- **Objective:** Implement cryptographic webhook receiver for bKash/Nagad MFS payment settlements.
- **MVP:** `[MVP]`
- **Dependencies:** Task 5.3.
- **Scope / Files:**
  - `apps/api/src/modules/fees-finance/controllers/payment-webhook.controller.ts`
  - `apps/api/src/modules/fees-finance/services/mfs-gateway.service.ts`
- **Acceptance Criteria & Tests:**
  1. Validates inbound HMAC-SHA256 signature using tenant gateway credentials.
  2. **Security Test (Idempotency):** Submitting duplicate payment webhook with identical transaction ID returns `200 OK` without double-crediting student invoice balance.

---

## 8. Phase 6: Examinations, Grading & Academic Transcripts [MVP]

---

### Task 6.1: Exams - Exam Terms & Routine Scheduling

- **Objective:** Configure examination terms (Half-Yearly, Final) and subject exam schedules.
- **MVP:** `[MVP]`
- **Dependencies:** Task 2.3.
- **Scope / Files:**
  - `apps/api/src/modules/exams-results/entities/exam-term.entity.ts`
  - `apps/api/src/modules/exams-results/entities/exam-schedule.entity.ts`
  - `apps/api/src/modules/exams-results/services/exam-setup.service.ts`
- **Acceptance Criteria & Tests:**
  1. Configures mark distributions per subject: max theory, MCQ, practical, and continuous assessment (CA).
  2. Validates passing threshold rules (e.g., minimum 33%).

---

### Task 6.2: Exams - Grading Scales & Mark Entry

- **Objective:** Implement teacher gradebook entry screen with component mark boundary validations.
- **MVP:** `[MVP]`
- **Dependencies:** Task 6.1.
- **Scope / Files:**
  - `apps/api/src/modules/exams-results/entities/grading-scheme.entity.ts`
  - `apps/api/src/modules/exams-results/entities/student-mark-entry.entity.ts`
  - `apps/api/src/modules/exams-results/services/marks-entry.service.ts`
- **Acceptance Criteria & Tests:**
  1. Enforces validation: `theory_marks <= max_theory` and `mcq_marks <= max_mcq`.
  2. **Negative Test:** Attempting to update marks after status is set to `is_locked = TRUE` throws `403 Forbidden` unless approved by principal.

---

### Task 6.3: Exams - GPA 5.0 / 4.0 Tabulation Engine & 4th-Subject Bonus

- **Objective:** Implement automated tabulation engine calculating letter grades, grade points, and Bangladesh 4th-subject rules.
- **MVP:** `[MVP]`
- **Dependencies:** Task 6.2.
- **Scope / Files:**
  - `apps/api/src/modules/exams-results/entities/exam-result-summary.entity.ts`
  - `apps/api/src/modules/exams-results/services/tabulation-engine.service.ts`
- **Acceptance Criteria & Tests:**
  1. Correctly calculates GPA according to National Curriculum rules (points above 2.0 in optional 4th-subject added to numerator).
  2. Automatically flags student as failed if failing in any mandatory subject regardless of 4th-subject points.

---

### Task 6.4: Exams - Bilingual Report Card Transcript Generator

- **Objective:** Implement high-fidelity bilingual (Bangla-English) PDF academic transcript generator.
- **MVP:** `[MVP]`
- **Dependencies:** Task 6.3.
- **Scope / Files:**
  - `apps/api/src/modules/exams-results/services/report-card-pdf.service.ts`
  - `apps/api/src/queues/workers/report-card.worker.ts`
- **Acceptance Criteria & Tests:**
  1. Worker generates PDF with correct Unicode Bangla fonts (SolaimanLipi/Kalpurush), institutional crest, and QR verification link.
  2. Stores resulting PDF in S3 bucket and issues presigned download URL.

---

## 9. Phase 7: Multi-Channel Communication & Notifications [MVP]

---

### Task 7.1: Communication - Unicode Bangla SMS Gateway Adapter

- **Objective:** Build unified SMS gateway client supporting Bangladeshi telco aggregators with Unicode detection.
- **MVP:** `[MVP]`
- **Dependencies:** Task 0.3.
- **Scope / Files:**
  - `apps/api/src/modules/communication/sms/sms-gateway.adapter.ts`
  - `apps/api/src/modules/communication/sms/sms.service.ts`
  - `apps/api/src/modules/communication/entities/sms-dispatch-log.entity.ts`
- **Acceptance Criteria & Tests:**
  1. Automatically detects Unicode characters and correctly computes SMS part boundaries (70 chars/part for Unicode vs 160 chars for GSM-7).
  2. Logs every dispatched SMS with recipient phone hash, message status, and cost in Poisha.

---

### Task 7.2: Communication - Automated Truancy SMS Worker

- **Objective:** BullMQ worker consuming `StudentAbsenteeEvent` and dispatching morning attendance SMS to parents.
- **MVP:** `[MVP]`
- **Dependencies:** Task 7.1, Task 4.3.
- **Scope / Files:**
  - `apps/api/src/modules/communication/workers/absentee-sms.worker.ts`
- **Acceptance Criteria & Tests:**
  1. Ingests absentee event, compiles localized Bangla message (e.g., _"আপনার সন্তান তানভীর আজ বিদ্যালয়ে অনুপস্থিত।"_), and dispatches within rate limits.
  2. Respects Do-Not-Disturb (DND) window unless marked emergency.

---

### Task 7.3: Communication - Public & Class Notice Board

- **Objective:** Implement institutional notice creation with rich text and target audience filtering.
- **MVP:** `[MVP]`
- **Dependencies:** Task 1.6.
- **Scope / Files:**
  - `apps/api/src/modules/communication/entities/notice.entity.ts`
  - `apps/api/src/modules/communication/services/notice.service.ts`
- **Acceptance Criteria & Tests:**
  1. Notices filtered by audience: `ALL`, `TEACHERS`, `GUARDIANS`, or specific `CLASS_LEVEL`.
  2. Public notices accessible via unauthenticated CMS endpoint; internal notices require authenticated tenant session.

---

## 10. Phase 8: Operations Expansion: HR, Payroll & Full Accounting [Standard Launch]

---

### Task 8.1: HR - Employee Directory & Service Books

- **Objective:** Implement staff records, designation hierarchy, MPO index tracking, and encrypted NID/phone.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 1.3.
- **Scope / Files:**
  - `apps/api/src/modules/hr/entities/employee.entity.ts`
  - `apps/api/src/modules/hr/services/employee.service.ts`
- **Acceptance Criteria & Tests:**
  1. Manages employment contracts (Permanent, Contractual, MPO Enlisted).
  2. Encrypts NID and personal banking coordinates at rest.

---

### Task 8.2: HR - Staff Leave Lifecycle & Entitlements

- **Objective:** Implement casual, medical, and earned leave tracking with principal approval workflow.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 8.1.
- **Scope / Files:**
  - `apps/api/src/modules/hr/entities/leave-type.entity.ts`
  - `apps/api/src/modules/hr/entities/staff-leave-request.entity.ts`
  - `apps/api/src/modules/hr/services/leave.service.ts`
- **Acceptance Criteria & Tests:**
  1. Approving leave deducts from employee leave balance.
  2. Emits `StaffLeaveApprovedEvent` notifying Timetable module to trigger substitute teacher assignment.

---

### Task 8.3: Full Accounting - Chart of Accounts & General Ledger

- **Objective:** Implement double-entry chart of accounts (Asset, Liability, Equity, Revenue, Expense).
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 1.1.
- **Scope / Files:**
  - `apps/api/src/modules/full-accounting/entities/account-head.entity.ts`
  - `apps/api/src/modules/full-accounting/services/chart-of-accounts.service.ts`
- **Acceptance Criteria & Tests:**
  1. Hierarchical account head tree validation.
  2. Prevents deletion of account heads with posted transaction histories.

---

### Task 8.4: Full Accounting - Double-Entry Journal Vouchers

- **Objective:** Implement balanced journal voucher posting with debit/credit validation.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 8.3.
- **Scope / Files:**
  - `apps/api/src/modules/full-accounting/entities/journal-voucher.entity.ts`
  - `apps/api/src/modules/full-accounting/entities/journal-voucher-item.entity.ts`
  - `apps/api/src/modules/full-accounting/services/journal.service.ts`
- **Acceptance Criteria & Tests:**
  1. Validates `SUM(debit_poisha) == SUM(credit_poisha)`. Unbalanced vouchers throw `400 Bad Request`.
  2. Posted vouchers are immutable. Adjustments require reverse contra-vouchers.

---

### Task 8.5: Full Accounting - Automated Fee Collection Bridge

- **Objective:** Consume `FeePaymentCollectedEvent` to auto-post revenue journal vouchers.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 8.4, Task 5.3.
- **Scope / Files:**
  - `apps/api/src/modules/full-accounting/subscribers/fee-collected.subscriber.ts`
- **Acceptance Criteria & Tests:**
  1. Automatically debits Cash/Bank account and credits Tuition Fee Revenue account upon payment collection.
  2. Reconciles gateway processing fees automatically.

---

### Task 8.6: Payroll - Salary Structures & Monthly Payroll Run

- **Objective:** Calculate monthly staff salaries, provident fund deductions, and generate bank advice sheets.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 8.1, Task 8.4.
- **Scope / Files:**
  - `apps/api/src/modules/payroll/entities/salary-structure.entity.ts`
  - `apps/api/src/modules/payroll/entities/payroll-run.entity.ts`
  - `apps/api/src/modules/payroll/services/payroll.service.ts`
- **Acceptance Criteria & Tests:**
  1. Correctly calculates net pay deducting unpaid leave days from HR module.
  2. Approving payroll automatically generates salary expense journal vouchers in Full Accounting.

---

## 11. Phase 9: Campus Facilities & Operations [Standard Launch]

---

### Task 9.1: Library - Book Cataloging & Dewey Decimal Classification

- **Objective:** Implement physical book cataloging, accession numbering, and barcode label printing.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 1.1.
- **Scope / Files:**
  - `apps/api/src/modules/library/entities/book-title.entity.ts`
  - `apps/api/src/modules/library/entities/book-copy.entity.ts`
  - `apps/api/src/modules/library/services/library-catalog.service.ts`
- **Acceptance Criteria & Tests:**
  1. Enforces unique accession number per book copy within tenant.
  2. Generates Code128 / QR barcode labels for book spines.

---

### Task 9.2: Library - Circulation Desk & Overdue Fine Automation

- **Objective:** Implement barcode-driven book issue, return, and automated late fine calculation.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 9.1, Task 5.1.
- **Scope / Files:**
  - `apps/api/src/modules/library/entities/book-circulation.entity.ts`
  - `apps/api/src/modules/library/services/circulation.service.ts`
- **Acceptance Criteria & Tests:**
  1. Prevents checkout if borrower has reached maximum book borrowing quota.
  2. Returning overdue books emits event adding late fine line item to student invoice.

---

### Task 9.3: Inventory - Stock Supplies & Consumable Requisitions

- **Objective:** Track stationery, examination paper reams, and laboratory consumables.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 8.4.
- **Scope / Files:**
  - `apps/api/src/modules/inventory/entities/inventory-item.entity.ts`
  - `apps/api/src/modules/inventory/entities/stock-consumption.entity.ts`
  - `apps/api/src/modules/inventory/services/inventory.service.ts`
- **Acceptance Criteria & Tests:**
  1. Requisitioning stock decrements quantity and logs department usage.
  2. Triggers low-stock alert when quantity drops below threshold.

---

### Task 9.4: Assets & Maintenance - Fixed Asset Depreciation

- **Objective:** Oversee physical equipment, warranty records, and straight-line depreciation.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 8.4.
- **Scope / Files:**
  - `apps/api/src/modules/assets-maintenance/entities/fixed-asset.entity.ts`
  - `apps/api/src/modules/assets-maintenance/services/asset-depreciation.service.ts`
- **Acceptance Criteria & Tests:**
  1. Asset tagging with barcode generation.
  2. Depreciation runner posts annual depreciation journal entries to Full Accounting.

---

### Task 9.5: Website CMS - Public School Web Portal Builder

- **Objective:** Deliver public-facing responsive website CMS with dynamic notice marquee.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 7.3.
- **Scope / Files:**
  - `apps/api/src/modules/website-cms/entities/cms-page.entity.ts`
  - `apps/api/src/modules/website-cms/services/cms.service.ts`
- **Acceptance Criteria & Tests:**
  1. Serves public pages by slug with custom branding, logo, and photo gallery.
  2. Notice marquee automatically displays active public notices from Communication module.

---

## 12. Phase 10: Logistics, Safety & IoT Edge [Premium Launch]

---

### Task 10.1: Transport - Fleet, Routes & Passenger Manifests

- **Objective:** Manage institutional vehicles, driver rosters, and stop pickup sequences.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 3.3.
- **Scope / Files:**
  - `apps/api/src/modules/transport-gps/entities/vehicle.entity.ts`
  - `apps/api/src/modules/transport-gps/entities/transport-route.entity.ts`
  - `apps/api/src/modules/transport-gps/services/transport.service.ts`
- **Acceptance Criteria & Tests:**
  1. Maps student enrollment to designated route stops and automatically bills transport fee.
  2. Enforces vehicle seating capacity limits during manifest creation.

---

### Task 10.2: Transport - Real-Time GPS Telemetry & PWA Map Tracking

- **Objective:** Ingest live vehicle GPS coordinates and broadcast live bus location to guardian PWA.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 10.1.
- **Scope / Files:**
  - `apps/api/src/modules/transport-gps/services/telemetry-ingress.service.ts`
  - `apps/api/src/modules/transport-gps/gateways/vehicle-telemetry.gateway.ts`
- **Acceptance Criteria & Tests:**
  1. Ingests high-frequency GPS telemetry (every 5 seconds) buffered via Redis.
  2. Guardians receive live bus location and dynamic ETA updates via WebSocket/SSE.

---

### Task 10.3: Device Integration - Local IoT Bridge Agent Scaffold

- **Objective:** Build standalone Go / Node daemon for on-campus biometric and RFID hardware syncing.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 4.2.
- **Scope / Files:**
  - `apps/bridge-agent/` (Standalone daemon)
  - `apps/api/src/modules/device-integration/`
- **Acceptance Criteria & Tests:**
  1. Bridge agent connects to ZKTeco / Hikvision hardware over LAN, storing punches in local SQLite buffer.
  2. Batches punches to cloud via mTLS; buffers safely during 7-day internet outages without data loss.

---

### Task 10.4: Device Integration - Cloud Punch Ingestion & Deduplication

- **Objective:** Ingest hardware raw punch streams and pipe to Attendance engine with deduplication.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 10.3.
- **Scope / Files:**
  - `apps/api/src/modules/device-integration/entities/raw-punch-log.entity.ts`
  - `apps/api/src/modules/device-integration/services/punch-processor.service.ts`
- **Acceptance Criteria & Tests:**
  1. Deduplicates multiple card taps within a 60-second window.
  2. Resolves RFID card to student or staff ID and updates attendance status automatically.

---

### Task 10.5: Hostel - Dormitory Allocation & Mess Management

- **Objective:** Administer residential hostel beds, mess meal billing, and digital gate passes.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 3.3, Task 5.1.
- **Scope / Files:**
  - `apps/api/src/modules/hostel/entities/hostel-building.entity.ts`
  - `apps/api/src/modules/hostel/entities/hostel-allotment.entity.ts`
  - `apps/api/src/modules/hostel/services/hostel.service.ts`
- **Acceptance Criteria & Tests:**
  1. Allocates beds ensuring no bed is double-booked; links rent to monthly fee invoice.
  2. Digital gate pass workflow requires guardian verification before security guard check-out.

---

## 13. Phase 11: Digital Learning, Student Welfare & Commercial Services [Premium Launch]

---

### Task 11.1: Homework - Assignment Distribution & Digital Submissions

- **Objective:** Manage digital homework worksheets, student photo uploads, and teacher annotations.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 2.3.
- **Scope / Files:**
  - `apps/api/src/modules/homework/entities/homework-assignment.entity.ts`
  - `apps/api/src/modules/homework/entities/homework-submission.entity.ts`
  - `apps/api/src/modules/homework/services/homework.service.ts`
- **Acceptance Criteria & Tests:**
  1. Teachers upload PDF/image worksheets; students submit photos via mobile PWA.
  2. Files stored in S3-compatible private buckets with presigned access.

---

### Task 11.2: LMS - Online Courses & Timed Auto-Graded Quizzes

- **Objective:** Build digital course lessons, interactive question banks, and randomized online quizzes.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 2.3.
- **Scope / Files:**
  - `apps/api/src/modules/lms-online-exams/entities/online-quiz.entity.ts`
  - `apps/api/src/modules/lms-online-exams/entities/question-bank.entity.ts`
  - `apps/api/src/modules/lms-online-exams/services/quiz-engine.service.ts`
- **Acceptance Criteria & Tests:**
  1. Randomizes questions per student attempt and enforces timer countdown.
  2. Automatically grades MCQ answers upon submission and updates student gradebook.

---

### Task 11.3: Canteen POS - Touch Terminal & RFID Cashless Wallets

- **Objective:** Operate campus cafeteria point-of-sale with student RFID card wallet deductions.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 10.4, Task 5.3.
- **Scope / Files:**
  - `apps/api/src/modules/canteen-pos/entities/canteen-item.entity.ts`
  - `apps/api/src/modules/canteen-pos/entities/student-wallet.entity.ts`
  - `apps/api/src/modules/canteen-pos/services/canteen-pos.service.ts`
- **Acceptance Criteria & Tests:**
  1. Tapping student RFID card checks wallet balance and enforces daily spending limit.
  2. Depletes canteen inventory items and posts cash/wallet transactions to ledger.

---

### Task 11.4: Student Welfare - Counseling Case Notes & Health Profiles

- **Objective:** Track restricted health metrics, chronic illnesses, and confidential counseling sessions.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 3.1.
- **Scope / Files:**
  - `apps/api/src/modules/student-welfare/entities/student-health-profile.entity.ts`
  - `apps/api/src/modules/student-welfare/entities/counseling-session.entity.ts`
  - `apps/api/src/modules/student-welfare/services/welfare.service.ts`
- **Acceptance Criteria & Tests:**
  1. Counseling case notes encrypted at application level with restricted RBAC.
  2. **Security Test:** General teachers and accountants attempting to read counseling notes receive `403 Forbidden`. Every read by authorized counselor logged to `audit_logs`.

---

## 14. Phase 12: Enterprise, Intelligence & Extensibility [Enterprise Launch]

---

### Task 12.1: Multi-Branch - Group Governance & Student Transfers

- **Objective:** Manage multi-campus networks with cross-branch transfers and consolidated financial views.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 1.1, Task 8.3.
- **Scope / Files:**
  - `apps/api/src/modules/multi-branch/entities/branch.entity.ts`
  - `apps/api/src/modules/multi-branch/entities/inter-branch-transfer.entity.ts`
  - `apps/api/src/modules/multi-branch/services/multi-branch.service.ts`
- **Acceptance Criteria & Tests:**
  1. Network chairman can view aggregated revenue and enrollment across all branches.
  2. Moving a student between branches preserves historical transcripts and clears financial balances.

---

### Task 12.2: AI Features - At-Risk Student Predictive Analytics

- **Objective:** Machine learning/rules model flagging students vulnerable to academic failure or dropout.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 4.2, Task 6.3, Task 5.2.
- **Scope / Files:**
  - `apps/api/src/modules/ai-features/entities/ai-risk-assessment.entity.ts`
  - `apps/api/src/modules/ai-features/services/risk-scoring.service.ts`
- **Acceptance Criteria & Tests:**
  1. Scans attendance trends, fee delays, and declining marks to compute risk score (0.0 to 1.0).
  2. Renders actionable intervention recommendations for class teachers and principals.

---

### Task 12.3: AI Features - Bangla Report Card Narrative Generator

- **Objective:** AI generation of natural, constructive report card remarks in Unicode Bangla.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 6.3.
- **Scope / Files:**
  - `apps/api/src/modules/ai-features/services/bangla-remark-generator.service.ts`
- **Acceptance Criteria & Tests:**
  1. Synthesizes student academic strengths and areas of improvement into grammatically sound Bangla prose.
  2. Teacher must explicitly review and accept or edit remark before publication.

---

### Task 12.4: Reporting - Statutory Government Exports (BANBEIS / EMIS)

- **Objective:** Generate official BANBEIS, EMIS, and BTEB compliance reports in standardized Excel/XML.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 3.3, Task 6.3, Task 8.1.
- **Scope / Files:**
  - `apps/api/src/modules/reporting-govt/services/banbeis-export.service.ts`
  - `apps/api/src/modules/reporting-govt/services/emis-export.service.ts`
- **Acceptance Criteria & Tests:**
  1. Compiles institutional demographics, gender ratios, teacher qualifications, and results into official BANBEIS format.
  2. Validates against government schema before export.

---

### Task 12.5: Subscription Billing - Platform Metering & Invoicing

- **Objective:** Automated SaaS tenant billing based on active student seats and SMS consumption.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 1.1, Task 7.1.
- **Scope / Files:**
  - `apps/api/src/modules/subscription-billing/services/saas-billing.service.ts`
  - `apps/api/src/modules/subscription-billing/workers/metering.worker.ts`
- **Acceptance Criteria & Tests:**
  1. Monthly cron tallies active enrolled students and SMS usage beyond plan quota.
  2. Generates SaaS invoice and charges institutional owner via commercial payment gateway.

---

### Task 12.6: Public API & Webhooks - Partner Integration Framework

- **Objective:** Expose scoped REST API endpoints and outbound signed webhooks for third-party systems.
- **MVP:** `[POST-MVP]`
- **Dependencies:** Task 1.6.
- **Scope / Files:**
  - `apps/api/src/modules/public-api/entities/api-key.entity.ts`
  - `apps/api/src/modules/public-api/entities/webhook-endpoint.entity.ts`
  - `apps/api/src/modules/public-api/services/webhook-dispatcher.service.ts`
- **Acceptance Criteria & Tests:**
  1. API keys hashed via Argon2id with granular permission scopes.
  2. Dispatches signed HMAC-SHA256 webhooks for domain events with exponential backoff retries.

---

## 15. Explicit Implementation Assumptions

1. **Test-Driven Security:** Every task must implement automated negative security tests verifying that cross-tenant access attempts fail, IDOR exploits are blocked, and invalid inputs are rejected with allowlist validation schemas.
2. **Sequential Integrity:** Tasks marked `[MVP]` must be completed and passing 100% of integration tests before initiating any `[POST-MVP]` tasks.
3. **Database Migration Standard:** Migrations are purely additive during development; breaking schema changes require versioned migration scripts and rollback plans.
4. **Localization Test Harness:** All testing fixtures and seed data must include authentic Bangla Unicode characters and Arabic text to verify database encoding and collation behavior early.
5. **No Direct Table Coupling:** Any task found performing direct SQL joins across another module's proprietary domain tables will be rejected during code review; domain event subscribers or public service interfaces must be used instead.
