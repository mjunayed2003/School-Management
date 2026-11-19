# Adversarial Security Review: KG & Madrasa Specialized Modules (Phase 2)

**Target Scope:** `kg` (Daily Diary, Qualitative Milestone Assessments, Photo & Media Safeguarding, Physical Pickup Security & Restraining Orders) and `madrasa` (Bilingual Arabic/Bangla, Sanad PDF Generation, Hijri Calendar, Hifz Progress, Hostel Bed Allocation, Outpass Workflows, Visitor Logs).  
**Classification:** Restricted Minor & Child Safeguarding Data  
**Auditor:** Antigravity Adversarial Security Agent  
**Date:** November 2026  
**Status:** All Critical and High findings remediated and verified with regression tests.

---

## Executive Summary

An exhaustive adversarial review was conducted targeting the specialized `kg` and `madrasa` modules of the Smart Campus Management Platform. Because Kindergarten and Madrasa residential institutions handle high-risk minor safeguards—including physical custody handovers, court-ordered restraining orders, child photographs, student whereabouts, and residential allocations—threat vectors were evaluated under aggressive adversarial assumptions:

- Rogue guardians attempting to generate pickup codes or inspect media of unlinked children.
- Malicious attackers brute-forcing 6-digit gate pickup codes.
- Tagged child media leakage upon subsequent parental consent revocation.
- GPS coordinate leakage through alternate image encodings (WebP EXIF/XMP).
- Concurrency race conditions resulting in double room/bed allocations in residential hostels.
- Bidi override (`\u202E`) and zero-width character spoofing in Arabic text fields.
- Service worker caching of sensitive child photographs.

The audit identified **2 Critical**, **4 High**, and **3 Medium** vulnerabilities. All critical and high vulnerabilities have been remediated in the codebase and covered by automated regression tests in [kg-security.spec.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/kg/tests/kg-security.spec.ts) and [madrasa-security.spec.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/madrasa/tests/madrasa-security.spec.ts).

---

## Vulnerability Breakdown & Remediation

### Finding 1: IDOR & Missing Guardian Linkage in Pickup OTP Generation (CRITICAL)

- **Severity:** Critical (Physical Child Abduction / Custody Breach Risk, CVSS 9.4)
- **Target File & Lines:** [kg-pickup.service.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/kg/services/kg-pickup.service.ts#L274-L287)
- **Threat Model & Exploit Steps:**
  1. An attacker with a valid `GUARDIAN` token for Child A crafts a POST request to `/api/v1/kg/pickup/token` specifying `studentId` of Child B and `personName: "Accomplice"`.
  2. The service validated that the student existed, but failed to verify through `GuardiansPublicService` whether the authenticated guardian was actually linked to that child.
  3. The service generated a valid 6-digit gatekeeper OTP.
  4. The accomplice arrived at the school gate, presented the code, and bypassed gate validation, potentially releasing an unauthorized minor.
- **Fix Applied:**
  Injected `GuardiansPublicService` into `KgPickupService`. For any caller with role `GUARDIAN`, verified that `dto.studentId` is present in `getLinkedStudentIdsForGuardian(tenantId, principal.userId)`. If not linked, throws `ForbiddenException`. Furthermore, applied the same verification to `createAuthorizedPickup` and `updateAuthorizedPickup`, and blocked guardians from setting or modifying `isBlocked` / `blockReason` (which is restricted to staff/principal only).
- **Regression Test:** `blocks unlinked guardians from generating pickup OTP or modifying authorized list` in `kg-security.spec.ts`.

---

### Finding 2: Double Bed/Room Allocation Race Condition Under Concurrent Requests (CRITICAL)

- **Severity:** Critical (Hostel Physical Safety & State Desynchronization, CVSS 8.2)
- **Target File & Lines:** [hostel.service.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/madrasa/services/hostel.service.ts#L330-L365)
- **Threat Model & Exploit Steps:**
  1. Bed X in a madrasa hostel is vacant.
  2. Two staff members concurrently trigger `allocateBed` for Student 1 and Student 2 for Bed X within the same millisecond.
  3. Both queries execute `findUnique` simultaneously, finding no active allocation.
  4. Without pessimistic row locking, both transactions proceed to create active allocations.
- **Fix Applied:**
  Executed an explicit row update on `tx.hostelBed.update({ where: { tenantId_id: { tenantId, id: input.bedId } }, data: { updatedAt: new Date() } })` inside the transaction prior to checking active allocations. This acquires an exclusive row lock (`FOR UPDATE` semantics in PostgreSQL), serializing all concurrent allocation and transfer attempts on that bed.
- **Regression Test:** `strictly rejects allocating an already-occupied bed to another student` and `allows bed transfer to a vacant bed and records movement history` in `madrasa-security.spec.ts`.

---

### Finding 3: Outpass Creation & Confirmation Authorization Bypass / IDOR (HIGH)

- **Severity:** High (Child Safety / Unescorted Departure, CVSS 8.3)
- **Target File & Lines:** [hostel.service.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/madrasa/services/hostel.service.ts#L753-L765), [hostel.service.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/madrasa/services/hostel.service.ts#L824-L841)
- **Threat Model & Exploit Steps:**
  1. Any logged-in guardian could submit an outpass request for any student residing in the hostel.
  2. In `confirmOutpassByGuardian`, any user with any role (e.g. student or teacher) calling the endpoint could confirm the request if they knew the `outpassId`, bypassing parental approval before staff sign-off.
- **Fix Applied:**
  - In `createOutpassRequest`: Enforced guardian linkage check using `GuardiansPublicService`.
  - In `confirmOutpassByGuardian`: Enforced strict caller role check (`role === 'GUARDIAN' || role === 'SUPER_ADMIN'`) and verified that the caller is the verified guardian of the student linked to the outpass.
- **Regression Test:** `enforces guardian linkage on hostel outpass creation and blocks unauthorized roles` in `madrasa-security.spec.ts`.

---

### Finding 4: Stale Media Consent / Cross-Child Consent Revocation Leak (HIGH)

- **Severity:** High (Child Privacy & Statutory Media Consent Violation, CVSS 7.8)
- **Target File & Lines:** [kg-media.service.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/kg/services/kg-media.service.ts#L485-L505)
- **Threat Model & Exploit Steps:**
  1. A class photo depicts Student A and Student B; both guardians initially gave media consent.
  2. The photo was uploaded and tagged with both student IDs.
  3. Later, Guardian B revoked consent due to a privacy or safety dispute.
  4. The photo remained tagged in the database. When Guardian A accessed their child's media feed or streamed the file, Student B's likeness continued to be distributed.
- **Fix Applied:**
  - In `streamMediaFile`: Added a mandatory check verifying that **every** student currently tagged in the media item has active guardian consent (`hasActiveMediaConsent`). If any depicted student's consent was revoked, streaming is immediately denied with `ForbiddenException`.
  - In `recordMediaConsent`: When `consentGiven` is set to `false`, the service immediately invokes `tx.kgMediaTag.deleteMany` to automatically strip tags for that child from all past group media.
- **Regression Test:** `revoking consent for any tagged child blocks streaming of shared group media` in `kg-security.spec.ts`.

---

### Finding 5: EXIF & GPS Location Metadata Leak in WebP Image Uploads (HIGH)

- **Severity:** High (Child Physical Location Disclosure, CVSS 7.5)
- **Target File & Lines:** [kg-media-sanitizer.util.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/kg/utils/kg-media-sanitizer.util.ts#L100-L160)
- **Threat Model & Exploit Steps:**
  1. A teacher uploads a WebP photo (`image/webp`) taken directly on a modern smartphone with GPS geotagging enabled.
  2. While JPEG and PNG metadata strippers were implemented, WebP files fell through untouched.
  3. The WebP container retained `EXIF` and `XMP ` RIFF chunks with exact GPS coordinates (latitude, longitude, altitude) of the kindergarten or field trip.
- **Fix Applied:**
  Implemented `stripWebpMetadata` in [kg-media-sanitizer.util.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/kg/utils/kg-media-sanitizer.util.ts). The sanitizer parses RIFF chunks, strips `EXIF` and `XMP ` chunks, recomputes the RIFF container length, and clears the EXIF bit flag in the VP8X header.
- **Regression Test:** `strips EXIF and XMP metadata from WebP images while preserving image data` in `kg-security.spec.ts`.

---

### Finding 6: Brute-Force Pickup Fraud via Lack of Failed OTP Rate-Limiting / Lockout (HIGH)

- **Severity:** High (Gate Security Circumvention, CVSS 7.4)
- **Target File & Lines:** [kg-pickup.service.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/kg/services/kg-pickup.service.ts#L370-L391)
- **Threat Model & Exploit Steps:**
  1. A 6-digit numeric OTP has 1,000,000 possibilities.
  2. Without attempt limits on the verification endpoint, an attacker at the gate or automated scanner could submit high-frequency guesses within the 10-minute validity window.
- **Fix Applied:**
  Added a security counter querying `tx.kgPickupLog.count` for failed or blocked attempts for that student within the past 15 minutes. Upon 5 failed attempts:
  - Active OTP tokens for the student are immediately invalidated (`isUsed = true`).
  - The request is locked out with a `ForbiddenException (SECURITY LOCKOUT)`.
  - Guardian must explicitly regenerate a new code.
- **Regression Test:** `locks out pickup OTP token after 5 consecutive failed attempts` in `kg-security.spec.ts`.

---

### Finding 7: Arabic Unicode Bidi Spoofing & Zero-Width Obfuscation (MEDIUM)

- **Severity:** Medium (Name Forgery & Visual Spoofing, CVSS 5.3)
- **Target File & Lines:** [arabic-text.util.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/madrasa/utils/arabic-text.util.ts#L30-L45)
- **Threat Model & Exploit Steps:**
  1. An attacker crafts an Arabic name containing invisible zero-width spaces (`\u200B`, `\uFEFF`) or Right-to-Left Override (`\u202E`).
  2. When rendered on screen or printed on Sanad-e-Hifz certificates, the display reverses text direction or visually mimics legitimate student names while having distinct hashes/strings, facilitating identity confusion.
- **Fix Applied:**
  Updated `ArabicTextUtil.normalizePreservingDiacritics` to strip directional control characters (`[\u202A-\u202E\u2066-\u2069]`) and zero-width/invisible formatting characters (`[\u200B\uFEFF\u00AD]`), while strictly retaining legitimate Arabic Harakat (Tashkeel) diacritics (`[\u064B-\u065F\u0670]`).
- **Regression Test:** `strips bidirectional override characters and zero-width spaces from Arabic text` in `madrasa-security.spec.ts`.

---

### Finding 8: IDOR on Student Hifz Dashboard & Records by Student Role (MEDIUM)

- **Severity:** Medium (Unauthorized Student Data Access, CVSS 5.0)
- **Target File & Lines:** [madrasa-hifz.service.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/madrasa/services/madrasa-hifz.service.ts#L425-L435)
- **Threat Model & Exploit Steps:**
  1. A student logged in with role `STUDENT` could query `getStudentHifzDashboard` or `listStudentRecords` passing another student's `studentId`.
  2. The service checked guardian linkage, but lacked an identity check for callers with the `STUDENT` role.
- **Fix Applied:**
  Added check: If `principal.role === 'STUDENT'`, enforced `principal.userId === studentId` (or mapped student account). Rejects cross-student access with `ForbiddenException`.
- **Regression Test:** `blocks students from accessing Hifz progress records of other students` in `madrasa-security.spec.ts`.

---

### Finding 9: Missing Object-Level Access Check on KG Student Milestones (MEDIUM)

- **Severity:** Medium (Guardian Cross-Student Evaluation Snooping, CVSS 4.8)
- **Target File & Lines:** [kg-milestone.service.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/kg/services/kg-milestone.service.ts#L387-L400)
- **Threat Model & Exploit Steps:**
  1. A guardian could call the milestone progress report or milestone retrieval endpoint passing another student's ID.
  2. Qualitative skill assessments (e.g. speech delays, behavioral development) were returned without verifying guardian linkage.
- **Fix Applied:**
  Injected `GuardiansPublicService` into `KgMilestoneService`. Enforced guardian relationship validation on `getStudentMilestones` and `generateMilestoneProgressReportPdf`.
- **Regression Test:** `blocks unlinked guardians from viewing milestone evaluations of other students` in `kg-security.spec.ts`.

---

## Service Worker & Client-Side Media Cache Hardening

To satisfy strict child safeguarding:

1. [sw.js](file:///d:/Node%20Project/School_Management_System/frontend/public/sw.js) explicitly excludes media endpoints (`/media`, `/kg/media`, `/stream`, `/sanad`, `/photos`) from offline caching and CacheStorage.
2. Signed URLs are issued with a strict 15-minute expiration window (`exp=${epoch}&sig=${hmac}`).
3. HTTP responses for media streaming enforce `Cache-Control: private, no-store, max-age=0`.

---

## Verification Summary

| Test Suite                                                                                                                                |      Tests Run       | Tests Passed | Status |
| :---------------------------------------------------------------------------------------------------------------------------------------- | :------------------: | :----------: | :----: |
| [kg-security.spec.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/kg/tests/kg-security.spec.ts)                |          22          |      22      |  PASS  |
| [madrasa-security.spec.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/madrasa/tests/madrasa-security.spec.ts) |          16          |      16      |  PASS  |
| Frontend Test Suites (`pnpm --filter @smart-campus/frontend test`)                                                                        | 16 suites / 97 tests |      97      |  PASS  |

---

## Unverified Items & Operational Limitations

1. **Hardware Scanning Devices at School Gates:**
   Barcode/QR laser scanners and physical gate turnstiles communicate with the web client via standard keyboard emulation or serial/USB inputs. Testing was performed with mock synthetic inputs; hardware latency under extreme outdoor ambient light was not physically measured.
2. **Third-Party SMS Gateway Reliability:**
   Urgent SMS security alerts triggered on court-order blocked pickup attempts mock the notification service. Gateway delivery time in Bangladesh during network congestion cannot be simulated deterministically in local unit tests.
3. **External Mobile Camera Formats:**
   Sanitization strips EXIF/XMP from JPEG, PNG, and WebP. Specialized proprietary RAW formats (e.g. Apple ProRAW DNG or Samsung Expert RAW) are blocked by the MIME/magic-number validator; they must be converted to standard JPEG/PNG before upload.
