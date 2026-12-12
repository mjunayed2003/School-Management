# Student Lifecycle Management (`promotion`, `certificates`, `id-cards`)

## 1. Overview & Architectural Principles

The Student Lifecycle management suite handles year-end transitions, official institutional certification, and physical campus identification credentials across KG, schools, colleges, madrasas, and polytechnics in Bangladesh:

1. **Promotion Engine (`backend/src/modules/promotion`)**:
   - Manages year-end student progression per level/section.
   - Evaluates academic standing against configurable tenant rules (`PROMOTE`, `REPEAT`, `TRANSFER_OUT`, `PASS_OUT`) combining published examination GPA/pass status, cumulative attendance thresholds, and financial dues clearance status (`ALLOW_WITH_WARNING` vs `BLOCK`).
   - Generates interactive, non-destructive **previews** (`PREVIEWED` state) with manual staff overrides and audited reason requirements.
   - Executes atomic batched commits that generate **NEW** `student_enrollments` records for the upcoming academic year, preserving historical records permanently.
   - Enforces configurable section and roll assignment rules (`MERIT_ORDER`, `ALPHABETICAL`, `KEEP_SECTION`).
   - Supports a configurable rollback window (e.g., 7 days) that is strictly blocked if any dependent data (attendance records, exam marks, invoices) has been generated in the new academic year.
   - Idempotent: re-submitting a committed batch returns the existing batch status with `isAlreadyCommitted: true` and never creates duplicate enrollments.

2. **Certificates & Verification (`backend/src/modules/certificates`)**:
   - Manages institutional certification types as data: Transfer Certificate (`TRANSFER_CERTIFICATE` / TC), Testimonial (`TESTIMONIAL`), Character Certificate (`CHARACTER_CERTIFICATE`), Bonafide Certificate (`BONAFIDE`), and Study Certificate (`STUDY_CERTIFICATE`).
   - Generates gap-free sequential numbers per tenant per type (e.g. `TC-2026-00001`, `BON-2026-00001`) via exclusive row-level locking on `certificate_counters`, verified under 50 concurrent issuance operations.
   - Formal maker-checker approval workflow: `REQUESTED` $\rightarrow$ `REVIEWED` $\rightarrow$ `APPROVED` $\rightarrow$ `ISSUED`.
   - Security rule: The requester **CANNOT** approve their own certificate request (`approvedById !== requestedById`).
   - Transfer Certificate (TC) checks that outstanding student dues are zero before request/issuance, and automatically marks the student's status as `TRANSFERRED` upon issuance.
   - Public, rate-limited verification endpoint (`/api/v1/certificates/public/verify/:code`) matching high-entropy 32-hex codes, returning strictly minimal non-PII verification status (`VALID` or `REVOKED` with reason) to defeat enumeration attacks.
   - Branded bilingual (Bangla / English) print-ready landscape A4 PDF generation using `pdf-lib` and `NotoSansBengali`, featuring dynamic watermarks for duplicate copies (`isDuplicate`).

3. **ID Cards & Cryptographic Security (`backend/src/modules/id-cards`)**:
   - Generates print-ready CR80 PVC format (85.6mm x 53.98mm) ID cards with Front (photo box, name, student code / designation, class/section/roll, blood group, validity) and Back (rules, emergency contact, signature, QR code) layouts.
   - Generates batch multi-page PDFs for entire sections matching duplex PVC printers.
   - **QR Security Rule**: The embedded QR code contains **ONLY** an opaque HMAC-SHA256 signed token (`payload.signature`) encoding zero personal data (only `cardId`, `tenantId`, `expiresAt`, `nonce`).
   - Lost/Damaged deactivation workflow: Once a card is marked `DEACTIVATED`, scanning its token instantly rejects it (`isValid: false, status: 'DEACTIVATED'`).
   - Reissue workflow: Generates a new card and invalidates previous tokens (`status: 'REPLACED'`).

---

## 2. Permissions Matrix

| Permission            | Description                                                                          | Allowed Roles                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `promotion.run`       | Configure rules, run previews, apply overrides, and commit promotion batches         | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`                                                          |
| `promotion.rollback`  | Rollback a committed promotion batch within the rollback window                      | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`                                                          |
| `certificate.request` | Submit a certificate request for a student (guardians restricted to linked children) | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`, `HEADMASTER`, `TEACHER`, `STAFF`, `GUARDIAN`, `STUDENT` |
| `certificate.approve` | Review and approve certificate requests (Maker-checker enforced)                     | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`, `HEADMASTER`                                            |
| `certificate.issue`   | Issue approved certificates and allocate sequential gap-free numbers                 | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`, `HEADMASTER`, `ACCOUNTANT`, `STAFF`                     |
| `certificate.revoke`  | Revoke an issued certificate with audited justification                              | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`, `HEADMASTER`                                            |
| `idcard.generate`     | Generate batch/single ID cards, deactivate lost cards, reissue cards                 | `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`, `HEADMASTER`, `STAFF`                                   |

---

## 3. Database Schema & Tables

All tables are tenant-owned, have `tenant_id NOT NULL`, RLS enabled and forced, composite foreign keys `(tenant_id, ...)`, and are granted to `app_runtime`:

### 3.1 `promotion_rules`

Defines academic and financial thresholds for moving students from one level to the next.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `from_level_id`, `to_level_id` (Composite FKs to `levels`)
- `min_attendance_percentage` (FLOAT, default 75)
- `require_passing_result` (BOOLEAN, default true)
- `unpaid_dues_action` (`ALLOW_WITH_WARNING`, `BLOCK`)
- `section_assignment_rule` (`MERIT_ORDER`, `ALPHABETICAL`, `KEEP_SECTION`)
- `rollback_window_days` (INT, default 7)
- `is_active` (BOOLEAN, default true)

### 3.2 `promotion_batches`

Tracks execution state and cohort counters of year-end promotions.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `batch_number` (VARCHAR(50), e.g. `PROM-2026-0001`)
- `from_academic_year_id`, `to_academic_year_id` (Composite FKs)
- `from_level_id`, `from_section_id` (Composite FKs)
- `status` (`PREVIEWED`, `COMMITTED`, `ROLLED_BACK`)
- `total_students`, `promoted_count`, `repeated_count`, `transferred_count`, `passed_out_count`
- `committed_at`, `committed_by_id`, `rolled_back_at`, `rolled_back_by_id`, `rollback_reason`

### 3.3 `promotion_student_actions`

Individual student proposals and manual overrides within a promotion batch.

- `id` (UUID PK)
- `tenant_id`, `batch_id` (Composite FK to `promotion_batches`)
- `student_id` (Composite FK to `students`)
- `action` (`PROMOTE`, `REPEAT`, `TRANSFER_OUT`, `PASS_OUT`)
- `from_level_id`, `from_section_id`, `from_roll_number`
- `target_level_id`, `target_section_id`, `target_roll_number`
- `exam_gpa`, `is_exam_pass`, `attendance_percentage`, `due_amount_poisha`
- `is_overridden` (BOOLEAN), `override_reason`, `overridden_by_id`
- `created_enrollment_id` (UUID, points to new enrollment for atomic rollback)

### 3.4 `certificate_counters`

Maintains gap-free sequential numbers per tenant and certificate type under row-level lock.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `type_code` (`TRANSFER_CERTIFICATE`, `TESTIMONIAL`, `CHARACTER_CERTIFICATE`, `BONAFIDE`, `STUDY_CERTIFICATE`)
- `prefix` (VARCHAR(10))
- `last_number` (BIGINT, default 0)

### 3.5 `certificate_templates`

Tenant-customizable bilingual wording and requirements for certificates.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `type_code` (Enum)
- `title_bn`, `title_en` (VARCHAR(255))
- `body_template_bn`, `body_template_en` (TEXT)
- `require_dues_cleared` (BOOLEAN)
- `is_default` (BOOLEAN)

### 3.6 `certificate_records`

Audit record of every issued, approved, or revoked certificate.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `certificate_number` (VARCHAR(50), Unique per tenant)
- `type_code` (Enum)
- `student_id` (Composite FK to `students`)
- `academic_year_id` (Nullable Composite FK)
- `status` (`REQUESTED`, `REVIEWED`, `APPROVED`, `ISSUED`, `REVOKED`)
- `verification_code` (VARCHAR(64) Unique, high-entropy 32-hex string)
- `is_duplicate` (BOOLEAN), `duplicate_count` (INT)
- `reason`, `revocation_reason`
- `requested_by_id`, `reviewed_by_id`, `approved_by_id`, `issued_by_id`, `revoked_by_id`

### 3.7 `id_card_records`

Physical card lifecycle tracking for students and staff.

- `id` (UUID PK)
- `tenant_id` (UUID, RLS forced)
- `card_number` (VARCHAR(50), Unique per tenant)
- `card_holder_type` (`STUDENT`, `STAFF`)
- `student_id`, `user_id`, `academic_year_id`, `section_id` (Composite FKs)
- `opaque_signed_token` (VARCHAR(255) Unique, base64url HMAC token)
- `status` (`ACTIVE`, `DEACTIVATED`, `REPLACED`, `EXPIRED`)
- `issue_date`, `expiry_date` (DATE)
- `reissued_count` (INT), `previous_card_id` (UUID)
- `deactivation_reason`, `deactivated_at`, `deactivated_by_id`, `generated_by_id`

---

## 4. API Endpoints

### 4.1 Promotion Endpoints (`/api/v1/promotion`)

- `POST /rules`: Save/update level promotion rule (`promotion.run`)
- `GET /rules/:levelId`: Retrieve level rule
- `POST /preview`: Generate batch preview proposals (`promotion.run`)
- `POST /batches/:batchId/override`: Override student action with reason (`promotion.run`)
- `POST /commit`: Commit promotion batch and create enrollments (`promotion.run`)
- `POST /rollback`: Rollback committed batch within window if no dependent data (`promotion.rollback`)
- `GET /batches/:batchId`: Retrieve batch summary and student action log

### 4.2 Certificates Endpoints (`/api/v1/certificates`)

- `GET /public/verify/:code`: **Public rate-limited endpoint** returning minimal non-PII verification status
- `POST /templates`: Save/update tenant certificate template (`certificate.approve`), managed via `/dashboard/certificates` **Bilingual Templates** tab alongside the Request/Approval Queue and Issued Registry tabs (`_components/`)
- `GET /templates/:typeCode`: Get certificate template
- `GET /`: List certificates with server-side pagination and filters (IDOR protected)
- `POST /requests`: Request a certificate (`certificate.request`, IDOR checks for guardians)
- `POST /:id/review`: Review a certificate request (`certificate.approve`)
- `POST /:id/approve`: Approve certificate request (Maker-checker enforced)
- `POST /:id/issue`: Issue certificate, generate gap-free number, update TC transfer status, or issue audited Duplicate Copy (`isDuplicate: true`) (`certificate.issue`)
- `POST /:id/revoke`: Revoke certificate with reason (`certificate.revoke`)
- `GET /:id/pdf`: Streams generated certificate PDF strictly when `status === 'ISSUED'` and after enforcing Guardian/Student IDOR ownership checks.
- `GET /:id/pdf`: Stream landscape A4 print-ready PDF with QR code and duplicate watermark

### 4.3 ID Cards Endpoints (`/api/v1/id-cards`)

- `GET /public/verify?token=...`: **Public rate-limited endpoint** verifying opaque signed QR token
- `POST /generate/section`: Generate batch ID cards for enrolled students in a section (`idcard.generate`)
- `POST /generate/single`: Generate single student or staff ID card (`idcard.generate`)
- `POST /:id/deactivate`: Deactivate lost or damaged card (`idcard.generate`)
- `POST /:id/reissue`: Reissue replacement card (`idcard.generate`)
- `GET /`: List cards with pagination and status filters (`idcard.generate` RBAC; omits staff `email` PII)
- `GET /:id/pdf`: Download single CR80 front/back PDF (`idcard.generate` RBAC; requires `ACTIVE` status)
- `GET /section/batch-pdf`: Download duplex batch PDF for entire section (`idcard.generate` RBAC)

> **PDF Runtime & Secret Safety**: `IdCardTokenService` fails closed at startup unless `jwtAccessSecret` is configured (zero hardcoded fallback keys). `IdCardPdfService` bundles `regenerator-runtime`, applies a `@pdf-lib/fontkit` GPOS null-anchor compatibility guard, and automatically selects Unicode/Bengali font faces for non-Latin names/headers so bilingual CR80 cards never crash on glyph encoding.

---

## 5. Security & Verification Tests

The test suite in `backend/src/modules/promotion/tests/lifecycle-security.spec.ts` verifies:

1. **Promotion preview matches commit**: Evaluated proposals match generated enrollments.
2. **Double commit creates no duplicates**: Batch execution is idempotent; repeat commits return `isAlreadyCommitted: true`.
3. **Enrollment history preserved**: New enrollment rows are created in target academic year; source year rows remain unchanged.
4. **Rollback blocked once dependent data exists**: Blocked with `BadRequestException` if attendance, marks, or invoices exist.
5. **Certificate numbers gap-free under 50 concurrent issues**: Verified via `CertificateCounterService` atomic row locks.
6. **Maker-checker policy enforced**: Requester cannot approve their own certificate request (`ForbiddenException`).
7. **Revocation verification**: Revoked certificate presents invalid status and displays the revocation reason.
8. **Anti-enumeration & Minimal PII**: Random verification codes return `NOT_FOUND`; valid results return zero sensitive PII (no NID, phone, DOB, or health data).
9. **Deactivated ID token rejection**: Scanned opaque token of a lost or deactivated card is immediately rejected.
10. **IDOR protection**: Guardians cannot request or view certificates belonging to unlinked children.
11. **Cross-tenant isolation**: Tenant B cannot access, approve, issue, or rollback Tenant A records.
12. **Fail-closed ID card signing & RBAC**: `IdCardTokenService` rejects missing `jwtAccessSecret`, `IdCardPermissionGuard` denies `STUDENT`/`GUARDIAN`/`TEACHER`, `listCards` excludes staff email PII, and `getIdCardPdf` blocks PDF download for deactivated cards while safely rendering bilingual CR80 PDFs.
