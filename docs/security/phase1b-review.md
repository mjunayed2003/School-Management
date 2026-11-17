# Phase 1B Security Architecture Review & Adversarial Audit

**Target Modules**: `modules/notifications`, `modules/attendance`, `modules/finance`, `modules/payments`, `modules/exams`.  
**Auditor**: Adversarial Red Team / AppSec Reviewer  
**Status**: Mitigations Applied & Verified via Automated Regression Suites  
**Repository Policy**: Compliant with [AGENTS.md](../../AGENTS.md)

---

## 1. Executive Summary

An adversarial security audit was performed evaluating transactional workflows, race conditions, cryptographic tokens, anti-IDOR boundaries, maker-checker segregation, and state-machine immutability across the operational modules:

1. **SMS & Notifications**: `SmsWalletService`, atomic balance deductions, anti-pumping rate limiters, delivery callback webhook signatures, template variable allowlisting.
2. **Attendance & QR Rotation**: `StudentAttendanceService`, rotating HMAC-SHA256 QR tokens, replay locking, proxy attendance prevention, teacher section scoping, historical edit lock overriding.
3. **Finance & Invoicing**: `PaymentCollectionService`, sequential gap-free receipt generation, itemized allocation, `StudentLedgerService` immutable append-only ledger, `MakerCheckerService` waiver/refund segregation of duties.
4. **Exams & Grading Engine**: `ExamSetupService`, teacher subject/section assignment validation, `ResultsComputationService`, `ResultsPublishService`, public verification anti-enumeration, maker-checker result amendments.
5. **Payments Gateway**: Evaluation of online gateway layer (SSLCommerz/aamarPay) status and attack surface.

All Critical and High vulnerabilities have been remediated in the codebase and verified with dedicated negative and edge-case regression tests.

---

## 2. Adversarial Findings & Remediations

### Finding 1 (High): Cross-Student Invoice Allocation & Ledger Inconsistency (IDOR / Ledger Corruption)

- **Severity**: High
- **Files & Lines**: `backend/src/modules/finance/services/payment-collection.service.ts:104-125, 171-176`
- **Theoretical Attack Vector**:
  1. An accountant or compromised client calls `POST /api/v1/finance/payments/collect`.
  2. The payload provides `studentId = Student_A` but supplies `allocations: [{ invoiceId: Invoice_Of_Student_B, amountPoisha: 10000 }]`.
  3. The service loaded the invoice from `tx.invoice.findUniqueOrThrow` and verified that the allocated amount did not exceed `remainingDuePoisha`, but **never checked** whether `invoice.studentId === student.id`.
  4. The payment was created under `studentId = Student_A`, but the payment allocation and invoice status mutation were applied to `Student_B`'s invoice, and an immutable ledger entry was created pairing `studentId: Student_A` with `invoiceId: Student_B_Invoice`.
  5. This corrupted the student financial ledger, caused cross-student financial contamination, and allowed misattribution of funds.
- **Fix**:
  - In `PaymentCollectionService.collectPayment`, added an upfront validation inside the allocation verification loop before any payment creation:
    ```typescript
    if (invoiceCheck.studentId !== student.id) {
      throw new BadRequestException(
        `Security violation: Invoice ${alloc.invoiceId} does not belong to student ${student.id}`,
      );
    }
    ```
- **Regression Test**:
  - `backend/src/modules/finance/tests/finance-security.spec.ts`: `11. Phase 1b Adversarial Regression Tests > rejects payment collection when invoice allocation belongs to a different student (Finding 1)`.

---

### Finding 2 (High): Missing Student Anti-IDOR Scope on Invoice Read Endpoint

- **Severity**: High
- **Files & Lines**: `backend/src/modules/finance/services/invoice.service.ts:382-405`
- **Theoretical Attack Vector**:
  1. A student user authenticates on the portal and obtains a valid JWT token with `role: 'STUDENT'`.
  2. The student invokes `GET /api/v1/finance/invoices/:id` with the UUID of an invoice belonging to another student in the same school.
  3. The `InvoiceService.getInvoiceById` method verified anti-IDOR ownership _only_ when `principal.role === 'GUARDIAN'`. For `role === 'STUDENT'`, no verification occurred.
  4. The student could inspect another student's itemized fee breakdown, financial concessions, waivers, fines, and student metadata.
- **Fix**:
  - Injected `StudentsPublicService` into `InvoiceService`.
  - Added object-level ownership verification for students:
    ```typescript
    } else if (role === 'STUDENT') {
      if (this.studentsPublicService) {
        const student = await this.studentsPublicService.getStudentByUserId(tenantId, principal!.userId);
        if (!student || student.id !== invoice.studentId) {
          throw new NotFoundException('Invoice not found');
        }
      }
    }
    ```
  - Returns generic `404 NotFoundException` on ownership mismatch to eliminate existence enumeration.
- **Regression Test**:
  - `backend/src/modules/finance/tests/finance-security.spec.ts`: `11. Phase 1b Adversarial Regression Tests > returns generic 404 when a student attempts IDOR access to another students invoice (Finding 2)`.

---

### Finding 3 (High): Maker-Checker Race Condition on Adjustment Approvals (Overdraft & Double Refund)

- **Severity**: High
- **Files & Lines**: `backend/src/modules/finance/services/maker-checker.service.ts:221-279`
- **Theoretical Attack Vector**:
  1. A Maker creates an adjustment request for a `DISCOUNT_WAIVER` of 20,000 poisha when the invoice has 20,000 poisha remaining due.
  2. While the request is pending, the guardian pays the 20,000 poisha invoice balance via cash or bank deposit. The live remaining due becomes 0 poisha.
  3. Later, the Checker approves the pending request.
  4. Because `reviewAdjustmentRequest` only checked due balance at request creation time, it applied the 20,000 poisha waiver to the already-paid invoice, resulting in negative payable balance.
  5. Similarly, if two concurrent refund requests were submitted against a single payment before either was approved, both could be approved sequentially, resulting in double refunding.
- **Fix**:
  - Inside the approval transaction in `MakerCheckerService.reviewAdjustmentRequest`:
    - For `DISCOUNT_WAIVER`: recompute live balance with `this.studentLedgerService.getInvoiceLiveBalance(tx, tenantId, invoice.id)` and assert `request.amount <= liveBalance.remainingDuePoisha`.
    - For `REFUND`: re-fetch the live invoice and assert `request.amount <= invoice.paidAmount`.
    - If exceeded, the approval is rejected with `BadRequestException`.
- **Regression Test**:
  - `backend/src/modules/finance/tests/finance-security.spec.ts`: `11. Phase 1b Adversarial Regression Tests > rejects approval of discount waiver when current live due is lower than requested waiver (Finding 3)`.

---

### Finding 4 (High): Student Attendance QR Token: Proxy Attendance & Section Enrollment Bypass

- **Severity**: High
- **Files & Lines**: `backend/src/modules/attendance/services/student-attendance.service.ts:305-345`
- **Theoretical Attack Vector**:
  1. **Proxy Attendance (Identity Spoofing)**: A student in class opens the app and scans the teacher's projected rotating QR code. In the HTTP POST body, the student submits `studentId = Friend_Student_UUID` instead of their own. Because `_principal` was ignored, attendance was recorded for the absent friend.
  2. **Section Mismatch**: A student enrolled in Section B scans a rotating QR code generated for Section A. The service recorded attendance in Section A without asserting active enrollment in `payload.sectionId`.
- **Fix**:
  - In `StudentAttendanceService.scanQrAttendance`:
    1. If `principal.role === 'STUDENT'`, resolve the student profile for `principal.userId` via `studentsPublicService.getStudentByUserId` and enforce that `input.studentId === student.id` (rejecting proxy attempts with `ForbiddenException`).
    2. Query `tx.studentEnrollment` and assert that the student is actively enrolled in `payload.sectionId` (rejecting section mismatches with `BadRequestException`).
- **Regression Tests**:
  - `backend/src/modules/attendance/tests/attendance-security.spec.ts`: `8. Phase 1b Adversarial Regressions > rejects proxy attendance when student user attempts to mark attendance for another studentId (Finding 4)`.
  - `backend/src/modules/attendance/tests/attendance-security.spec.ts`: `8. Phase 1b Adversarial Regressions > rejects attendance scan when student is not enrolled in the QR tokens section (Finding 4)`.

---

### Finding 5 (Medium): Status Code Divergence / Enumeration Oracle on Public Result Verification

- **Severity**: Medium
- **Files & Lines**: `backend/src/modules/exams/services/results-publish.service.ts:325-338`
- **Theoretical Attack Vector**:
  1. An external attacker sends probe requests to `GET /api/v1/exams/verify/public?code=<probe>&sig=<dummy>&tenantId=<tenant>`.
  2. If the `code` did not exist in the database, the server responded with `404 Not Found`.
  3. If the `code` existed but the HMAC signature was invalid, the server threw `BadRequestException: Invalid or tampered verification signature` (`400 Bad Request`).
  4. This divergence allowed an attacker to enumerate valid result verification codes across schools.
- **Fix**:
  - In `ResultsPublishService.verifyPublicResult`, unified the error handling: if the record is not found or the cryptographic signature verification fails, the endpoint throws the identical `NotFoundException('Result not found or verification credentials invalid')`. Both conditions return HTTP 404, defeating the enumeration oracle.
- **Regression Test**:
  - `backend/src/modules/exams/tests/exams-security.spec.ts`: `11. Anti-Enumeration Uniformity on Public Verification (Finding 5)`.

---

### Finding 6 (Medium): Exam Schedule Creation Post-Result Publication (State Immutability Gap)

- **Severity**: Medium
- **Files & Lines**: `backend/src/modules/exams/services/exam-setup.service.ts:135-157`
- **Theoretical Attack Vector**:
  1. An administrator creates an exam, enters marks, and publishes final results (`results.publish`).
  2. Later, an actor with `exam.manage` permission calls `POST /api/v1/exams/schedules` targeting the already-published exam.
  3. Because `createExamSchedule` only checked if the exam existed, a new schedule with custom marks distribution could be added after publication, creating orphaned schedules and invalidating the published cohort tabulation sheet.
- **Fix**:
  - In `ExamSetupService.createExamSchedule`, added immutability assertions:
    ```typescript
    if (exam.status === 'COMPLETED') {
      throw new BadRequestException(
        'Immutability violation: Cannot add schedules to a completed examination',
      );
    }
    const publishedCount = await tx.examResult.count({
      where: { tenantId, examId: parsed.examId, isPublished: true },
    });
    if (publishedCount > 0) {
      throw new BadRequestException(
        'Immutability violation: Cannot add schedules to an examination with already published results',
      );
    }
    ```
- **Regression Test**:
  - `backend/src/modules/exams/tests/exams-security.spec.ts`: `10. Schedule Addition Blocked Post-Publication (Finding 6)`.

---

### Finding 7 (Low): Recipient Phone PII Exposure in Redis Rate Limiting Keys

- **Severity**: Low
- **Files & Lines**: `backend/src/modules/notifications/services/notification-abuse.service.ts:84, 89`
- **Theoretical Attack Vector**:
  1. Rate limiting buckets in Redis were keyed using raw normalized phone numbers: `rl:recip:${tenantId}:${normalizedRecipient}` and `rl:otp:${tenantId}:${normalizedRecipient}`.
  2. Redis persistence snapshots (AOF/RDB), Redis `MONITOR` commands, or Redis operational logs exposed plaintext phone numbers.
- **Fix**:
  - Rate limiting keys now hash the recipient phone number using the application blind index: `rl:recip:${tenantId}:${recipientBidx}` and `rl:otp:${tenantId}:${recipientBidx}`. Plaintext phone numbers are never stored in Redis keys.
- **Regression Test**:
  - `backend/src/modules/notifications/tests/notifications-security.spec.ts`: `protects recipient PII by hashing phone number into blind index in Redis rate limit keys (Finding 8)`.

---

## 3. What Could Not Be Verified (Audit Scope Limitations)

1. **Online Payment Gateway Layer (`modules/payments`)**:
   - The dedicated payment gateway module (incorporating live/sandbox adapters for SSLCommerz, aamarPay, IPN webhook signature verification, and gateway redirect state machines) has not yet been implemented in the codebase.
   - Gateway-specific attack surfaces (e.g. SSLCommerz IPN hash validation, return-URL tampering, payment intent replay attacks) could not be tested and must be formally reviewed upon implementation.
2. **PostgreSQL Concurrent Row Lock Scalability under High Load**:
   - While sequential gap-free receipt generation and wallet deductions were verified under unit transaction isolation, real-world database contention under thousands of concurrent workers against a single tenant's counter row requires load testing against an active PostgreSQL instance.
3. **Hardware Biometric Terminals**:
   - Attendance integration with physical ZKTeco or facial recognition biometric hardware relies on device API webhooks which are mocked in software.

---

## 4. Summary of Patched Files

| File                                                                       | Changes                                                                      |
| :------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| `backend/src/modules/finance/services/payment-collection.service.ts`       | Upfront verification that allocated invoices belong to the paying student.   |
| `backend/src/modules/finance/services/invoice.service.ts`                  | Injected `StudentsPublicService` and added student anti-IDOR scope checks.   |
| `backend/src/modules/finance/services/maker-checker.service.ts`            | Real-time re-validation of remaining due and paid amounts at approval time.  |
| `backend/src/modules/attendance/services/student-attendance.service.ts`    | Added proxy attendance prevention and section enrollment validation.         |
| `backend/src/modules/exams/services/results-publish.service.ts`            | Unified public verification error responses to eliminate enumeration oracle. |
| `backend/src/modules/exams/services/exam-setup.service.ts`                 | Enforced post-publication schedule immutability.                             |
| `backend/src/modules/exams/dto/exams.dto.ts`                               | Adjusted DTO input types for Zod defaults.                                   |
| `backend/src/modules/notifications/services/notification-abuse.service.ts` | Hashed recipient phone numbers into blind indexes for Redis keys.            |
| Domain test suites                                                         | Added comprehensive regression suites covering Findings 1–8.                 |
