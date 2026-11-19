# Phase 4 Adversarial Security Review: Devices, Bridge-Agent, Payroll, Library, Transport, Canteen, Inventory & CMS

**Date:** 2026-11-19  
**Scope:** `devices`, `bridge-agent`, `payroll`, `library`, `transport`, `canteen`, `inventory`, and `cms` across backend controllers, services, guards, offline queue drivers, and public frontend endpoints.  
**Review Type:** Adversarial Security Audit & Penetration Testing Review  
**Status:** All Critical & High findings remediated with automated regression tests passing (86/86 unit/adversarial tests passing).

---

## 1. Executive Summary

This adversarial security review targeted eight core infrastructure and operational modules of the Smart Campus platform. Given that the platform manages sensitive biometric identifiers, minors' geolocation, staff compensation, cafeteria financial balances, and public school web portals, security and data integrity are the highest architectural priorities.

We performed comprehensive threat modeling and targeted attack attempts across the following domains:

1. **Devices & Bridge-Agent:**
   - Attempted attendance event spoofing and signature bypass.
   - Nonce replay attacks and clock skew exploitation (> 5 minutes).
   - State mutation and unauthenticated liveness falsification via forged headers.
   - Ingestion of prohibited biometric templates (fingerprint, iris, face minutiae).
   - Tamper-resistance and offline queue corruption in local bridge deployments.
2. **Payroll (Restricted Data Class):**
   - Separation-of-duties and two-person rule enforcement (preparer vs. approver/finalizer).
   - IDOR and horizontal privilege escalation on employee loans, advances, and repayment histories.
   - Unauthorized viewing and data leakage of AES-256-GCM encrypted compensation figures.
   - Restricted salary view access audit logging (`salary_view_logs`).
3. **Library Circulation:**
   - Concurrent double-issue races for the same physical book copy.
   - Race conditions on member borrowing quotas (`maxBooksAllowed`) via parallel checkout requests.
   - Overdue fine tampering, grace period calculations, and lost book assessment integrity.
4. **Transport & Real-Time Tracking:**
   - GPS telemetry spoofing, "Null Island" (0.0, 0.0) injection, and impossible vehicle speeds (> 140 km/h).
   - Location leakage to unauthorized guardians, teachers, or students not assigned to the active route.
   - Post-trip privacy enforcement: coordinate redaction immediately upon student alighting (`ALIGHTED`).
   - Location trail retention failure and scheduled purge of historical coordinates older than 7 days.
5. **Canteen & Prepaid Wallets:**
   - Concurrent double-spend race conditions in POS purchases resulting in negative ledger balances.
   - Offline sync cumulative spending limit bypasses across repeated offline batch transactions.
   - Untrusted client-supplied item pricing and non-positive transaction amounts.
6. **Inventory & Asset Management:**
   - Negative stock exploitation under parallel concurrent checkouts or adjustments.
   - Unauthorized stock adjustment execution bypassing supervisor approval (`inventory.approve`).
   - Separation-of-duties in purchase request requisitions (two-person rule).
7. **CMS & Public Portal Rendering:**
   - Stored XSS via predictable placeholder token injection (`###SAFE_IFRAME_...###`) in rich text.
   - Embedded iframe sandbox escaping and rogue provider injection.
   - Custom domain squatting and denial-of-service against unverified institutional domains.
   - Exposure of internal notices, unpublished drafts, or staff personal data on public endpoints.
8. **General Security & Multi-Tenancy:**
   - Cross-tenant data leakage and mutation attempts across all endpoints.
   - IDOR on parameterized entity identifiers.

A total of **8 Critical & High findings** were identified, fully remediated in source code, and verified through our automated adversarial test suite.

---

## 2. Vulnerability Matrix & Findings

| #   | Severity     | Module      | Vulnerability Description                                   | File & Line                                | Status    |
| --- | ------------ | ----------- | ----------------------------------------------------------- | ------------------------------------------ | --------- |
| 1   | **CRITICAL** | `canteen`   | Wallet Double-Spend Race Condition in POS Purchases         | `canteen-pos.service.ts:130-222`           | **FIXED** |
| 2   | **CRITICAL** | `cms`       | Stored XSS via Predictable Safe Token Placeholder Injection | `html-sanitizer.ts:134, 245-247`           | **FIXED** |
| 3   | **HIGH**     | `devices`   | State Mutation & Nonce Burning Before HMAC Verification     | `device-auth.guard.ts:76-155`              | **FIXED** |
| 4   | **HIGH**     | `payroll`   | IDOR on Confidential Employee Loan Records                  | `employee-loan.service.ts:122-130`         | **FIXED** |
| 5   | **HIGH**     | `payroll`   | Two-Person Rule Violation in Payroll Finalization           | `payroll-run.service.ts:340-355`           | **FIXED** |
| 6   | **HIGH**     | `library`   | Concurrency Race in Member Max Books Borrowing Limit        | `library-circulation.service.ts:56-111`    | **FIXED** |
| 7   | **HIGH**     | `transport` | Unauthorized Real-Time Bus Tracking via Non-Guardian Roles  | `transport-live-tracking.service.ts:28-42` | **FIXED** |
| 8   | **HIGH**     | `cms`       | Custom Domain Squatting / Takeover Denial of Service        | `cms-domain.service.ts:37-60`              | **FIXED** |
| 9   | **HIGH**     | `canteen`   | Cumulative Daily Offline Limit Bypass in POS Offline Sync   | `canteen-pos.service.ts:284-350`           | **FIXED** |

---

## 3. Detailed Findings, Exploits & Remediations

### Finding 1: [CRITICAL] Canteen Wallet Double-Spend Race Condition under Concurrent POS Sales

- **Component:** `canteen`
- **File & Line:** `backend/src/modules/canteen/services/canteen-pos.service.ts:130-222`
- **Vulnerability:** Under PostgreSQL's default `READ COMMITTED` transaction isolation level, `tx.canteenWalletLedger.aggregate` reads the sum of ledger entries without taking row-level locks on the underlying wallet. When two POS purchase requests for 1,000 poisha arrive simultaneously for a wallet holding exactly 1,000 poisha, both read 1,000 poisha before either commits. Both pass the balance sufficiency check, and both insert a `-1000` debit entry into `canteen_wallet_ledger`. The final wallet balance drops to `-1000` poisha (an unpermitted overdraft).
- **Exploit Steps:**
  1. Student wallet has a balance of 100 BDT (10,000 poisha).
  2. An attacker triggers two parallel POS terminals or requests simultaneously at the same millisecond for 100 BDT each.
  3. Both transactions aggregate existing ledger entries concurrently and compute `currentBalance = 10000`.
  4. Both transactions pass `currentBalance >= totalAmount`.
  5. Both transactions insert `PURCHASE` ledger rows.
  6. Ledger sum becomes `-10000` poisha (100 BDT double-spend).
- **Remediation:**
  - Acquired an exclusive row lock on the `canteenWallet` row within the transaction before reading the ledger sum:
    ```typescript
    await tx.canteenWallet.update({
      where: { tenantId_id: { tenantId, id: wallet.id } },
      data: { updatedAt: new Date() },
    });
    ```
    PostgreSQL holds an exclusive row lock until transaction commit/rollback, strictly serializing concurrent purchases or top-ups for that specific card/wallet.
  - Added an invariant check before writing debit ledger entries:
    ```typescript
    if (balanceAfter < 0n) {
      throw new BadRequestException(
        'Insufficient wallet balance: debit would result in negative balance.',
      );
    }
    ```
- **Verification:** Verified via `phase4-adversarial.spec.ts` -> `"CanteenPosService.processSale: locks wallet row and rejects negative balance after deduction"`.

---

### Finding 2: [CRITICAL] Stored XSS via Predictable Safe Token Placeholder Injection in CMS Sanitizer

- **Component:** `cms`
- **File & Line:** `backend/src/modules/cms/utils/html-sanitizer.ts:134, 245-247`
- **Vulnerability:** The CMS rich text sanitizer replaced allowed iframes with a static token placeholder `###SAFE_IFRAME_${encodeURIComponent(safeAttrs.join(' '))}###` in Step 3, and then blindly expanded all occurrences matching `/###SAFE_IFRAME_(.*?)###/g` in Step 5 back into `<iframe ${decodeURIComponent(attrs)}></iframe>`. Because the token prefix was static and predictable, and raw input was never scrubbed for this token, an attacker could directly inject the encoded token in news or page content. Step 5 expanded it into an arbitrary `<iframe>` with `javascript:` URIs and `onload` handlers executing in the context of the user's browser.
- **Exploit Steps:**
  1. An attacker authors a news article or page draft containing:
     `###SAFE_IFRAME_src%3D%22javascript%3Aalert(document.cookie)%22%20onload%3D%22alert(1)%22###`
  2. Steps 1 through 4 treat this as benign plain text.
  3. Step 5 executes regex replacement and decodes the string into:
     `<iframe src="javascript:alert(document.cookie)" onload="alert(1)"></iframe>`
  4. When rendered on the public website, arbitrary JavaScript executes.
- **Remediation:**
  - Added pre-sanitization scrubbing to remove any literal `###SAFE_IFRAME_` tokens from untrusted user input.
  - Replaced predictable string tokens with a cryptographically random 128-bit invocation secret (`crypto.randomBytes(16).toString('hex')`) and an in-memory `Map<string, string>`. Only iframes generated by the server during that specific sanitization pass can be restored.
  - Hardened iframe sandbox by removing the dangerous `allow-same-origin` token, allowing only `sandbox="allow-scripts"`.
- **Verification:** Verified via `phase4-adversarial.spec.ts` -> `"sanitizeCmsRichText: neutralizes injected placeholder token and strips script execution"`.

---

### Finding 3: [HIGH] State Mutation & Nonce Burning Before HMAC Verification in Device Hardware Guard

- **Component:** `devices`
- **File & Line:** `backend/src/modules/devices/guards/device-auth.guard.ts:76-155`
- **Vulnerability:** `DeviceAuthGuard` recorded the request nonce (`tx.deviceNonce.create`) and updated the terminal's `lastSeenAt` timestamp (`tx.device.update`) in Step 3 _before_ validating the HMAC-SHA256 signature in Step 4. If signature verification failed, Step 3 had already committed in a separate transaction.
- **Exploit Steps:**
  1. An unauthenticated attacker sends an HTTP request with a known `x-tenant-id` and `x-device-id`, an arbitrary `x-nonce`, and an invalid `x-signature`.
  2. The server records the nonce and updates `lastSeenAt` to `NOW()`.
  3. The server then throws `UnauthorizedException('Invalid device signature')`.
  4. The attacker successfully fakes terminal liveness (making a disconnected or stolen device appear active).
  5. Furthermore, if a legitimate device experiences a transient network body corruption, its nonce is permanently burned in the cloud DB; retry requests are rejected with `"Replayed nonce detected"`.
- **Remediation:**
  - Reordered the guard logic: The device is queried read-only first. The cryptographic HMAC-SHA256 signature is verified _prior_ to any database write. Only if the cryptographic signature is valid does the guard record the nonce and update `lastSeenAt`.
- **Verification:** Verified via `phase4-adversarial.spec.ts` -> `"DeviceAuthGuard: rejects invalid HMAC signature WITHOUT burning nonce or updating lastSeenAt"`.

---

### Finding 4: [HIGH] IDOR and Information Disclosure on Employee Loans & Salary Advances

- **Component:** `payroll`
- **File & Line:** `backend/src/modules/payroll/services/employee-loan.service.ts:122-130`, `backend/src/modules/payroll/payroll.controller.ts:125-130`
- **Vulnerability:** `GET /payroll/loans/teacher/:teacherId` required permission `payslip.self`, which is held by regular teachers and staff. However, `EmployeeLoanService.listTeacherLoans` simply queried `where: { tenantId, teacherId }` without verifying whether the caller owned the `teacherId` or had administrative finance privileges (`FINANCE_ROLES`).
- **Exploit Steps:**
  1. Teacher A logs in with valid credentials (`payslip.self`).
  2. Teacher A calls `GET /payroll/loans/teacher/<Teacher_B_UUID>`.
  3. The endpoint returns Teacher B's loan amounts, monthly installments, remaining balance, disbursement reason, and full repayment history.
- **Remediation:**
  - Passed `principal` to `listTeacherLoans` and enforced ownership:
    ```typescript
    const isPrivileged = FINANCE_ROLES.has(principal.role);
    const isSelf = teacher.userId === principal.userId;
    if (!isPrivileged && !isSelf) {
      throw new ForbiddenException(
        'Access denied: You are not authorized to view loan records for this employee',
      );
    }
    ```
  - Added mandatory access logging to `salary_view_logs` whenever loan details are accessed.
- **Verification:** Verified via `phase4-adversarial.spec.ts` -> `"EmployeeLoanService: blocks teacher from viewing another teacher loans (IDOR)"`.

---

### Finding 5: [HIGH] Two-Person Rule Enforcement Gap in Payroll Finalization

- **Component:** `payroll`
- **File & Line:** `backend/src/modules/payroll/services/payroll-run.service.ts:340-355`
- **Vulnerability:** While `approveRun` enforced that the preparer could not approve the run (`run.preparerId !== principal.userId`), `finalizeRun` omitted this check. An accountant who drafted a run could finalize it once an accomplice or junior admin approved it, violating complete end-to-end separation of duties.
- **Exploit Steps:**
  1. Preparer A drafts and calculates monthly payroll.
  2. Approver B approves the run.
  3. Preparer A calls `POST /payroll/runs/:id/finalize`, disbursing payroll adjustments and updating loan repayments directly.
- **Remediation:**
  - Added explicit two-person rule verification in `finalizeRun`:
    ```typescript
    if (run.preparerId && run.preparerId === principal.userId) {
      throw new BadRequestException(
        'Two-person rule violation: The preparer of a payroll run cannot finalize their own run. An independent administrative reviewer is required.',
      );
    }
    ```
- **Verification:** Verified via `phase4-adversarial.spec.ts` -> `"PayrollRunService.finalizeRun: blocks preparer from finalizing their own payroll run (Two-Person Rule)"`.

---

### Finding 6: [HIGH] Concurrency Race in Member Max Borrowing Limit in Library Circulation

- **Component:** `library`
- **File & Line:** `backend/src/modules/library/services/library-circulation.service.ts:56-111`
- **Vulnerability:** While book copy availability was checked via atomic conditional update (`updateMany({ where: { status: 'AVAILABLE' } })`), the member borrowing quota check was performed in-memory: `if (member.issuedBooksCount >= member.maxBooksAllowed)`. Two concurrent requests to borrow two different available books for the same student or teacher passed the check simultaneously, incrementing `issuedBooksCount` past `maxBooksAllowed`.
- **Exploit Steps:**
  1. Student has quota of 2 books and currently has 1 book issued.
  2. Two parallel checkout requests for Book Copy X and Book Copy Y arrive at the exact same millisecond.
  3. Both threads read `issuedBooksCount = 1` (< 2).
  4. Both threads issue their respective book copies and increment `issuedBooksCount` to 2 and then 3.
  5. The student has 3 books issued, violating institutional policy.
- **Remediation:**
  - Replaced the in-memory read-then-write check with an atomic conditional increment:
    ```typescript
    const memberUpdate = await tx.libraryMember.updateMany({
      where: {
        tenantId,
        id: dto.memberId,
        status: 'ACTIVE',
        issuedBooksCount: { lt: member.maxBooksAllowed },
      },
      data: {
        issuedBooksCount: { increment: 1 },
      },
    });
    if (memberUpdate.count === 0) {
      throw new BadRequestException(
        `Member ${member.cardNumber} has reached the maximum allowed limit of ${member.maxBooksAllowed} issued books`,
      );
    }
    ```
- **Verification:** Verified via `phase4-adversarial.spec.ts` -> `"LibraryCirculationService: atomically blocks issuing when member reached maxBooksAllowed"`.

---

### Finding 7: [HIGH] Unauthorized Real-Time Bus Tracking via Non-Guardian Roles

- **Component:** `transport`
- **File & Line:** `backend/src/modules/transport/services/transport-live-tracking.service.ts:28-42`
- **Vulnerability:** In `getChildLiveTracking`, the verification check read:
  ```typescript
  if (principal.role === 'GUARDIAN') {
    const relationship = await tx.studentGuardian.findFirst({ ... });
    if (!relationship) throw new ForbiddenException(...);
  }
  ```
  If an authenticated caller possessed a non-guardian role (such as `TEACHER` or `STUDENT`), the check was skipped entirely, allowing the caller to stream real-time GPS coordinates, vehicle registration, and driver phone numbers for any student in the school.
- **Exploit Steps:**
  1. User logs in with student or teacher credentials.
  2. Calls `GET /transport/tracking/child/<victim_student_uuid>`.
  3. Because `principal.role !== 'GUARDIAN'`, the guardian relationship check was bypassed.
  4. The endpoint returned real-time latitude, longitude, speed, driver name, and driver phone.
- **Remediation:**
  - Implemented deny-by-default access control:
    - If `GUARDIAN`: caller must be an active guardian of the student.
    - If `STUDENT`: student's user ID must match caller's user ID.
    - If staff/admin: caller must possess administrative fleet tracking permissions (`SUPER_ADMIN`, `ADMIN`, or `transport.track.fleet`).
    - All other callers are strictly rejected with `ForbiddenException`.
- **Verification:** Verified via `phase4-adversarial.spec.ts` -> `"TransportLiveTrackingService: blocks unauthorized non-guardian users from tracking student bus"`.

---

### Finding 8: [HIGH] Custom Domain Squatting / Takeover Denial of Service

- **Component:** `cms`
- **File & Line:** `backend/src/modules/cms/services/cms-domain.service.ts:37-60`
- **Vulnerability:** When a domain was registered via `registerDomain`, any existing entry matching `domain` in `cms_custom_domains` caused an immediate `ConflictException('Domain is already registered to another institution')`, even if the existing record was in status `PENDING` or `FAILED` and had never been verified via DNS. A malicious tenant could squat any legitimate school domain (e.g. `rajshahi-college.edu.bd`) without ever owning DNS control, permanently locking the real school out of registering and verifying their domain.
- **Exploit Steps:**
  1. Tenant B registers `school-a.edu.bd`. A `PENDING` verification token is created for Tenant B.
  2. Tenant B does not own DNS for `school-a.edu.bd` and cannot verify it.
  3. Tenant A (the real school) tries to register `school-a.edu.bd` on their legitimate portal.
  4. Server throws `ConflictException`, permanently blocking Tenant A.
- **Remediation:**
  - Updated `registerDomain` logic: Only active, fully `VERIFIED` domains block new registrations. If an existing record is in status `PENDING` or `FAILED`, the legitimate owner can challenge and re-register the domain, generating a fresh verification token. Ownership is established strictly by who can solve the DNS TXT cryptographic challenge.
- **Verification:** Verified via `phase4-adversarial.spec.ts` -> `"CmsDomainService.registerDomain: allows real owner to claim squatted unverified domain"`.

---

### Finding 9: [HIGH] Cumulative Daily Offline Limit Bypass in Canteen POS Offline Sync

- **Component:** `canteen`
- **File & Line:** `backend/src/modules/canteen/services/canteen-pos.service.ts:284-350`
- **Vulnerability:** `reconcileOfflineBatch` only evaluated `if (saleAmount > wallet.offlineDailyLimitMinorUnits)` on a per-transaction basis. If an offline terminal submitted 10 offline sales of 19,000 poisha each for a wallet capped at 20,000 poisha daily, none triggered the single-sale threshold, allowing 190,000 poisha of offline debt to sync without a conflict flag.
- **Exploit Steps:**
  1. Card has an offline daily limit of 200 BDT (20,000 poisha).
  2. An attacker or compromised terminal creates 10 separate offline sales of 19,000 poisha each during network downtime.
  3. On sync, each sale is evaluated independently: `19000 <= 20000`.
  4. All 10 sales sync without flagging an offline limit conflict, draining 1,900 BDT.
- **Remediation:**
  - Implemented cumulative daily offline tracking: On sync, the system aggregates all prior offline sync sales for that wallet on the client timestamp's calendar day. If `cumulativeOfflineToday + saleAmount > wallet.offlineDailyLimitMinorUnits`, the transaction is flagged with `hasConflict: true` and documented in `conflictNotes`.
  - Added validation ensuring `totalAmountMinorUnits > 0`.
- **Verification:** Verified via `phase4-adversarial.spec.ts` -> `"CanteenPosService.reconcileOfflineBatch: flags conflict on cumulative offline daily limit bypass"`.

---

## 4. What Could Not Be Verified

While all software invariants, cryptographic checks, database boundaries, and access control policies were verified with automated regression tests, the following environmental aspects could not be tested inside this CI/code environment:

1. **Physical Biometric Sensor Tampering:**
   - Physical probe attacks on ZKTeco optical or capacitive fingerprint sensors, facial recognition 3D liveness bypasses using silicon masks, or direct hardware bus sniffing on terminal motherboard I2C/SPI lines.
2. **Proprietary ZKTeco DLL Runtime Behavior:**
   - In production Windows environments where the closed-source `zkemkeeper.dll` ActiveX control is used instead of socket framing, vendor buffer overflows or memory safety bugs inside `zkemkeeper.dll` cannot be verified via TypeScript tests.
3. **Hardware GPS Spoofing via SDR:**
   - Real-world RF spoofing of GPS satellite signals using Software Defined Radios (HackRF/BladeRF) transmitting simulated NMEA coordinates within valid Bangladesh bounding boxes and realistic speeds.
4. **Live DNS TXT Record Propagation Delays:**
   - Global DNS propagation latency across external authoritative DNS nameservers (e.g. BTCL `.edu.bd`, Cloudflare, Route53) during live custom domain verification.
5. **Physical Hardware Token Extraction:**
   - Direct flash memory dumping or side-channel extraction of the HMAC device secret stored in plaintext on low-cost physical microcontrollers if school terminals lack secure elements (TPM / ATECC608A).

---

## 5. Security Recommendations for Production Deployment

1. **VLAN Segmentation for Attendance & POS Hardware:**
   - All biometric terminals and canteen POS tablets MUST be assigned to an isolated, non-routable Hardware VLAN (e.g. 10.10.x.x) with no direct internet access. Only the bridge agent server should have a dual-homed NIC communicating between the device VLAN and the cloud.
2. **DNS Registrar MFA for Institutions:**
   - Require school IT administrators to enforce hardware-token MFA on their domain registrars (BTCL / Cloudflare) to prevent DNS record tampering.
3. **Automated Cron Scheduling for Retention:**
   - Ensure the scheduled task executing `TransportRetentionService.cleanOldTrails()` runs daily at 03:00 Asia/Dhaka to prevent disk exhaustion and comply with data minimization principles.
