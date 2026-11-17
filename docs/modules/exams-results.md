# Examination & Results Module (`backend/src/modules/exams`)

## 1. Overview & Architectural Principles

The **Examination & Results Module** manages exam routines, marks distribution, teacher marks entry, multi-level review workflows, grading calculations via the core Grading Engine, result publication, and bilingual (Bangla/English) branded report card PDF generation with cryptographic QR verification.

### Core Guarantees:

1. **Assigned Subject Teacher Scoping**: Teachers can only enter marks for sections and subjects they are explicitly assigned to teach (`SectionSubjectTeacher`). Administrative attempts to cross boundaries are rejected with `403 Forbidden`.
2. **Pre-Publication Workflow**: Marks progress through discrete, audited stages: `DRAFT` (teacher) $\rightarrow$ `SUBMITTED` (teacher) $\rightarrow$ `REVIEWED` / `LOCKED` (class teacher / head) $\rightarrow$ `PUBLISHED` (principal / owner).
3. **Post-Publication Immutability & Maker-Checker Amendment**: Once results are published, direct database or API edits are strictly forbidden. Modifications require the `results.amend` permission, a written justification, a two-person maker-checker flow (`approvedById !== requestedById`), automatic recalculation via the Grading Engine, and an append-only audit trail with old and new values.
4. **Frozen Grading Policy Version**: The exact grading policy version used during publication is locked and permanently stamped on each student result record (`gradingPolicyVersion`), preventing retrospective recalculations from altering historical grades.
5. **Anti-IDOR Portal Scoping**: Students and guardians can only see published results belonging to themselves or their verified linked children. Unpublished results return `404 Not Found` (never leaking existence).
6. **Cryptographic QR Verification**: Report cards include high-entropy verification codes (`vrf_<hex>`) and HMAC-SHA256 signatures validated in constant time. The public verification endpoint exposes only minimal non-PII result summary data and is strictly rate-limited.
7. **Multi-Tenant Row-Level Security**: All 6 tables have `tenant_id` NOT NULL, RLS enabled & forced with PostgreSQL policies, and composite foreign keys `(tenant_id, ...)`.

---

## 2. Permissions & Role Matrix

| Permission        | Description                                                      | Allowed Roles                                                             |
| ----------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `exam.manage`     | Create/update exams, routines, schedules, and marks distribution | `OWNER`, `PRINCIPAL`, `ADMIN`, `SUPER_ADMIN`                              |
| `marks.enter`     | Enter and update marks for assigned subject and section          | `TEACHER`, `CLASS_TEACHER`, `PRINCIPAL`, `ADMIN`, `SUPER_ADMIN`           |
| `marks.review`    | Review submitted marks and lock marks submission workflows       | `CLASS_TEACHER`, `PRINCIPAL`, `ADMIN`, `SUPER_ADMIN`                      |
| `results.publish` | Execute final cohort grading calculations and publish to portal  | `PRINCIPAL`, `OWNER`, `ADMIN`, `SUPER_ADMIN`                              |
| `results.amend`   | Request or approve maker-checker amendments on published results | `PRINCIPAL`, `OWNER`, `ADMIN`                                             |
| `results.read`    | View published results, report cards, and student merit lists    | `TEACHER`, `CLASS_TEACHER`, `STUDENT` (self), `GUARDIAN` (child), `ADMIN` |

---

## 3. Database Schema & Tables

### 3.1 `exams`

Defines an examination event (e.g. "Annual Examination 2026", "Term 1 Exam", "Class Test 2").

- `id` (UUID PK)
- `tenant_id` (UUID, RLS enforced)
- `academic_year_id` (Composite FK)
- `term_id` (Nullable Composite FK)
- `name` (VARCHAR(150))
- `exam_type` (`CLASS_TEST`, `TERM`, `FINAL`, `BOARD_STYLE`)
- `start_date`, `end_date` (DATE)
- `grading_policy_id` (Composite FK to `grading_policies`)
- `status` (`DRAFT`, `SCHEDULED`, `ONGOING`, `COMPLETED`)

### 3.2 `exam_schedules`

Defines the exam routine and subject component marks distribution for a specific level or section.

- `id` (UUID PK)
- `tenant_id` (UUID)
- `exam_id` (Composite FK)
- `level_id`, `section_id` (Composite FKs)
- `subject_id` (Composite FK)
- `exam_date` (DATE), `start_time`, `end_time` (VARCHAR(10))
- `room_number` (VARCHAR(50))
- `max_marks` (INTEGER, in hundredths, e.g. 10000 = 100.00)
- `pass_marks` (INTEGER, in hundredths, e.g. 3300 = 33.00)
- `marks_distribution` (JSONB: component IDs, names, component maxMarks, component passMarks)

### 3.3 `exam_marks_submissions`

Tracks marks entry status per exam schedule / section / subject / teacher.

- `id` (UUID PK)
- `status` (`DRAFT`, `SUBMITTED`, `REVIEWED`, `LOCKED`)
- `teacher_id` (UUID Composite FK)
- `submitted_at`, `submitted_by_id`
- `reviewed_at`, `reviewed_by_id`, `review_notes`

### 3.4 `exam_marks`

Individual student scores per subject and components.

- `id` (UUID PK)
- `exam_id`, `exam_schedule_id`, `student_id`, `subject_id`
- `component_marks` (JSONB)
- `total_obtained`, `total_max` (INTEGER, hundredths)
- `grade_point` (INTEGER, hundredths: 500 = 5.00)
- `letter_grade` (VARCHAR(10))
- `is_pass`, `is_absent`, `is_withheld` (BOOLEAN)
- `entered_by_id` (UUID)

### 3.5 `exam_results`

Overall published cohort outcome with tabulation snapshot.

- `id` (UUID PK)
- `student_id`, `exam_id`
- `grading_policy_id`, `grading_policy_version`
- `total_max_marks`, `total_obtained_marks`
- `gpa` (INTEGER, hundredths)
- `letter_grade` (VARCHAR(10))
- `is_pass` (BOOLEAN)
- `merit_position` (INTEGER, nullable)
- `tabulation_data` (JSONB)
- `is_published` (BOOLEAN)
- `verification_code` (VARCHAR(64), unique high-entropy code)

### 3.6 `exam_result_amendments`

Maker-checker record for post-publication amendments.

- `id` (UUID PK)
- `exam_result_id`, `student_id`, `exam_id`
- `requested_by_id` (UUID), `approved_by_id` (UUID, must differ from requester)
- `status` (`PENDING`, `APPROVED`, `REJECTED`)
- `reason` (TEXT, required justification)
- `old_marks_data`, `new_marks_data` (JSONB)
- `old_gpa`, `new_gpa`, `old_letter_grade`, `new_letter_grade`

---

## 4. API Endpoints

| Method | Path                                                | Auth / Permission       | Description                                             |
| ------ | --------------------------------------------------- | ----------------------- | ------------------------------------------------------- |
| `POST` | `/api/v1/exams`                                     | JWT / `exam.manage`     | Create new exam event                                   |
| `GET`  | `/api/v1/exams`                                     | JWT / `results.read`    | List exams for tenant                                   |
| `GET`  | `/api/v1/exams/:id`                                 | JWT / `results.read`    | Get exam details and schedules                          |
| `POST` | `/api/v1/exams/schedules`                           | JWT / `exam.manage`     | Create schedule routine and marks distribution          |
| `GET`  | `/api/v1/exams/:id/schedules`                       | JWT / `results.read`    | List schedules for exam                                 |
| `POST` | `/api/v1/exams/marks/bulk`                          | JWT / `marks.enter`     | Bulk enter/save subject marks (assigned teacher only)   |
| `GET`  | `/api/v1/exams/schedules/:id/marks`                 | JWT / `marks.enter`     | View marks for a schedule                               |
| `POST` | `/api/v1/exams/marks/review`                        | JWT / `marks.review`    | Review or lock submitted marks                          |
| `POST` | `/api/v1/exams/results/publish`                     | JWT / `results.publish` | Batch calculate grades, lock policy version, publish    |
| `GET`  | `/api/v1/exams/:id/tabulation`                      | JWT / `results.read`    | Tabulation sheet with ranks and component marks         |
| `GET`  | `/api/v1/exams/:id/results/students/:studentId`     | JWT / `results.read`    | Student/guardian result card (Anti-IDOR scoped)         |
| `GET`  | `/api/v1/exams/:id/results/students/:studentId/pdf` | JWT / `results.read`    | Branded Bangla Report Card PDF with QR                  |
| `POST` | `/api/v1/exams/results/amend/request`               | JWT / `results.amend`   | Request post-publication amendment with reason          |
| `POST` | `/api/v1/exams/results/amend/approve`               | JWT / `results.amend`   | Approve/reject amendment (second person only)           |
| `GET`  | `/api/v1/exams/results/amend/list`                  | JWT / `results.amend`   | List amendment requests                                 |
| `POST` | `/api/v1/exams/:id/report-cards/bulk-generate`      | JWT / `results.publish` | Enqueue background queue job for bulk PDFs              |
| `GET`  | `/api/v1/exams/results/public/verify`               | Public / Rate-limited   | Verify report card authenticity with code and signature |
