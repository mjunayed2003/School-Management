# Frontend Staff Dashboard Modules

**Location:** `/frontend/src/app/(dashboard)`  
**Stack:** Next.js 15 App Router, React 19, TypeScript strict (`exactOptionalPropertyTypes`), Tailwind CSS v3, Playwright, Vitest.

---

## 1. Architectural Overview & Navigation

The staff dashboard provides an administrative and pedagogical management interface for KG, schools, madrasas, colleges, and polytechnics in Bangladesh. All actions enforce strict server-side authorization while using the `<Can>` authorization component for ergonomic client-side permission gating.

> **Client Data Caching**: `apiClient` (`src/lib/api-client.ts`) caches safe `GET` responses in JS heap memory (host-scoped, 5-minute TTL, in-flight request deduplication) so navigating across dashboard pages does not trigger redundant API calls. Any `POST`/`PUT`/`PATCH`/`DELETE` automatically invalidates the affected module's cache and dependent modules; explicit Refresh buttons call `clearApiCache(...)`; logout, branch switching, and session expiration immediately wipe all cached entries; and auth/audit/PII-reveal/PDF routes are never cached.

```
frontend/src/app/(dashboard)/
├── layout.tsx                (Responsive sidebar with mobile slide-over drawer and filtered navigation)
├── page.tsx                  (Dashboard overview with quick summary metric cards)
├── setup/
│   ├── page.tsx              (Modular setup coordinator gated by academic/grading/feeconfig/branding permissions)
│   └── _components/          (SummaryCards, AcademicSetupTab, TemplatesSetupTab, GradingSetupTab, FeesSetupTab, BrandingSetupTab, Modals)
├── people/
│   └── page.tsx              (Students list, PII masked reveal with audit log, teachers, guardians, bulk import)
├── admissions/
│   └── page.tsx              (Cycles, applications list, workflow review/reject, merit list freeze, enroll)
├── attendance/
│   └── page.tsx              (Fast bulk attendance marking with large touch targets, rotating QR, leave approvals)
├── finance/
│   └── page.tsx              (Student search & fee collection, money receipt with QR, due list, maker-checker, cash-book)
├── exams/
│   └── page.tsx              (Exam schedules, keyboard-friendly marks grid, publish workflow, amend flow, report cards)
├── notifications/
│   └── page.tsx              (Prepaid SMS wallet balance, top-up records, Unicode/GSM-7 segment calculator, send logs)
├── certificates/
│   ├── page.tsx              (Modular certificates coordinator gated by certificate.* permissions)
│   └── _components/          (CertificatesSummaryCards, CertificatesRequestsTab, CertificatesVerifyTab)
├── id-cards/
│   ├── page.tsx              (Modular ID cards coordinator gated by idcard.generate permission)
│   └── _components/          (IdCardsSummaryCards, IdCardsGeneratorTab, IdCardsRegistryTab)
├── users/
│   └── page.tsx              (User invitation, role assignments, bounded custom role editor, audit trail viewer)
└── settings/
    ├── security/page.tsx     (Password management matching backend policy & session invalidation warning)
    └── sessions/page.tsx     (Active user sessions with IP, device, Asia/Dhaka timestamps, and revocation)
```

---

## 2. Module Implementations & Security Protections

### 2.1 Academic Setup & Templates (`/dashboard/setup`)

- **Permissions**: Top-level `<Can anyPermissions={['academic.manage', 'grading.manage', 'feeconfig.manage', 'branding.manage']}>` plus per-tab `<Can>` enforcement; API calls fire only for permitted scopes.
- **Curriculum Templates**: Live template blueprint previews (`GET /api/v1/academic-structure/templates/preview/:type`) and confirmed application (`POST /api/v1/academic-structure/templates/apply`) for School, Madrasa, College, KG, and Polytechnic.
- **Live Grading Scales & Policies**: Backed by `/api/v1/grading/scales*` and `/api/v1/grading/policies` with fixed-point integer precision (`minPercentage`, `maxPercentage`, `gradePoint`, `passMarkPercentage` stored in hundredths).
- **Fee Heads, Class Tuition & Branding**: Minor-unit (poisha) fee plan assignment, fee heads CRUD, and bilingual institution branding/logo management (`/api/v1/fee-structure/*`, `/api/v1/branding*`).
- **Safety**: Applying curriculum templates, deleting scales, subjects, or fee heads requires explicit confirmation via `<ConfirmDialog>`.

### 2.2 People & PII Protection (`/dashboard/people`)

- **Permissions**: `student.read`, `teacher.read`, `guardian.read`, `import.run`, `pii.reveal`.
- **Server-Side Pagination & Filters**: List filtered by level, section, and search query.
- **Masked PII & Audited Reveal**:
  - Student mobile numbers and National ID / Birth Registration numbers are masked by default (`017****5678`, `2008**********123`).
  - Clicking "উন্মোচন করুন (Reveal)" opens a warning dialog stating that the reveal action, user ID, IP address, and timestamp will be permanently logged in the audit ledger.
  - Requires `pii.reveal` permission; audited in `audit_logs` table upon execution.
- **Bulk Import Wizard**:
  - 4-step wizard: File Upload (.csv, .xlsx) → Dry-run report (validation errors and warnings) → Confirmation commit → Rollback capability.

### 2.3 Admissions Management (`/dashboard/admissions`)

- **Permissions**: `admission.read`, `admission.manage`, `admission.review`, `admission.enroll`.
- **Workflow**: `SUBMITTED` → `UNDER_REVIEW` → `MERIT_LIST` → `ENROLLED` / `REJECTED`.
- **Merit List Freeze**: Automated rank calculation by score and age; freezing merit list locks ranks against tampering.
- **Enrollment**: Converts accepted applicant into active student profile with allocated section and class roll.

### 2.4 Mobile-First Attendance (`/dashboard/attendance`)

- **Permissions**: `attendance.read`, `attendance.mark`, `leave.approve`.
- **Fast Bulk Marking**:
  - Large tap targets (minimum 44x44px touch targets) for `PRESENT`, `ABSENT`, `LATE`, and `LEAVE`.
  - Quick action: "✓ সবাইকে উপস্থিত চিহ্নিত করুন" (Mark all present) to expedite roll call in large classrooms.
- **Rotating QR Token**: Live animated countdown with 30-second HMAC token rotation to prevent screenshot sharing or proxy check-in.
- **Staff Leave Approvals**: Review queue for medical and casual leave requests.

### 2.5 Finance & Money Receipt Generation (`/dashboard/finance`)

- **Permissions**: `invoice.read`, `invoice.generate`, `payment.collect`, `payment.approve`, `report.finance`.
- **Strict Role Isolation**: Teachers and non-finance staff without `invoice.read` cannot see financial menus, invoices, or collection screens (verified via Playwright test).
- **Payment Collection**:
  - Allocation across itemized unpaid fee heads.
  - Generates verifiable sequential money receipt with embedded QR token and printable layout.
- **Maker-Checker Queue**: Waivers and refunds require two-person verification; makers cannot self-approve.
- **Cash-Book Closing**: End-of-day reconciliation closing all registers before ledger lock.

### 2.6 Exams & Marks Entry Grid (`/dashboard/exams`)

- **Permissions**: `exam.manage`, `marks.enter`, `marks.review`, `results.publish`, `results.amend`, `results.read`.
- **Keyboard-Friendly Grid**: Arrow key, Tab, and Enter navigation between student marks inputs.
- **Validation**: Strict boundary check preventing scores exceeding `maxMarks` (e.g. 0 to 100) or negative inputs.
- **Published Results Immutability**:
  - Published results are immutable.
  - Amendments require `results.amend` permission, mandatory written reason, and a second reviewer approval note.

### 2.7 Notifications & Unicode SMS Segment Calculator (`/dashboard/notifications`)

- **Permissions**: `notification.read`, `notification.send`, `wallet.manage`.
- **SMS Wallet**: Integer poisha balance calculation (no floats) with prepaid balance tracking.
- **Segment Calculator**: Live calculation of character limits:
  - English GSM-7: 160 characters single, 153 characters multipart.
  - Bengali / Unicode UCS-2: 70 characters single, 67 characters multipart.

### 2.8 Users, Roles & Security Audit (`/dashboard/users`)

- **Permissions**: `security.manage`.
- **Invitation**: Invites staff with designated roles (`TEACHER`, `ACCOUNTANT`, `PRINCIPAL`).
- **Bounded Role Editor**: **Privilege Escalation Prevention** — A user configuring a custom role can only select permissions that they themselves possess.
- **Central Audit Viewer**: Filterable by action (`PII_REVEAL`, `PAYMENT_COLLECT`, `RESULTS_PUBLISH`), IP address, actor, and change summary.

---

## 3. Automated Test Coverage

1. **Playwright E2E (`frontend/e2e/staff-screens.spec.ts`)**:
   - `1. Critical Path: Marks Entry Grid with keyboard navigation & validation`
   - `2. Critical Path: Fee Collection & Money Receipt Generation with QR`
   - `3. Critical Path: Fast Attendance Marking with large touch targets`
   - `4. Critical Path: Results Review & Publish with Confirmation Dialog`
   - `5. Access Control: A Teacher cannot see or access finance screens`

2. **Vitest Unit & Integration (`frontend/src/tests/staff-screens.spec.tsx`)**:
   - `<Can>` boundary enforcement for teachers on finance pages.
   - Marks input validation against maximum allowed scores.
   - Bulk attendance state mutations.
   - PII reveal confirmation modal audit notification.
