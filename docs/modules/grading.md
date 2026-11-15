# Grading Module (`backend/src/modules/grading`)

## 1. Overview & Architectural Design

The **Grading** module provides a high-integrity, deterministic evaluation engine and multi-tenant policy configuration framework for the Smart Campus Management Platform. It models grade scales, grading policies, subject component evaluations, overall GPA/CGPA calculations, and merit rankings.

### Core Architectural Principles

1. **Pure Calculation Core**:
   All calculation logic resides in pure, side-effect-free functions under `src/modules/grading/engine/` (`subject-calculator.ts`, `gpa-calculator.ts`, `merit-sorter.ts`, `fixed-point.ts`). These functions have **zero database access, zero I/O, and zero network calls**, guaranteeing 100% deterministic, highly testable arithmetic.
2. **Integer Hundredths Precision (No Floating-Point Errors)**:
   In financial systems, minor currency units (poisha/cents) are used to avoid binary floating-point bugs; similarly, the grading engine performs all arithmetic in **integer hundredths** (`1.00 mark/point = 100 hundredths`). This completely eliminates IEEE 754 precision traps (such as `0.1 + 0.2 === 0.30000000000000004` or `79.9999999` rounding issues).
3. **Multi-Tenant RLS & Composite Keys**:
   All tables (`grade_scales`, `grade_scale_rows`, `grading_policies`) feature `tenant_id NOT NULL`, composite keys `[tenant_id, id]`, and `FORCE ROW LEVEL SECURITY` with transaction-local RLS scoping via `TenantDb.run()`.
4. **Policy Versioning & Immutability**:
   Once an examination publishes results under a grading policy version, that version is locked (`isLocked: true`). Direct in-place mutation of a locked policy is rejected with `ConflictException` (409). Policy updates spawn a new version (`version = prev.version + 1`), preserving historical integrity for transcripts and report cards.

---

## 2. Grade Scales & Presets

A **Grade Scale** defines percentage brackets mapped to letters and grade points. Rows are validated by `validateGradeScaleRows` to guarantee:

- Continuous coverage from `0.00%` (0 hundredths) to `100.00%` (10000 hundredths).
- No gaps between rows.
- No overlapping percentage ranges.

### Built-in Presets

#### A. Bangladesh National Curriculum GPA 5.0 (`BANGLADESH_GPA_5_PRESET`)

Used across Primary (PECE), Junior (JSC), Secondary (SSC), and Higher Secondary (HSC):

| Percentage Range | Grade Letter | Grade Point | Remarks               |
| ---------------- | ------------ | ----------- | --------------------- |
| 80.00% – 100.00% | **A+**       | 5.00        | Outstanding           |
| 70.00% – 79.99%  | **A**        | 4.00        | Excellent             |
| 60.00% – 69.99%  | **A-**       | 3.50        | Very Good             |
| 50.00% – 59.99%  | **B**        | 3.00        | Good                  |
| 40.00% – 49.99%  | **C**        | 2.00        | Satisfactory          |
| 33.00% – 39.99%  | **D**        | 1.00        | Pass                  |
| 0.00% – 32.99%   | **F**        | 0.00        | Fail (`isFail: true`) |

#### B. UGC Bangladesh / University CGPA 4.0 (`UGC_CGPA_4_PRESET`)

Used for Higher Education and 4-Year Polytechnic Diplomas:

| Percentage Range | Grade Letter | Grade Point | Remarks               |
| ---------------- | ------------ | ----------- | --------------------- |
| 80.00% – 100.00% | **A+**       | 4.00        | Outstanding           |
| 75.00% – 79.99%  | **A**        | 3.75        | Excellent             |
| 70.00% – 74.99%  | **A-**       | 3.50        | Very Good             |
| 65.00% – 69.99%  | **B+**       | 3.25        | Good                  |
| 60.00% – 64.99%  | **B**        | 3.00        | Satisfactory          |
| 55.00% – 59.99%  | **B-**       | 2.75        | Above Average         |
| 50.00% – 54.99%  | **C+**       | 2.50        | Average               |
| 45.00% – 49.99%  | **C**        | 2.25        | Below Average         |
| 40.00% – 44.99%  | **D**        | 2.00        | Pass                  |
| 0.00% – 39.99%   | **F**        | 0.00        | Fail (`isFail: true`) |

---

## 3. Grading Policy Configuration

Each tenant can define multiple versioned policies (`GradingPolicy`):

- `passMarkPercentage`: Overall subject pass mark threshold (e.g. 3300 = 33.00%).
- `componentPassRequired`: When `true`, student must obtain `>= passMarks` in each non-exempt component (e.g., must pass Written, MCQ, and Practical individually).
- `failAnySubjectFailsAll`: When `true`, failing any compulsory subject causes overall result to be `isPass: false` and forces GPA to `0.00`.
- `optionalSubjectRule`:
  - `enabled`: `true` for Bangladesh 4th subject bonus calculation.
  - `bonusThresholdGradePoint`: Grade point threshold (e.g. 200 = 2.00). Any grade point earned above this threshold is added as bonus points to the numerator.
  - `failingOptionalFailsOverall`: `false` (failing 4th subject does not fail student, only yields 0 bonus points).
- `creditWeighted`: `false` for schools, `true` for polytechnic/colleges where each course has credit hours.
- `roundingRule`: `HALF_UP` (standard round half up), `FLOOR`, `CEIL`, `NONE`.
- `decimalPlaces`: Default 2.
- `tieBreakerRules`: Ordered list: `["GPA_DESC", "TOTAL_MARKS_DESC", "COMPULSORY_MARKS_DESC", "ROLL_ASC"]`.

---

## 4. Worked Mathematical Examples

### Example 1: Bangladesh Secondary (SSC) with 4th Subject Bonus

- **Scale**: GPA 5.0
- **Compulsory Subjects (4 subjects)**:
  1. Bangla: 75% -> A (GP 4.00)
  2. English: 72% -> A (GP 4.00)
  3. Mathematics: 70% -> A (GP 4.00)
  4. General Science: 78% -> A (GP 4.00)
- **Optional (4th) Subject**: Higher Mathematics: 85% -> A+ (GP 5.00)
- **Calculation**:
  $$\text{Bonus Points} = \max(0, \text{GP}_{\text{optional}} - 2.00) = 5.00 - 2.00 = 3.00$$
  $$\text{Total Grade Points} = 4.00 + 4.00 + 4.00 + 4.00 + 3.00 = 19.00$$
  $$\text{Divisor} = \text{Compulsory Subjects Count} = 4$$
  $$\text{GPA} = \frac{19.00}{4} = 4.75$$
  - **Result**: Passed with GPA **4.75**, Letter Grade **A**.

### Example 2: Failing One Compulsory Subject

- **Compulsory Subjects**:
  1. Bangla: 85% -> A+ (GP 5.00)
  2. English: 82% -> A+ (GP 5.00)
  3. Science: 80% -> A+ (GP 5.00)
  4. Mathematics: 25% -> F (GP 0.00) (Below 33.00% pass mark)
- **Calculation**:
  - Compulsory failure detected in Mathematics.
  - `failAnySubjectFailsAll === true`.
  - **Result**: Status is **FAIL** (`isPass: false`), Letter Grade is **F**, and GPA is strictly **0.00**.

### Example 3: Polytechnic / University Credit-Weighted CGPA

- **Scale**: CGPA 4.0
- **Courses**:
  1. Data Structures (3.0 Credits): 82% -> A+ (GP 4.00) -> $3.0 \times 4.00 = 12.00$
  2. Algorithms (3.0 Credits): 72% -> A- (GP 3.50) -> $3.0 \times 3.50 = 10.50$
  3. Programming Lab (1.5 Credits): 62% -> B (GP 3.00) -> $1.5 \times 3.00 = 4.50$
- **Calculation**:
  $$\text{Total Credits} = 3.0 + 3.0 + 1.5 = 7.5$$
  $$\text{Weighted Points} = 12.00 + 10.50 + 4.50 = 27.00$$
  $$\text{CGPA} = \frac{27.00}{7.5} = 3.60$$
  - **Result**: Passed with CGPA **3.60**, Letter Grade **A-**.

### Example 4: Deterministic Tie-Breaking

When two students achieve identical GPA (e.g. 5.00):

1. **Rule 1 (`GPA_DESC`)**: Both have GPA 5.00 (tied).
2. **Rule 2 (`TOTAL_MARKS_DESC`)**: Student A obtained 850 total marks; Student B obtained 820 marks. Student A is awarded **Rank 1**, Student B is awarded **Rank 2**.
3. If total marks are also tied, **Rule 3 (`COMPULSORY_MARKS_DESC`)** compares marks in compulsory subjects.
4. If still tied, **Rule 4 (`ROLL_ASC`)** sorts by roll number ascending.

---

## 5. Database Schema & RLS Policies

```sql
-- Grade Scales
CREATE TABLE "grade_scales" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "name" VARCHAR(100) NOT NULL,
  "scale_type" "GradeScaleType" NOT NULL DEFAULT 'GPA_5',
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),
  CONSTRAINT "grade_scales_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "grade_scales_tenant_id_name_key" UNIQUE ("tenant_id", "name")
);

-- Grade Scale Rows
CREATE TABLE "grade_scale_rows" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "grade_scale_id" UUID NOT NULL,
  "min_percentage" INTEGER NOT NULL, -- hundredths: 8000 = 80.00%
  "max_percentage" INTEGER NOT NULL, -- hundredths: 10000 = 100.00%
  "letter" VARCHAR(10) NOT NULL,
  "grade_point" INTEGER NOT NULL,    -- hundredths: 500 = 5.00
  "is_fail" BOOLEAN NOT NULL DEFAULT false,
  "description" VARCHAR(100),
  CONSTRAINT "grade_scale_rows_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "grade_scale_rows_scale_fkey" FOREIGN KEY ("tenant_id", "grade_scale_id") REFERENCES "grade_scales"("tenant_id", "id") ON DELETE CASCADE
);

-- Grading Policies
CREATE TABLE "grading_policies" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "grade_scale_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "is_locked" BOOLEAN NOT NULL DEFAULT false,
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "description" VARCHAR(255),
  "pass_mark_percentage" INTEGER NOT NULL DEFAULT 3300,
  "component_pass_required" BOOLEAN NOT NULL DEFAULT true,
  "fail_any_subject_fails_all" BOOLEAN NOT NULL DEFAULT true,
  "optional_subject_rule" JSONB NOT NULL,
  "credit_weighted" BOOLEAN NOT NULL DEFAULT false,
  "rounding_rule" "RoundingRule" NOT NULL DEFAULT 'HALF_UP',
  "decimal_places" INTEGER NOT NULL DEFAULT 2,
  "tie_breaker_rules" JSONB NOT NULL,
  CONSTRAINT "grading_policies_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "grading_policies_scale_fkey" FOREIGN KEY ("tenant_id", "grade_scale_id") REFERENCES "grade_scales"("tenant_id", "id") ON DELETE RESTRICT,
  CONSTRAINT "grading_policies_tenant_code_version_key" UNIQUE ("tenant_id", "code", "version")
);
```

Forced RLS Policy on all tables:

```sql
CREATE POLICY "grade_scales_tenant_isolation_policy" ON "grade_scales"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
```

---

## 6. Permissions & RBAC

- **`grading.read`**: Access to read grade scales, view policies, and preview mark calculations. Allowed for: `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`, `TEACHER`, `CLASS_TEACHER`, `ACCOUNTANT`.
- **`grading.manage`**: Access to create/modify grade scales, create policies, spawn new policy versions, and lock versions. Allowed for: `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`.
- Protected by `GradingPermissionGuard` with `@RequireGradingPermission('read' | 'manage')`.

---

## 7. Public API (`GradingPublicApi`)

External modules (e.g. Examinations, Transcripts, Student Portal) consume the grading module strictly via `GradingPublicApi`:

- `calculateSubject(tenantId, policyId, subjectInput)`
- `calculateOverall(tenantId, policyId, studentId, subjects, rollNumber)`
- `calculateBatchMerit(tenantId, policyId, students)`
- `lockPolicyVersion(tenantId, policyId, actorId)`
- `getPolicyById(tenantId, policyId)`
- `getGradeScaleById(tenantId, scaleId)`
