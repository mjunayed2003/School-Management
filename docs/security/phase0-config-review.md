# Security Review: Academic Structure, Grading, Fee Structure, and Branding / PDF Modules

**Date:** 2026-11-15  
**Auditor:** Adversarial Security Reviewer  
**Scope:**

- `backend/src/modules/academic-structure/`
- `backend/src/modules/grading/`
- `backend/src/modules/fee-structure/`
- `backend/src/modules/branding/`
- `backend/src/core/pdf/`

---

## 1. Executive Summary

An adversarial penetration test and code review was executed across the academic structure, grading, fee structure, branding, and PDF generation modules. Eight distinct security findings were discovered ranging from High to Low severity:

1. **[HIGH]** Path traversal and filename injection vulnerabilities in signed branding asset retrieval.
2. **[HIGH]** Cross-tenant foreign key and resource injection in fee structure (`DiscountRule`, `LateFineRule`, `FeePlanItem`).
3. **[HIGH]** Historical result integrity bypass: Grade scale row modification on locked grading policies.
4. **[MEDIUM]** Template application institutional identity mismatch.
5. **[MEDIUM]** Unicode spoofing, invisible zero-width characters, and compatibility collisions in identifiers and names.
6. **[MEDIUM]** Resource exhaustion DoS and timer leaks in PDF report card generation.
7. **[LOW/MEDIUM]** Fixed-point epsilon loss and floating-point GPA representation leak under non-rounding policies.
8. **[LOW/DEFENSIVE]** Non-composite Prisma update/delete statements across fee structure models.

All Critical, High, and Medium vulnerabilities were remediated and verified with regression tests. All 37 test files (306 automated tests) pass cleanly.

---

## 2. Findings & Remediations

### Finding 1: Path Traversal and Arbitrary Filename Request in Signed Branding Asset Serving

- **Severity**: HIGH
- **File & Line**: `backend/src/modules/branding/branding.controller.ts:63-87`, `backend/src/modules/branding/services/branding.service.ts:318-348`
- **Exploit Steps**:
  1. An attacker requests `GET /branding/assets/..%2F..%2Fetc%2Fpasswd.png?tenantId=..%2F..%2Fetc&expiresAt=...&signature=...`.
  2. In `branding.controller.ts`, `@Query('tenantId')` was passed directly without validating that it is a valid UUID.
  3. `branding.service.ts` concatenated `this.storageRoot` with the raw `tenantId` string.
  4. On POSIX platforms, `path.basename` does not treat Windows-style backslashes (`\`) as separators; a path like `..\..\file.png` was not cleanly stripped by `path.basename`.
- **Fix**:
  - Validated `tenantId` strictly against the standard UUID regex pattern (`/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`).
  - Restricted `fileName` strictly to `/^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i`, rejecting slashes, backslashes, `..`, null bytes, and arbitrary extensions.
  - Verified path boundaries with `path.resolve` to ensure the target file path cannot escape the tenant's designated storage directory (`uploads/<tenantId>/branding/`).

---

### Finding 2: Cross-Tenant Foreign Key & Resource Injection in Fee Structure

- **Severity**: HIGH
- **File & Line**: `backend/src/modules/fee-structure/services/fee-structure.service.ts:608-663, 825-870, 915-960`
- **Exploit Steps**:
  1. An authenticated administrator in Tenant A issues a request to add a discount rule:
     `POST /fee-structure/plans/:planId/discount-rules` with `applicableFeeHeadIds: ["uuid-of-fee-head-in-tenant-b"]`.
  2. Because `applicableFeeHeadIds` is stored as a JSON array of UUIDs without an automated foreign key trigger, the service stored foreign fee heads into Tenant A's discount rule.
  3. Similarly, in `addFeePlanItem`, while `feeHeadId` was checked within the tenant, `levelId`, `studentCategoryId`, `subjectGroupId`, and `shiftId` were not validated against `tenantId` prior to database insertion.
- **Fix**:
  - In `addFeePlanItem`: Verified that `levelId`, `studentCategoryId`, `subjectGroupId`, and `shiftId` (if provided) exist within `tenantId`, throwing `NotFoundException` on foreign or missing IDs.
  - In `addDiscountRule`: Verified `studentCategoryId` exists in `tenantId` and all `applicableFeeHeadIds` exist in `tenantId`.
  - In `addLateFineRule`: Verified that all `applicableFeeHeadIds` exist in `tenantId`.

---

### Finding 3: Historical Result Integrity Bypass: Grade Scale Mutation on Locked Grading Policies

- **Severity**: HIGH
- **File & Line**: `backend/src/modules/grading/services/grade-scale.service.ts:121-196`
- **Exploit Steps**:
  1. A school publishes final exam results using `GradingPolicy v1` (which is locked: `isLocked: true`).
  2. An attacker or authorized admin calls `PATCH /grading/scales/:id` providing new `rows` (e.g., lowering `minPercentage` for `A+` from 80% to 50%).
  3. `updateGradeScale` validated row ranges but never checked whether the `GradeScale` was currently referenced by any locked `GradingPolicy`.
  4. The underlying scale rows were updated, silently altering the criteria and grade points of historical published report cards.
- **Fix**:
  - In `updateGradeScale`, added a query checking if any active `GradingPolicy` referencing the scale is locked (`where: { tenantId, gradeScaleId: id, isLocked: true, deletedAt: null }`).
  - If a locked policy exists, the update is rejected with `ConflictException('Cannot modify grade scale rows: It is referenced by locked grading policies. Create a new grade scale instead.')`.

---

### Finding 4: Template Application Institutional Identity Mismatch

- **Severity**: MEDIUM
- **File & Line**: `backend/src/modules/academic-structure/services/template.service.ts:35-50`
- **Exploit Steps**:
  1. An admin of a `KINDERGARTEN` or `SCHOOL` tenant calls `POST /academic-structure/templates/apply` with `{ institutionType: 'POLYTECHNIC' }`.
  2. `applyTemplate` idempotently populated Polytechnic engineering departments and Semesters 1-8 without verifying that the template matched the tenant's registered `institutionType`.
- **Fix**:
  - In `applyTemplate`, checked `tenant.institutionType`. If the tenant's type is not `CUSTOM` and does not match the requested template, the request is rejected with `BadRequestException`.

---

### Finding 5: Unicode Spoofing, Invisible Zero-Width Characters & Compatibility Collisions

- **Severity**: MEDIUM
- **File & Line**: `backend/src/modules/academic-structure/dto/academic.dto.ts`, `backend/src/modules/fee-structure/dto/fee-structure.dto.ts`, `backend/src/modules/grading/dto/grading.dto.ts`
- **Exploit Steps**:
  1. An attacker registers a subject code or fee head code containing zero-width spaces or BOM characters (e.g., `"MATH\u200B101"` or `"ENG\uFEFF101"`).
  2. Standard `.trim()` and `normalize('NFC')` in JavaScript do not remove zero-width spaces or bidirectional overrides (`\u202E`).
  3. The attacker creates visually identical entities ("MATH-101" vs "MATH\u200B-101"), causing invoice confusion, grading manipulation, and audit deception.
  4. A name consisting entirely of zero-width spaces (`"\u200B"`) passed `min(1)` string validation.
- **Fix**:
  - Created `backend/src/core/validation/unicode-sanitizer.ts`:
    - `sanitizeUnicodeText`: Normalizes text with `NFKC`, removes zero-width characters (`\u200B`, `\uFEFF`, `\u00AD`), directional overrides (`\u202A`–`\u202E`, `\u2066`–`\u2069`), control characters, and trims whitespace.
    - `sanitizeIdentifierCode`: Normalizes with `NFKC`, removes zero-width and invisible control characters, converts to uppercase, and validates against `/^[A-Z0-9_-]+$/`.
    - `safeUnicodeString`: Refines that text contains at least 1 visible printable character after stripping invisible characters.
    - `safeCodeString`: Enforces uppercase alphanumeric hyphen/underscore format without whitespace.
  - Applied these sanitizers across all DTO schemas in academic structure, grading, fee structure, and branding modules.

---

### Finding 6: Resource Exhaustion DoS and Timer Leaks in PDF Generation

- **Severity**: MEDIUM
- **File & Line**: `backend/src/core/pdf/pdf.service.ts:214-235, 607-628`
- **Exploit Steps**:
  1. An attacker requests a report card containing 10,000 subject entries.
  2. `generateReportCardPdf` executed an unbounded loop drawing table rows with negative coordinates, consuming CPU and memory.
  3. `Promise.race` spawned a `setTimeout` timer without capturing its handle or calling `clearTimeout()`. On fast-resolving PDF jobs, the 10-second timeout remained queued in Node's event loop, creating a memory leak under high request volume.
- **Fix**:
  - Added strict input validation: `data.results.length` is capped at a maximum of 60 subjects per report card (`BadRequestException`).
  - Added timer handle tracking and `clearTimeout(timerHandle)` in a `finally` block for all PDF rendering promises.

---

### Finding 7: Fixed-Point Epsilon Loss & GPA Representation Leak

- **Severity**: LOW / MEDIUM
- **File & Line**: `backend/src/modules/grading/engine/fixed-point.ts:16-23`, `backend/src/modules/grading/engine/gpa-calculator.ts:108-112, 136-140`
- **Exploit Steps**:
  1. `FixedPoint.toHundredths(1.005)` in JavaScript evaluated `1.005 * 100 = 100.49999999999999`, which `Math.round()` incorrectly rounded down to `100` instead of `101`.
  2. When a policy configured `roundingRule: 'NONE'`, `FixedPoint.round(rawGpa, 'NONE')` returned an IEEE-754 raw floating point number with repeating decimals (e.g. `4.375000000000001`), violating integer hundredths invariants.
- **Fix**:
  - Updated `FixedPoint.toHundredths` to use epsilon-safe arithmetic: `Math.round((val + Number.EPSILON) * 100)`.
  - In `gpa-calculator.ts`, ensured `gpaHundredths` is always stored as an integer hundredths (`Math.round(rounded)`), preventing floating-point representation leaks.

---

### Finding 8: Non-Composite Prisma Update/Delete Statements

- **Severity**: LOW / DEFENSIVE
- **File & Line**: `backend/src/modules/fee-structure/services/fee-structure.service.ts`
- **Fix**:
  - Converted all Prisma `update` and `delete` statements on `FeePlan`, `StudentCategory`, `FeePlanItem`, `InstallmentSchedule`, `DiscountRule`, and `LateFineRule` to use composite keys `where: { tenantId_id: { tenantId, id } }` matching Security Rule 1 in `AGENTS.md`.

---

## 3. Regression Test Coverage

The new test suite at [backend/src/modules/academic-structure/tests/config-adversarial.spec.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/academic-structure/tests/config-adversarial.spec.ts) provides 14 dedicated adversarial regression tests:

- `rejects path traversal attempts in tenantId with BadRequestException`
- `rejects path traversal attempts in fileName with slashes or backslashes`
- `rejects non-image file extensions even if given a valid signature`
- `rejects adding fee plan item with levelId belonging to another tenant`
- `rejects discount rule referencing fee heads of another tenant in applicableFeeHeadIds`
- `blocks modifying grade scale rows when referenced by a locked grading policy`
- `blocks applying POLYTECHNIC template to a SCHOOL tenant`
- `strips zero-width spaces (\u200B) and BOM (\uFEFF) from codes and normalizes them`
- `rejects an invisible name that contains only zero-width spaces`
- `sanitizes full-width and compatibility characters via NFKC`
- `rejects invalid code characters like spaces and special punctuation`
- `rejects excessive subject count (>60) in report card to prevent DoS`
- `converts floating-point numbers without IEEE-754 precision loss`
- `ensures GPA is always an integer hundredths even when roundingRule is NONE`

**Total backend test suite state:** 37 test files, 306 passed tests, 0 failures.

---

## 4. What Could Not Be Verified

1. **Production Multi-Container Filesystem Storage**: Branding uploads currently write to local disk (`uploads/<tenantId>/branding/`). Cross-container asset sharing on horizontal Kubernetes clusters requires S3/GCS presigned URLs, which cannot be verified without cloud object storage credentials.
2. **PostgreSQL RLS with Real `app_runtime` Database Role**: While 200 concurrent transactional RLS isolation tests pass against our mock/local connection pool, live validation on managed RDS/Supabase with strict non-superuser permissions requires running migrations with `DIRECT_URL`.
3. **Print-Spool Color Calibration**: PDF generation was verified for glyph embedding, layout bounds, and text shaping, but physical print driver behavior across different laser and dot-matrix printers was not verified.
