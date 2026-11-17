# Phase 1A Security Architecture Review & Adversarial Audit

**Target Modules**: `core/security/field-encryption`, `modules/teachers`, `modules/students`, `modules/guardians`, `modules/data-import`, `modules/admissions`.  
**Auditor**: Adversarial Red Team / AppSec Reviewer  
**Status**: Mitigations Applied & Verified via Regression Suites  
**Repository Policy**: Compliant with [AGENTS.md](../../AGENTS.md)

---

## 1. Executive Summary

A comprehensive adversarial security audit was performed targeting Phase 1A foundation services and community modules:

1. **Field Encryption & PII Protection**: `FieldEncryptionService`, blind indexing HMAC-SHA256, ciphertext authentication, audit logging.
2. **People & Community Core**: `TeachersService`, `StudentsService`, `GuardiansService`, and sibling derivation algorithms.
3. **Bulk Data Ingestion**: `data-import` parsers (CSV, XLSX), formula neutralization, XML parsing, and mass-assignment protection.
4. **Public Application Flow**: `AdmissionsService`, anti-bot defenses, cycle controls, tracking code second-factor validation, merit lists, and transactional enrollment.

All identified Critical and High findings were patched directly in the codebase and covered by automated regression tests in `backend/src/modules/admissions/tests/phase1a-adversarial.spec.ts` and domain test suites.

---

## 2. Adversarial Findings & Fixes

### Finding 1 (High): Exposure of HMAC Blind Index Hashes (`_bidx`) in API Responses

- **Severity**: High
- **Files & Lines**:
  - `backend/src/modules/teachers/teachers.types.ts:14` & `teachers.service.ts:50`
  - `backend/src/modules/students/students.types.ts:16` & `students.service.ts:75`
  - `backend/src/modules/guardians/guardians.types.ts:11` & `guardians.service.ts:50`
  - `backend/src/modules/admissions/services/admissions.service.ts:1040-1065`
- **Exploitation Steps**:
  1. An attacker with a low-privileged account (or public read access on certain profile endpoints) queries a teacher, student, guardian, or admission record.
  2. The JSON response included `phoneBidx`, `nidBidx`, or `birthRegNoBidx` alongside the masked PII.
  3. Because HMAC-SHA256 blind indexes are deterministic for exact-match database queries, the search space for Bangladeshi 11-digit phone numbers (`01[3-9]\d{8}`) is only $10^8$ possible combinations.
  4. An adversary with a precomputed offline dictionary or local GPU cracker could invert the blind index in seconds, recovering full phone numbers and cross-tenant identities without ever gaining access to the AES-256-GCM encryption key.
- **Fix**:
  - Stripped all `*Bidx` fields from `TeacherProfile`, `StudentProfile`, `GuardianProfile`, and admission query mappings.
  - Blind index columns remain internal to database queries (`WHERE ..._bidx = ?`) and are never serialized or returned in DTOs.
- **Regression Test**:
  - `Phase 1A Adversarial Security Review > Finding 1: Blind Index (_bidx) Leakage Prevention`.

---

### Finding 2 (High): IDOR & Object-Level Access Bypass on Sibling Lookup

- **Severity**: High
- **Files & Lines**:
  - `backend/src/modules/guardians/guardians.controller.ts:130-136`
  - `backend/src/modules/guardians/guardians.service.ts:510-555`
- **Exploitation Steps**:
  1. A student or guardian authenticates and obtains a valid JWT token.
  2. They issue `GET /guardians/students/:studentId/siblings`, replacing `:studentId` with a target student UUID belonging to another family.
  3. The controller verified route permission (`guardian.read`) but passed `studentId` directly to `getStudentSiblings(tenantId, studentId)` without enforcing whether the authenticated principal has rights to view that student.
  4. The query returned names, birth dates, level IDs, and section IDs of all siblings belonging to that target student, leaking minor family structures.
- **Fix**:
  - In `getStudentSiblings(tenantId, studentId, principal)`: added object-level authorization. For non-staff principals, the service asserts that a `STUDENT` principal matches `student.userId`, or a `GUARDIAN` principal has an active `StudentGuardian` link to `studentId`. Unauthorized requests fail with `404 NotFoundException` (preventing IDOR existence confirmation).
- **Regression Test**:
  - `Phase 1A Adversarial Security Review > Finding 2: Object-Level Authorization on Sibling Derivation`.

---

### Finding 3 (High): Zero-Width Character Bypass of Formula Injection Neutralization

- **Severity**: High
- **Files & Lines**:
  - `backend/src/modules/data-import/parsers/formula-sanitizer.ts:18-38`
  - `backend/src/modules/data-import/parsers/csv.parser.ts:188-192`
  - `backend/src/modules/data-import/parsers/xlsx.parser.ts:460-466`
- **Exploitation Steps**:
  1. An attacker uploads a CSV or Excel roster with student names prefixed with invisible Unicode characters (such as zero-width space `\u200B`, byte-order mark `\uFEFF`, or soft hyphen `\u00AD`), followed by a DDE command: `\u200B=cmd|' /C calc'!A0`.
  2. `isFormulaInjectionPayload` and `neutralizeFormula` previously checked `raw.trimStart()[0]` which did not recognize Unicode zero-width formatting characters.
  3. When an administrator subsequently downloaded or opened the generated spreadsheet in Microsoft Excel, LibreOffice, or Google Sheets, the spreadsheet application stripped zero-width characters and evaluated the formula, executing arbitrary commands on the administrator's workstation.
- **Fix**:
  - Hardened `formula-sanitizer.ts` with `INVISIBLE_PREFIX_REGEX = /^[\u200B-\u200D\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069\s\r\t]+/` to strip zero-width characters before checking trigger characters (`=`, `+`, `-`, `@`, `\t`, `\r`, `%`, `|`).
  - Inverted parsing order in CSV and XLSX parsers: `sanitizeUnicodeText` now normalizes characters to Unicode NFC _before_ `neutralizeFormula` executes.
- **Regression Test**:
  - `Phase 1A Adversarial Security Review > Finding 3: Zero-Width Character Formula Injection Defense`.

---

### Finding 4 (High): Admission Enrollment Race Condition Permitting Duplicate Students

- **Severity**: High
- **Files & Lines**:
  - `backend/src/modules/admissions/services/admissions.service.ts:815-865`
- **Exploitation Steps**:
  1. An admitted applicant has status `SELECTED`.
  2. A staff member accidentally double-clicks "Enroll", or an attacker issues concurrent `POST /admissions/applications/:id/enroll` requests.
  3. Both requests entered `enrollApplicant`, checked `application.status === 'SELECTED'`, and proceeded concurrently into `guardiansPublicService.createGuardian` and `studentsPublicService.createStudent(..., { allowDuplicate: true })`.
  4. Both requests succeeded, creating duplicate student profiles, duplicate roll numbers, and duplicate guardian links in the database.
- **Fix**:
  - Implemented an atomic Compare-And-Swap (CAS) state claim inside the transaction before invoking domain services:
    ```typescript
    const claimResult = await tx.admissionApplication.updateMany({
      where: {
        tenantId,
        id: applicationId,
        status: { in: ['SELECTED', 'ACCEPTED'] },
      },
      data: { status: 'ENROLLED' },
    });
    if (claimResult.count === 0) {
      throw new ConflictException(
        'Concurrent enrollment detected; candidate has already been enrolled',
      );
    }
    ```
  - Subsequent requests are immediately blocked with `ConflictException` before any external entity creation occurs.
- **Regression Test**:
  - `Phase 1A Adversarial Security Review > Finding 4: Atomic Enrollment Race Condition Defense`.

---

### Finding 5 (High): Insecure Blind Index Key Fallback in Production

- **Severity**: High
- **Files & Lines**:
  - `backend/src/core/config/env.schema.ts:69-77`
  - `backend/src/core/security/field-encryption/field-encryption.service.ts:74-88`
- **Exploitation Steps**:
  1. If an operator deployed the application into production without defining `BLIND_INDEX_KEY` in environment variables, `FieldEncryptionService` fell back to a hardcoded placeholder (`0123456789abcdef...`).
  2. An attacker could precompute HMAC-SHA256 tables using the known default key for all phone numbers in Bangladesh, compromising phone number privacy across production tenants.
- **Fix**:
  - Updated `env.schema.ts` to strictly require `BLIND_INDEX_KEY` when `NODE_ENV === 'production'`.
  - In `FieldEncryptionService`, added a runtime safeguard that throws a fatal error if `isProduction` is true and `BLIND_INDEX_KEY` is missing or matches the default placeholder.
- **Regression Test**:
  - `Phase 1A Adversarial Security Review > Finding 5: Insecure Blind Index Key Fallback in Production`.

---

### Finding 6 (Medium/High): Missing Scoped Access Enforcement in `revealStudentPii`

- **Severity**: Medium/High
- **Files & Lines**:
  - `backend/src/modules/students/students.service.ts:712-745`
- **Exploitation Steps**:
  1. A teacher or assistant staff member is granted the permission `pii.reveal` for students in their own assigned sections.
  2. The teacher issues `POST /students/:studentId/reveal` with the UUID of a student from another class or section.
  3. `revealStudentPii` only checked if `actorPermissions.includes('pii.reveal')`, without asserting whether the teacher had scoped access to that student.
  4. The student's unmasked birth registration number was decrypted and returned.
- **Fix**:
  - Added object-level authorization via `AccessService`:
    ```typescript
    const profile = this.mapToProfile(student, student.guardians ?? []);
    await this.accessService.enforce(principal, 'READ', 'Student', profile);
    ```
  - Callers without scoped access to the student receive `404 NotFoundException`. Callers without `pii.reveal` permission receive `403 ForbiddenException`.
- **Regression Test**:
  - `Phase 1A Adversarial Security Review > Finding 6: Object-Level Scoped Access in revealStudentPii`.

---

### Finding 7 (Medium): Tracking Code 4-Digit Second Factor Brute-Force in Admissions

- **Severity**: Medium
- **Files & Lines**:
  - `backend/src/modules/admissions/services/admissions.service.ts:415-455`
- **Exploitation Steps**:
  1. A public user acquires a valid admission tracking code (e.g., `TRK-2026-ABCD`).
  2. The status check requires the last 4 digits of the guardian's phone number (`0000` to `9999`).
  3. While IP rate-limiting was active, an attacker using a distributed proxy network could cycle through all 10,000 combinations without triggering the per-IP threshold, learning the applicant's name and application status.
- **Fix**:
  - Added a tracking-code-level failure counter:
    ```typescript
    const lockKey = `${tenantId}:${dto.trackingCode.toUpperCase()}`;
    if (existingLock && existingLock.lockedUntil > now) {
      throw new HttpException(
        'Too many failed verification attempts for this application tracking code. Please try again in 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    ```
  - After 5 consecutive failed verification attempts on the same tracking code, the tracking code is locked for 15 minutes, neutralizing automated enumeration across distributed IP addresses.
- **Regression Test**:
  - `Phase 1A Adversarial Security Review > Finding 7: Application Tracking Code Brute-Force Lockout`.

---

### Finding 8 (Medium): XXE Token Matching Fragility in XLSX Parser

- **Severity**: Medium
- **Files & Lines**:
  - `backend/src/modules/data-import/parsers/xlsx.parser.ts:300-315`
- **Exploitation Steps**:
  1. An attacker creates a custom spreadsheet containing XML entity declarations formatted with tab or newline separators instead of spaces (e.g. `<!ENTITY xxe SYSTEM\t"http://169.254.169.254/latest/meta-data/">`).
  2. The previous check `upper.includes('SYSTEM ')` required a space, failing to match tabs, newlines, or quote delimiters.
- **Fix**:
  - Replaced fixed string matching with word-boundary regex checks `/\bSYSTEM\b/i` and `/\bPUBLIC\b/i` alongside `<!ENTITY` and `<!DOCTYPE` assertions.
- **Regression Test**:
  - `Phase 1A Adversarial Security Review > Finding 8: XXE Token Detection Defense in XLSX Parser`.

---

## 3. What Could Not Be Verified Locally

1. **Distributed Redis Failover**: Local tests verify in-memory fallback stores and mock Redis clients. Hardware network partitions and Sentinel/Cluster failovers must be verified in staging environments.
2. **Real SMS Gateway Throttling**: Live SMS OTP delivery latency and carrier anti-spam filtering in Bangladesh (e.g., Grameenphone, Robi, Banglalink) require verification with verified vendor sandbox credentials.
3. **Large File Upload Worker IOPS**: Uploading multi-gigabyte or concurrent 5 MB files during admissions rush hour requires benchmark verification on provisioned AWS/GCP object storage buckets.
