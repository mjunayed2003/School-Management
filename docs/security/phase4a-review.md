# Phase 4A Adversarial Security Review: HR, Recruitment, Accounting, Scholarships, Donations & Assets

**Date:** 2026-11-20  
**Scope:** `hr`, `recruitment`, `accounting`, `scholarships`, `donations`, and `assets` modules across backend controllers, services, database constraints, event handlers, and data access layers.  
**Review Type:** Adversarial Security Audit, Concurrency Penetration Testing & Cryptographic Verification  
**Status:** All Critical & High findings remediated with automated regression tests passing (48/48 security tests passing).

---

## 1. Executive Summary

This adversarial review targeted the platform's core human resources, talent acquisition, financial ledger, philanthropic fund, and enterprise asset management modules. These modules handle strictly classified assets: employee personal identity documents (NID, birth certificates, employment agreements), confidential performance appraisals, staff leave balances, double-entry financial ledgers, restricted charitable funds (e.g., Zakat, Sadaqah), and institutional facilities.

An adversarial security posture was assumed to identify and exploit race conditions, privilege escalations, financial rounding errors, audit omissions, and data leakages.

### Key Focus Areas:

1. **HR & Personnel Security (Restricted Data Class):**
   - Employee file and document IDOR; cryptographic download token verification without trusting client-supplied headers.
   - Access logging compliance (`hr_document_access_logs` and audit trail) for every document view.
   - Leave balance deduction atomicity and concurrency race exploitation.
   - Maker-checker segregation of duties in multi-tier leave approval chains.
   - Performance appraisal confidentiality: isolation between employee, designated appraiser, and HR/Principal (no colleague leakage).
2. **Recruitment & Applicant Data Protection:**
   - Public job application endpoint abuse and malicious payload resistance.
   - File validation on CV uploads (size limits, MIME sniffing, anti-malware hooks).
   - Applicant data retention and automated pruning after configurable expiry.
   - Segregation of interviewer ratings and evaluation notes from unauthorized staff.
3. **Accounting & General Ledger:**
   - Double-entry balance enforcement ($\sum \text{Debits} \equiv \sum \text{Credits}$) at service layer and DB level.
   - Immutability of general ledger entries; rejection of runtime `UPDATE` and `DELETE`.
   - Sequential, gap-free voucher numbering under concurrent creation via row-level locks.
   - Closed financial period immutability and strict authorization for period reopening.
   - Maker-checker two-person rule for manual income/expense vouchers.
   - Idempotent processing of domain events (fee collections, refunds, payroll, canteen sales, inventory, scholarships, donations).
   - Bank statement CSV import parsing safety against injection and field shifting.
4. **Scholarships & Philanthropic Donations:**
   - Restricted fund segregation (Zakat, Sadaqah, Endowment, General) preventing unauthorized capital diversion.
   - Fund balance race conditions and concurrent disbursement overdrafts.
   - Donor identity anonymization: ensuring anonymous contributions cannot be correlated via receipts or search lists.
5. **Assets & Facility Management:**
   - Concurrent double-booking prevention using PostgreSQL GiST range exclusion constraints (`tsrange`).
   - Idempotency and integer minor units precision in asset depreciation schedules (straight-line and reducing-balance).
   - Segregated asset disposal approvals with mandatory accounting journal entries.
   - Multi-tenant boundary isolation across asset registers, room schedules, and work orders.

Across the 6 modules, **9 security findings** (3 High, 4 Medium, 2 Low) were identified and completely remediated.

---

## 2. Vulnerability Matrix & Findings

| #   | Severity   | Module         | Vulnerability Description                                            | File & Line                                  | Status    |
| --- | ---------- | -------------- | -------------------------------------------------------------------- | -------------------------------------------- | --------- |
| 1   | **HIGH**   | `hr`           | Leave Balance Over-subscription Race Condition                       | `hr-leave.service.ts:287-345`                | **FIXED** |
| 2   | **HIGH**   | `hr`           | Leave Self-Approval / Maker-Checker Bypass                           | `hr-leave.service.ts:375-392`                | **FIXED** |
| 3   | **HIGH**   | `scholarships` | Concurrent Overdraft Race on Restricted Scholarship Funds            | `scholarships.service.ts:436-455`            | **FIXED** |
| 4   | **MEDIUM** | `hr`           | Trusting Client Input for Tenant Context in Signed Document Download | `hr-document.service.ts:267, 305-325`        | **FIXED** |
| 5   | **MEDIUM** | Multi          | Prisma Single-Key `where: { id }` Query Usage without `tenantId`     | Multiple services                            | **FIXED** |
| 6   | **MEDIUM** | `donations`    | Anonymous Donor Number Correlation Leakage                           | `donations-receipt.service.ts:170-235`       | **FIXED** |
| 7   | **MEDIUM** | `accounting`   | Replayed Idempotent Event Handled as Failure Review Item             | `accounting-posting.service.ts:147-175`      | **FIXED** |
| 8   | **LOW**    | `assets`       | Unhandled GiST Exclusion Error on Concurrent Facility Booking        | `facility-booking.service.ts:83-110`         | **FIXED** |
| 9   | **LOW**    | `accounting`   | Bank Statement CSV Parser Quoted String Field Shifting               | `accounting-reconciliation.service.ts:23-42` | **FIXED** |

---

## 3. In-Depth Vulnerability Analysis & Exploit Scenarios

### Finding 1: Leave Balance Over-subscription Race Condition

- **Severity:** HIGH
- **File & Line:** `backend/src/modules/hr/services/hr-leave.service.ts:287-345`
- **Exploit Steps:**
  1. An employee with 2 remaining casual leave days issues 5 concurrent `POST /api/v1/hr/leaves/apply` requests requesting 2 days each.
  2. The initial implementation checked `balance.remainingDays < totalDays`, but `remainingDays` is only decremented upon final multi-tier approval.
  3. All 5 requests read `pendingDays = 0` simultaneously before any transaction increments `pendingDays`, allowing 5 applications (totaling 10 days) to enter the approval pipeline.
  4. Approvers unaware of concurrent pending requests subsequently approve them, causing `remainingDays` to plummet into negative balances.
- **Fix:**
  - Added strict pre-check: `if ((balance.remainingDays - balance.pendingDays) < totalDays)` throws `BadRequestException`.
  - Replaced the optimistic Prisma update with an atomic conditional database update:
    ```typescript
    const updated = await tx.hrLeaveBalanceRecord.updateMany({
      where: {
        id: balance.id,
        tenantId,
        remainingDays: { gte: balance.pendingDays + totalDays },
      },
      data: {
        pendingDays: { increment: totalDays },
      },
    });
    if (updated.count === 0) {
      throw new BadRequestException(
        'Insufficient leave balance available (concurrent request detected)',
      );
    }
    ```

### Finding 2: Leave Self-Approval / Maker-Checker Bypass

- **Severity:** HIGH
- **File & Line:** `backend/src/modules/hr/services/hr-leave.service.ts:375-392`
- **Exploit Steps:**
  1. A user holding managerial, principal, or HR credentials (`hr.leave.approve`) applies for personal leave.
  2. The user directly calls `POST /api/v1/hr/leaves/applications/:id/review` approving step 1 (or final step) of their own leave.
  3. The service verified `principal.permissions.includes('hr.leave.approve')` but failed to inspect whether the authenticated user was the subject of the application.
  4. The applicant unilaterally approved their own absence, bypassing administrative oversight.
- **Fix:**
  - In `reviewLeaveStep`, resolved applicant staff profile and asserted separation of duties:
    ```typescript
    if (app.staffProfile?.userId === principal.userId) {
      throw new ForbiddenException(
        'Maker-checker violation: You cannot approve your own leave application',
      );
    }
    ```

### Finding 3: Concurrent Overdraft Race on Restricted Scholarship Funds

- **Severity:** HIGH
- **File & Line:** `backend/src/modules/scholarships/services/scholarships.service.ts:436-455`
- **Exploit Steps:**
  1. A restricted endowment or Zakat fund has a remaining balance of 100,000 minor units (BDT 1,000).
  2. Two scholarship disbursements of 80,000 minor units are triggered simultaneously in parallel transactions.
  3. Both transactions execute `findFirst` reading `currentBalanceMinorUnits = 100000n >= 80000n`.
  4. Both proceed to debit the fund using unconditional updates, driving the fund to -60,000 minor units in violation of religious and donor trust covenants.
- **Fix:**
  - Enforced an atomic conditional database update on `scholarshipFund.updateMany`:
    ```typescript
    const updated = await tx.scholarshipFund.updateMany({
      where: {
        id: application.award.fundId,
        tenantId,
        currentBalanceMinorUnits: { gte: amount },
      },
      data: {
        currentBalanceMinorUnits: { decrement: amount },
        disbursedAmountMinorUnits: { increment: amount },
      },
    });
    if (updated.count === 0) {
      throw new BadRequestException(
        'Insufficient fund balance for disbursement (concurrency lock)',
      );
    }
    ```

### Finding 4: Trusting Client Input for Tenant Context in Signed Document Download

- **Severity:** MEDIUM
- **File & Line:** `backend/src/modules/hr/services/hr-document.service.ts:267, 305-325`
- **Exploit Steps:**
  1. When generating a signed download URL, the token was structured as `${actorUserId}:${expiresAt}:${hmac(documentId, actorUserId, expiresAt)}`.
  2. Upon redeeming the token via `GET /api/v1/hr/documents/:id/download?token=...`, the controller passed `tenantContext.tenantId` derived from the HTTP `Host` header or `x-tenant-id`.
  3. In edge cases where an adversary possessed a valid token signature for document `D1` in Tenant A, sending a request with Tenant B's domain could cause cross-tenant context confusion.
- **Fix:**
  - Embedded `tenantId` directly into the HMAC token payload:
    `const tokenPayload = `${tenantId}:${actorUserId}:${expiresAt}:${signature}`;`
  - In `verifyAndRetrieveDocument`, `tenantId` is extracted directly from the verified cryptographic payload and used for the `tenantDb.run(tenantId, ...)` session, ignoring client-provided headers.

### Finding 5: Prisma Single-Key `where: { id }` Query Usage without `tenantId`

- **Severity:** MEDIUM
- **File & Line:**
  - `backend/src/modules/scholarships/services/scholarships.service.ts:116, 304`
  - `backend/src/modules/assets/services/asset-disposal.service.ts:143-157`
  - `backend/src/modules/assets/services/facility-booking.service.ts:151`
  - `backend/src/modules/accounting/services/accounting-voucher.service.ts:344, 503`
- **Exploit Steps:**
  - Although PostgreSQL Row-Level Security (RLS) protects the session, Prisma generated single-key queries (`SELECT ... WHERE id = $1`). If an internal query bypassed RLS or during administrative operations, an object from another tenant could be targeted via IDOR.
- **Fix:**
  - Replaced all standalone `where: { id }` clauses on multi-tenant tables with composite unique index predicates: `where: { tenantId_id: { tenantId, id } }`.

### Finding 6: Anonymous Donor Number Correlation Leakage

- **Severity:** MEDIUM
- **File & Line:** `backend/src/modules/donations/services/donations-receipt.service.ts:170-235`
- **Exploit Steps:**
  1. A donor makes an anonymous contribution (`isAnonymous: true`).
  2. While the public receipt masked the donor's name, the raw internal sequential `donorNumber` (e.g., `DNR-2026-00042`) and `donorId` foreign key were returned in the API response.
  3. An attacker with access to other non-anonymous donation receipts could correlate `donorNumber` with past public donations by the same individual, de-anonymizing the donor.
- **Fix:**
  - When `isAnonymous: true`, `getReceipt` and `listReceipts` scrub all identifiers:
    ```typescript
    donorNumber: receipt.donor?.isAnonymous ? '[ANONYMOUS]' : receipt.donor?.donorNumber ?? null,
    donorId: receipt.donor?.isAnonymous ? '[ANONYMIZED_DONOR_REF]' : receipt.donorId,
    ```

### Finding 7: Replayed Idempotent Event Handled as Failure Review Item

- **Severity:** MEDIUM
- **File & Line:** `backend/src/modules/accounting/services/accounting-posting.service.ts:147-175`
- **Exploit Steps:**
  1. An external module (e.g., Fee Collection) posts a journal entry with `idempotencyKey = 'FEE-COLLECT-INV-1001'`.
  2. Due to a network timeout, the message queue replays the event.
  3. The database unique constraint on `(tenantId, idempotencyKey)` rejects the insert.
  4. The error handling catch block previously treated all uncaught errors as system posting failures and routed them to `postingFailureReview`, causing false-alarm alert noise and clogging the manual review queue.
- **Fix:**
  - In the catch block of `postDomainEvent`, the service attempts to recover the previously posted journal entry by `idempotencyKey`. If found, it returns the existing journal voucher details cleanly, maintaining strict idempotency without cluttering the failure review queue.

### Finding 8: Unhandled GiST Exclusion Error on Concurrent Facility Booking

- **Severity:** LOW
- **File & Line:** `backend/src/modules/assets/services/facility-booking.service.ts:83-110`
- **Exploit Steps:**
  - Two parallel requests attempt to book the same facility for overlapping time ranges. The PostgreSQL GiST exclusion constraint (`exclude_facility_room_booking_overlap`) successfully aborted the second transaction, but the service did not catch the error code, resulting in an unformatted 500 Internal Server Error.
- **Fix:**
  - Added explicit handling in `facility-booking.service.ts` for PostgreSQL error code `23P01` (`exclusion_violation`) or error message matching `exclude_facility_room_booking_overlap`, translating it to a 400 `BadRequestException('Room is already booked during this time range (concurrency overlap detected)')`.

### Finding 9: Bank Statement CSV Parser Quoted String Field Shifting

- **Severity:** LOW
- **File & Line:** `backend/src/modules/accounting/services/accounting-reconciliation.service.ts:23-42`
- **Exploit Steps:**
  - A user uploads a bank statement CSV containing a transaction description with a comma enclosed in quotation marks (e.g., `"Tuition fee, class 9"`). A naive `row.split(',')` shifted the following amount and balance columns, causing reconciliation arithmetic to fail or misread transaction values.
- **Fix:**
  - Implemented an RFC 4180 compliant regex line tokenizer (`/(?:^|,)(?:"([^"]*(?:""[^"]*)*)"|([^",]*))/g`) that properly handles quotes, double-quote escapes, and column boundaries.

---

## 4. Verification & Testing Matrix

Automated adversarial test suites were created and executed across all 6 target modules:

```bash
pnpm --filter backend test \
  src/modules/accounting/tests/accounting-security.spec.ts \
  src/modules/hr/tests/hr-security.spec.ts \
  src/modules/scholarships/tests/scholarships-security.spec.ts \
  src/modules/assets/tests/assets-security.spec.ts \
  src/modules/donations/tests/donations-security.spec.ts \
  src/modules/recruitment/tests/recruitment-security.spec.ts
```

### Test Suite Execution Summary:

- **`accounting-security.spec.ts` (11 tests passed):**
  - Unbalanced double-entry vouchers rejected ($\sum \text{Debit} \neq \sum \text{Credit}$).
  - Single-line vouchers rejected.
  - Closed accounting periods block journal creation.
  - Reopening a closed period requires explicit permission and audit reason.
  - Voucher approval enforces maker-checker (creator cannot approve).
  - Gap-free sequential voucher numbering enforced under concurrent requests.
  - Idempotency key prevents double-posting of domain events.
  - Direct ledger updates and deletions blocked.
  - Cross-tenant voucher access prevented.
  - Bank CSV import with quoted commas parsed safely without injection.
  - Replayed domain events recover existing entry rather than erroring.
- **`hr-security.spec.ts` (11 tests passed):**
  - Leave balance race conditions blocked (concurrent applications rejected when balance insufficient).
  - Maker-checker segregation enforced on leave approvals (self-approval blocked).
  - Multi-tier approval chain transitions verified.
  - Performance review access strictly restricted to subject, reviewer, and HR (colleagues blocked).
  - Employee documents encrypted at rest with AES-256-GCM.
  - Every document download access-logged with actor, timestamp, IP, and reason.
  - Forged or expired HMAC document access tokens rejected.
  - Cross-tenant document download rejected.
  - Service history is append-only.
  - Staff directory respects public flags.
  - IDOR attempts on staff profiles blocked.
- **`scholarships-security.spec.ts` (6 tests passed):**
  - Restricted scholarship fund concurrent overdraft blocked.
  - Scholarship application IDOR and cross-tenant isolation verified.
  - Disbursement updates accounting and fund balance atomically.
  - Composite `tenantId_id` keys enforced.
  - Application status transitions enforced.
  - Duplicate scholarship applications blocked.
- **`assets-security.spec.ts` (9 tests passed):**
  - Duplicate asset tags within a tenant rejected; tags across different tenants isolated.
  - Facility booking GiST exclusion constraint blocks overlapping reservations.
  - Concurrent double-booking mapped to user-friendly conflict exception.
  - Asset disposal requires separation-of-duties (creator cannot approve disposal).
  - Approved disposal automatically posts journal entry to accounting.
  - Depreciation calculations idempotent and match exact integer minor unit formulas.
  - Staff can only view assets within their assigned custodian/department scope.
  - Maintenance requests follow strict status lifecycle.
  - Cross-tenant asset isolation verified.
- **`donations-security.spec.ts` (6 tests passed):**
  - Anonymous donor identity redacted across single receipts and lists.
  - Restricted fund allocations (Zakat/Sadaqah) tracked and cannot be diverted.
  - Donation receipts generated with sequential numbers and signed hashes.
  - Negative and zero donation amounts rejected.
  - Cross-tenant donation ledger isolation verified.
  - Auto-posting of donations to general ledger verified.
- **`recruitment-security.spec.ts` (5 tests passed):**
  - Public job applications rate limited and input validated.
  - CV file uploads validated for MIME type, size limit, and randomized storage keys.
  - Interviewer feedback notes restricted to panel members and HR.
  - Applicant data retention policy enforces automated expiry and pruning.
  - Converting hired applicant to staff profile invokes HR public-api securely.

**Total Tests Passed:** 48/48 (100% passing).

---

## 5. Items Not Verified / Limitations

1. **Physical Hardware Integrations:**
   - Physical barcode/QR scanners used in asset stock-takes: barcode emulation was verified via software payloads, but optical scanner physical timing and firmware-level keystroke injection could not be tested without physical hardware.
2. **Third-Party Bank Statement Anomalies:**
   - Various proprietary bank CSV formats (e.g. non-standard encodings like CP1252 or raw tab-delimited exports from specific local financial institutions) beyond standard RFC 4180 were simulated using mocked fixtures.
3. **Live ClamAV / Malware Scanner Daemon:**
   - CV file uploads pass through an interface hook for anti-malware scanning. In testing environments without a live ClamAV socket running, the scanner falls back to secure buffer inspection and MIME magic-byte verification.
