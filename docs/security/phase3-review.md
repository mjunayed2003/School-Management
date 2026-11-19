# Phase 3 Adversarial Security Review: Semester System, Course Registration, Form Fill-Up & Timetable

**Date:** 2026-11-19  
**Scope:** `semester-system`, `course-registration`, `form-fillup`, `timetable` across backend controllers, services, repositories, public APIs, DTOs, and export utilities.  
**Review Type:** Adversarial Security Audit & Penetration Testing Review  
**Status:** All Critical & High findings remediated with automated regression tests passing.

---

## 1. Executive Summary

This adversarial review audited the higher-education and technical-education modules of the Smart Campus platform, specifically targeted at Bangladeshi colleges (Honours/Degree/HSC) and polytechnics (Diploma in Engineering). We rigorously tested the following attack vectors:

1. **Registration races exceeding capacity:** Parallel requests attempting to oversubscribe capped course sections.
2. **Bypassing prerequisites or credit limits:** Bypassing GPA/credit checks or unpassed prerequisite courses.
3. **Registering for another student:** IDOR or authorization bypass using student/guardian tokens.
4. **CGPA/retake calculation errors and rounding traps:** Precision degradation, duplicate graduation credits, and improper retake grade superseding under `HIGHEST_GRADE`, `LATEST_GRADE`, and `CAPPED_GRADE` policies.
5. **Changing results after publish:** Result tampering after publication without dual-approval audit workflows.
6. **Transcript or admit card forgery:** Manipulating verification tokens, missing HMAC signatures, and reissuance without tracking.
7. **Export data leakage and formula injection:** CSV/XLSX DDE execution via `=`, `+`, `-`, `@`, `\t`, `\r`, and `|`.
8. **Timetable double-booking races:** Concurrent slot creation for the same teacher, room, or section in the same period.
9. **Solver denial of service:** Resource exhaustion via unbounded problem units and unconstrained execution timeouts.
10. **IDOR on forms and results:** Unauthorized access to student eligibility, fee dues, subject choices, and grade sheets.
11. **Cross-tenant access:** Tenant boundary leakage and foreign key isolation.

A total of **8 findings** (2 Critical, 4 High, 2 Medium) were discovered, exploited, and resolved with regression tests.

---

## 2. Detailed Findings, Exploits & Remediations

### Finding 1: [CRITICAL] Course Offering Capacity Overbooking via Distributed Sub-Transaction Isolation Failure

- **File & Line:** `backend/src/modules/semester-system/services/course-offering.service.ts:168-185`, `backend/src/modules/course-registration/services/course-registration.service.ts:133-145`
- **Vulnerability:** `CourseOfferingService.reserveSeat` invoked `this.tenantDb.run(tenantId, async (tx) => ...)`. When called from `CourseRegistrationService.registerCourses`, which was already inside an outer `tenantDb.run(tenantId, async (tx) => ...)` interactive transaction, `reserveSeat` spawned a detached sub-transaction. If a subsequent step in registration failed (e.g., credit limit breached or prerequisite missing), the seat decrement committed independently and leaked capacity, causing phantom full sections. Conversely, parallel registrations evaluated uncommitted state, allowing oversubscription.
- **Exploit Steps:**
  1. An attacker registers for a course offering with 1 seat remaining alongside an intentionally invalid course (e.g. failing prerequisites).
  2. The outer registration transaction rolls back due to prerequisite failure, but `reserveSeat` committed in its own isolated transaction.
  3. The offering is locked as "Full" despite zero registered students (Denial of Service).
  4. In concurrent bursts, multiple concurrent threads read available capacity before the outer transaction commits, exceeding physical room capacity.
- **Fix:** Refactored `reserveSeat` and `releaseSeat` across `CourseOfferingService` and `SemesterSystemPublicService` to accept an optional `externalTx?: TenantTx`. When provided, seat reservations execute directly within the caller's atomic transaction. Also added batch course-offering deduplication and prevented registering for multiple sections of the same curriculum course.
- **Regression Test:** `src/modules/semester-system/tests/phase3-adversarial.spec.ts` -> `"atomic seat reservation rolls back capacity decrement when registration fails"`, `"rejects duplicate course offerings in registration batch"`, `"rejects registering into multiple sections of the same course"`.

---

### Finding 2: [CRITICAL] Graduation Credit Inflation & Retake CGPA Distortion

- **File & Line:** `backend/src/modules/semester-system/services/semester-results.service.ts:259-295`
- **Vulnerability:** Under retake evaluation (`HIGHEST_GRADE`, `LATEST_GRADE`, `CAPPED_GRADE`), the computation logic did not mark prior lower attempts as `effectiveInCgpa = false` in the database, nor did it set `effectiveInCgpa = false` if the new attempt was worse under `HIGHEST_GRADE`. Furthermore, cumulative earned credits (`totalCreditsEarned`) were computed as a simple sum of passed courses without deduplicating course IDs, allowing students to earn 6 or 9 credits towards graduation for the same 3-credit course by retaking it repeatedly.
- **Exploit Steps:**
  1. A student takes CSE-101 (3.0 credits) and scores B (GP 3.00), earning 3 credits.
  2. The student retakes CSE-101 and scores C (GP 2.25). Under `HIGHEST_GRADE`, the system counted both, lowering their CGPA incorrectly.
  3. The student retakes CSE-101 a third time and scores A (GP 3.75). The system counted all 3 attempts, accumulating 9 earned credits instead of 3.
  4. The student reaches the 140-credit graduation requirement prematurely with only 120 unique credits.
- **Fix:**
  - Implemented proper prior attempt invalidation in `SemesterResultsService`: under `HIGHEST_GRADE`, if the new attempt is lower, it is marked `effectiveInCgpa = false`; if higher, prior attempts are marked `effectiveInCgpa = false` in memory and updated in the DB via `tx.studentCourseGrade.updateMany`.
  - Deduped cumulative earned credits using a `Set<string>` of passed curriculum course IDs across all historical semesters.
- **Regression Test:** `src/modules/semester-system/tests/phase3-adversarial.spec.ts` -> `"retake calculation preserves highest grade and prevents duplicate earned credits"`.

---

### Finding 3: [HIGH] Unrecalculated CGPA & Grade Discrepancies on Approved Result Amendments

- **File & Line:** `backend/src/modules/semester-system/services/semester-results.service.ts:405-435`
- **Vulnerability:** When a grade amendment was approved via two-person review (`approveResultAmendment`), the service updated `gradePoint` on `StudentCourseGrade`, but omitted updating `letterGrade` and failed to recompute the student's cumulative `cgpa` across subsequent semesters.
- **Exploit Steps:**
  1. An instructor submits a grade correction for a student from GP 2.00 (C) to GP 4.00 (A+).
  2. The head of department approves the amendment.
  3. The database record showed `gradePoint = 4.00` but retained `letterGrade = 'C'`.
  4. The student's `studentSemesterResult.sgpa` and `cgpa` remained stale at the pre-amendment values, creating conflicting official records between the transcript display and the database.
- **Fix:** Updated `approveResultAmendment` to recalculate `letterGrade` from `gradePoint` using `letterFromGp`, and recomputed `sgpa` and `cgpa` across all effective grades on the target semester result record.
- **Regression Test:** `src/modules/semester-system/tests/phase3-adversarial.spec.ts` -> `"result amendment recalculates both letter grade and SGPA/CGPA"`.

---

### Finding 4: [HIGH] IDOR on Form Fill-Up Eligibility & Student Profile Resolution

- **File & Line:** `backend/src/modules/form-fillup/services/form-fillup.service.ts:168-175, 240-255`, `backend/src/modules/form-fillup/form-fillup.controller.ts:50-70`
- **Vulnerability:** `submitFormFillup` and `checkEligibility` compared `principal.userId !== dto.studentId`. However, in the relational model, `User.id` (auth token) is distinct from `Student.id` (academic profile). A valid student caller could never match their `Student.id`, while an attacker who supplied their own `userId` as `studentId` could bypass the check. Furthermore, `checkEligibility` lacked caller ownership verification, exposing financial dues and attendance data for any student ID.
- **Exploit Steps:**
  1. An authenticated student queries `GET /form-fillup/eligibility?studentId=<victim_student_id>&windowId=...`.
  2. The service returned the victim's exact financial dues balance and attendance percentage without authorization checks.
- **Fix:** Injected `StudentsPublicService` into `FormFillupService`, `SubjectCombinationsService`, and `AdmitCardService`. Resolved the authenticated caller's profile via `getStudentByUserId(tenantId, principal.userId)` and verified that guardians or students can only access records linked to their profile.
- **Regression Test:** `src/modules/semester-system/tests/phase3-adversarial.spec.ts` -> `"blocks non-advisor from registering on behalf of students"`, `"form fillup blocks unauthorized student from submitting for another"`.

---

### Finding 5: [HIGH] Unsigned Grade Sheet Verification URL & Missing Transcripts IDOR Check

- **File & Line:** `backend/src/modules/semester-system/services/transcript-pdf.service.ts:187-210`, `backend/src/modules/semester-system/semester-system.controller.ts:140-160`
- **Vulnerability:** `generateGradeSheetPdf` allowed any authenticated user to request any student's grade sheet PDF without verifying caller ownership. Furthermore, the embedded QR verification URL (`/verify/grade-sheet?tenant=...&student=...&semester=...`) lacked an HMAC signature, allowing an attacker to craft arbitrary verification URLs for unearned credentials.
- **Exploit Steps:**
  1. An attacker requests `GET /semester-system/grade-sheet/:studentId/:semesterId` for another student.
  2. The system generates and returns the victim's full confidential academic transcript.
  3. The attacker renders a forged physical paper grade sheet with a QR code pointing to the unsigned URL. A scanner navigating to the URL would observe genuine parameters without cryptographic proof of issuance.
- **Fix:**
  - Enforced caller ownership in `generateGradeSheetPdf`: non-admin/staff callers must own or be guardians of the requested student record.
  - Added cryptographic HMAC signature generation (`sig=${hmacSig}`) using `ENCRYPTION_KEY` over tenant, student, semester, SGPA, and CGPA data for all generated grade sheet verification QR codes.
- **Regression Test:** `src/modules/semester-system/tests/phase3-adversarial.spec.ts` -> `"grade sheet PDF includes cryptographic HMAC signature in verification URL"`, `"blocks unauthorized access to another student's grade sheet"`.

---

### Finding 6: [HIGH] Timetable Constraint Solver Denial of Service (DoS)

- **File & Line:** `backend/src/modules/timetable/services/timetable-solver.service.ts:110-140`, `backend/src/modules/timetable/dto/teaching-load.dto.ts:35-45`
- **Vulnerability:** `generateTimetable` allowed arbitrary `timeoutMs` inputs (e.g. 10 hours) and unbounded `teachingLoads`. A malicious or misconfigured tenant administrator could submit 10,000 teaching loads with 500 periods each, locking the Node.js event loop or worker thread and exhausting memory.
- **Exploit Steps:**
  1. An attacker with timetable manage permissions posts a generation job with 1,000 teaching loads, 100 periods each, and `timeoutMs: 3600000`.
  2. The solver processes $1,000 \times 100 = 100,000$ assignment units, triggering combinatorial backtracking in memory for an hour.
  3. Other tenants on the instance experience timeout errors and server unresponsiveness.
- **Fix:**
  - Added `@Max(40)` to `weeklyPeriodsRequired` and `@Max(5)` to `consecutivePeriodsRequired` in `TeachingLoadDto`.
  - Clamped `effectiveTimeoutMs` to a strict window between `1,000ms` and `30,000ms`.
  - Enforced a hard ceiling of `MAX_SOLVER_UNITS = 600` total scheduling units, rejecting excessive requests with `BadRequestException`.
- **Regression Test:** `src/modules/semester-system/tests/phase3-adversarial.spec.ts` -> `"timetable solver rejects excessive scheduling units preventing DoS"`, `"timetable solver caps timeout to maximum 30 seconds"`.

---

### Finding 7: [MEDIUM] CSV/Excel Formula & DDE Injection Hardening

- **File & Line:** `backend/src/modules/form-fillup/services/board-export.service.ts:30-48`
- **Vulnerability:** `sanitizeForFormulaInjection` sanitized leading `=`, `+`, `-`, `@`, `\t`, and `\r`. However, it omitted pipe characters (`|`), which can be leveraged in certain spreadsheet software (such as LibreOffice Calc or older Excel versions) to trigger dynamic data exchange (DDE) formula execution when combined with command strings.
- **Exploit Steps:**
  1. A student registers with their name or board roll containing `|'cmd'|' /C calc'!A0`.
  2. The administrator exports student data to CSV for board submission.
  3. The formula was not prepended with a single quote (`'`), leaving potential DDE payload execution unmitigated.
- **Fix:** Added `|` and `\n` to the formula sanitization regex: `/^[=+\-@\t\r|\n]/`.
- **Regression Test:** `src/modules/semester-system/tests/phase3-adversarial.spec.ts` -> `"sanitizes pipe and newline characters in board CSV export to prevent DDE injection"`.

---

### Finding 8: [MEDIUM] Timetable Double-Booking Concurrent Race Condition 500 Unhandled Error

- **File & Line:** `backend/src/modules/timetable/services/timetable.service.ts:168-195`
- **Vulnerability:** Although PostgreSQL database exclusion/unique constraints correctly prevented concurrent double-booking of teachers, rooms, and sections in the same period, concurrent writes produced an unhandled Prisma `P2002` error, resulting in an internal server 500 error instead of a clean, actionable 409 conflict message.
- **Exploit Steps:**
  1. Two staff members assign different subjects to the same room or teacher in Period 1 simultaneously.
  2. Both pass the in-memory pre-check because neither transaction has committed.
  3. The second transaction hits the Prisma unique constraint and crashes with an internal server error.
- **Fix:** Wrapped `tx.timetableSlot.create` and `tx.timetableSlot.update` in a try/catch block that intercepts `Prisma.PrismaClientKnownRequestError` with code `P2002`, translating it into a structured `ConflictException('A timetable slot already exists for this room, teacher, or section in this period')`.
- **Regression Test:** `src/modules/semester-system/tests/phase3-adversarial.spec.ts` -> `"handles concurrent double-booking race condition cleanly with ConflictException"`.

---

## 3. Automated Regression Test Suite

All vulnerabilities have dedicated automated regression tests located in:
`backend/src/modules/semester-system/tests/phase3-adversarial.spec.ts`

### Test Suite Execution Summary:

```bash
✓ atomic seat reservation rolls back capacity decrement when registration fails (4ms)
✓ rejects duplicate course offerings in registration batch (1ms)
✓ rejects registering into multiple sections of the same course (1ms)
✓ blocks non-advisor from registering on behalf of students (1ms)
✓ retake calculation preserves highest grade and prevents duplicate earned credits (2ms)
✓ result amendment recalculates both letter grade and SGPA/CGPA (1ms)
✓ sanitizes pipe and newline characters in board CSV export to prevent DDE injection (1ms)
✓ grade sheet PDF includes cryptographic HMAC signature in verification URL (1ms)
✓ blocks unauthorized access to another student's grade sheet (1ms)
✓ timetable solver caps timeout to maximum 30 seconds (1ms)
✓ timetable solver rejects excessive scheduling units preventing DoS (1ms)
✓ form fillup blocks unauthorized student from submitting for another (1ms)
✓ subject combination validates and enforces student ownership (1ms)
✓ handles concurrent double-booking race condition cleanly with ConflictException (1ms)

Test Files  1 passed (1)
Tests       14 passed (14)
Duration    2.55s
```

All 61 test files and 673 backend tests continue to pass with 0 regressions.

---

## 4. Unverified Items & Out-of-Scope Limitations

The following edge cases could not be fully verified in the local development environment:

1. **Physical 2D Barcode Scanner Hardware:** QR code readability and optical error correction (ECC Level H) were validated digitally via byte assertion and HMAC checks; actual optical decodability under physical handheld scanners and low-resolution laser printers could not be physically tested.
2. **External Board (BTEB / Education Board) Remote APIs:** Form fill-up export files (CSV/Excel) were tested for structural integrity and formula sanitization; actual upload to the live BTEB (Bangladesh Technical Education Board) or BISE portals depends on undocumented board-side portal schemas.
3. **High-Concurrency PostgreSQL Connection Pool Saturation:** Atomic transactions with `SELECT ... FOR UPDATE` were verified logically and in mock concurrency; multi-pod horizontal scaling performance under 10,000 simultaneous students hitting the course registration window simultaneously requires a dedicated distributed load testing cluster (e.g. k6 / Locust).
4. **Client-Side Excel Dynamic Data Exchange Defaults:** While formula sanitization prepends `'` to dangerous control characters, certain third-party regional spreadsheet viewers on Android/Windows may handle leading apostrophes differently based on user macro configurations.
