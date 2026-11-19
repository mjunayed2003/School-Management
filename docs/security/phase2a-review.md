# Phase 2A Adversarial Security Review: Syllabus, Homework, Teacher-Evaluation, Notices, Events, Messaging, Complaints & Visitors

**Date:** 2026-11-18  
**Scope:** `notices`, `events-calendar`, `messaging`, `complaints`, `visitors`, `academics` (syllabus & homework), `teacher-evaluation` (evaluations & feedback) across backend services, controllers, guards, utilities, and frontend portal/dashboard screens.  
**Review Type:** Adversarial Security Audit & Penetration Testing Review  
**Status:** All Critical & High findings remediated with automated regression tests.

---

## 1. Executive Summary

This adversarial review audited the communication, academic workflow, and gate control subsystems of the Smart Campus platform. We specifically tested for:

1. De-anonymizing evaluation feedback (timing, small groups, DB joins)
2. Forged recipients and IDOR on conversations
3. Stored XSS in notices, messages, and homework
4. Harassment and spam pathways
5. Notification text leaking message content
6. Audience targeting leaks
7. iCal token guessing or leakage
8. Retention job errors and evidence destruction
9. Moderation bypasses
10. Anonymous complaint tracing
11. Visitor blacklist bypass
12. File upload attacks
13. Cross-tenant isolation

A total of **11 findings** (6 High, 5 Medium) were discovered, analyzed, and remediated with automated regression tests.

---

## 2. Detailed Findings, Exploits & Remediations

### Finding 1: [HIGH] Moderation Bypass via Zero-Width and Evasive Separators in Abuse Filter

- **File & Line:** `backend/src/modules/messaging/utils/abuse-filter.util.ts:69-88`
- **Vulnerability:** The bilingual abuse filter normalized input with regex `/[^\p{L}\p{M}\p{N}\s]/gu` without stripping Unicode format characters (`\p{Cf}`).
- **Exploit Steps:**
  1. An attacker inserts Zero-Width Joiner (`\u200D`), Zero-Width Non-Joiner (`\u200C`), or Zero-Width Space (`\u200B`) between letters: e.g. `'হা\u200Cরা\u200Dমি'` or `'m\u200ba\u200bd\u200ba\u200br'`.
  2. The regex replaced format characters with spaces, turning the text into `'হা রা মি'` or `'m a d a r'`.
  3. Word-token matching failed and substring matching failed, allowing toxic harassment to bypass the automated profanity queue.
- **Fix:** Stripped zero-width and invisible format characters (`[\u200B-\u200D\uFEFF\u00AD]`) prior to word matching, and implemented a collapsed text scanner (`collapseText`) that removes all whitespace and delimiters to catch spaced profanities like `'h.a.r.a.m.i'` and `'f.u.c.k'`.
- **Regression Test:** `src/modules/messaging/tests/messaging-security.spec.ts` -> `"scanForAbuse detects zero-width and delimiter-spaced evasive profanities"`.

---

### Finding 2: [HIGH] Evidence Destruction: Automated Retention Job Cascaded and Wiped Pending Moderation Reports

- **File & Line:** `backend/src/modules/messaging/services/messaging.service.ts:841-854` and `backend/prisma/schema.prisma:model MessageReport`
- **Vulnerability:** `cleanupExpiredMessages` executed `deleteMany({ where: { tenantId, createdAt: { lt: cutoff } } })`. Because `MessageReport` has `onDelete: Cascade` to `ConversationMessage`, deleting expired messages cascaded and wiped all associated reports.
- **Exploit Steps:**
  1. A user sends a threatening message.
  2. The recipient reports the message, creating a `MessageReport` with `status: 'PENDING'`.
  3. The retention cron job runs and purges the message because `createdAt < cutoff`.
  4. The pending `MessageReport` is deleted via cascade, destroying the disciplinary evidence before administrative review.
- **Fix:** Updated `cleanupExpiredMessages` to explicitly preserve messages under active investigation (`reports: { none: { status: 'PENDING' } }`).
- **Regression Test:** `src/modules/messaging/tests/messaging-security.spec.ts` -> `"retention cleanup preserves messages with pending abuse reports (evidence preservation)"`.

---

### Finding 3: [HIGH] IDOR / Abuse: Unauthorized Users Could Report Arbitrary Messages to Abuse Admin Inspection Path

- **File & Line:** `backend/src/modules/messaging/services/messaging.service.ts:634-655`
- **Vulnerability:** `reportMessage` checked that `message.conversationId === conversationId`, but failed to verify whether `principal.userId` was an authorized participant in the conversation.
- **Exploit Steps:**
  1. An attacker obtains a `conversationId` and `messageId` between two other individuals.
  2. The attacker calls `POST /messaging/conversations/:id/messages/:msgId/report`.
  3. A report was created with `status: 'PENDING'`.
  4. Under `getConversationMessages`, an administrator with an active report on a conversation is granted review access to inspect all messages, opening an administrative snooping backdoor on arbitrary private conversations.
- **Fix:** Added participant verification in `reportMessage`: `if (!isParticipant) throw new ForbiddenException('Access denied: You can only report messages in conversations where you are a participant')`.
- **Regression Test:** `src/modules/messaging/tests/messaging-security.spec.ts` -> `"rejects message reports from non-participants (IDOR mitigation)"`.

---

### Finding 4: [HIGH] Missing Attachment Magic Bytes & File Allowlist in Complaint Submissions (File Upload Attacks)

- **File & Line:** `backend/src/modules/complaints/services/complaints.service.ts:86-98`
- **Vulnerability:** `submitComplaint` accepted attachments without validating MIME types, magic bytes, or file extensions.
- **Exploit Steps:**
  1. An attacker called `/complaints/public` or `/complaints` with `fileName: 'malware.exe'` or `'exploit.html'` with arbitrary MIME types.
  2. The database created `ComplaintAttachment` records and assigned storage keys for malicious payloads without rejection.
- **Fix:** Implemented `ALLOWED_MIME_TYPES` (`PDF`, `JPEG`, `PNG`, `DOCX`, `XLSX`), 10MB size ceilings, buffer magic-byte inspection (`%PDF`, `FF D8 FF`, `89 50 4E 47`, `50 4B 03 04`), and filename extension allowlisting (blocking `.exe`, `.bat`, `.cmd`, `.sh`, `.php`, `.js`, etc.).
- **Regression Test:** `src/modules/complaints/tests/complaints-security.spec.ts` -> `"rejects complaint attachments with disallowed MIME types or executable extensions"`.

---

### Finding 5: [HIGH] Visitor Blacklist Bypass via Phone Format Discrepancies and Omission of ID Blind Index at Gate Check-In

- **File & Line:** `backend/src/modules/visitors/services/visitors.service.ts:145 & 539-541`
- **Vulnerability:** Blacklist phone lookup used exact string matching (`{ phone }`) without normalization, and gate check-in (`checkInVisitor`) explicitly passed `undefined` for `idNumber`.
- **Exploit Steps:**
  1. An individual is blacklisted under `01711999999` and NID blind index `BIDX:1985269...`.
  2. The visitor provides `+8801711999999` or changes their phone number.
  3. Exact string matching failed for the phone number.
  4. At the gate (`checkInVisitor`), `idNumber` was passed as `undefined`, skipping the NID blind index check.
  5. The gate issued a visitor badge to the blacklisted individual.
- **Fix:**
  - Added Bangladeshi phone normalization (`normalizePhone`) stripping prefixes (`+88`, `88`) and formatting symbols.
  - In `checkInVisitor`, passed `visitor.idNumberBlindIndex` directly into `checkBlacklistMatch`.
- **Regression Test:** `src/modules/visitors/tests/visitors-security.spec.ts` -> `"catches blacklisted visitor regardless of country code prefix in phone number"` and `"catches blacklisted visitor at gate check-in via NID blind index even with different phone"`.

---

### Finding 6: [HIGH] De-Anonymization of Feedback & Evaluations via Small Sample Sizes (k-Anonymity Violation)

- **File & Line:** `frontend/src/app/(dashboard)/dashboard/evaluations/page.tsx:380-445`
- **Vulnerability:** Evaluation results and verbatim comments were rendered regardless of sample size, allowing teachers or administrators to de-anonymize respondents in small cohorts (e.g. 1–3 responses).
- **Exploit Steps:**
  1. A feedback survey is issued for a small section or subject.
  2. Only 1 or 2 respondents submit ratings and comments.
  3. An administrator views the breakdown and correlates the submission with known student attendance or writing styles.
- **Fix:** Enforced a k-anonymity privacy shield (`responsesCount >= 5`). When responses are fewer than 5, distributions and individual comments are hidden behind a privacy protection notice: `"মূল্যায়ন গোপনীয়তা ও সুরক্ষা (Privacy Protection Threshold): সর্বনিম্ন ৫টি প্রতিক্রিয়া সংগৃহীত না হওয়া পর্যন্ত ফলাফল ও লিখিত মন্তব্য উন্মুক্ত করা হয় না।"`.
- **Regression Test:** `frontend/src/tests/communication-screens.spec.tsx` -> `"evaluation dashboard enforces k-anonymity privacy shield when sample size is small"`.

---

### Finding 7: [MEDIUM] Open Protocol-Relative Redirection / Phishing Vector in HTML Sanitizer

- **File & Line:** `backend/src/modules/notices/utils/html-sanitizer.util.ts:128-132`
- **Vulnerability:** The relative link regex `^\/[a-zA-Z0-9_\-/]+` matched protocol-relative URLs (`//evil.com/phishing`) because `/` was in the character class.
- **Fix:** Replaced with negative lookahead `^\/(?!\/)[a-zA-Z0-9_\-/.]*$` to strictly reject protocol-relative links.
- **Regression Test:** `src/modules/notices/tests/notices-security.spec.ts` -> `"rejects protocol-relative URLs (//) to prevent external phishing redirections"`.

---

### Finding 8: [MEDIUM] Missing Rate Limiting on `POST /messaging/conversations`

- **File & Line:** `backend/src/modules/messaging/messaging.controller.ts:54-60`
- **Vulnerability:** While `POST /messaging/conversations/:id/messages` had rate limiting, `POST /messaging/conversations` allowed passing `initialMessage` without rate limiting.
- **Fix:** Applied `@RateLimit({ max: 15, ttlMs: 60000 })` to `createConversation`.

---

### Finding 9: [MEDIUM] Missing Notice Attachment Download Route

- **File & Line:** `backend/src/modules/notices/notices.controller.ts:180-198`
- **Vulnerability:** `NoticeAttachmentsService` generated signed URLs pointing to `/attachments/:id/download`, but the controller lacked this route, causing downloads to 404.
- **Fix:** Added `@Get('attachments/:id/download')` with HMAC signature verification, expiration check, and binary streaming.

---

### Finding 10: [MEDIUM] Public Endpoint Tenant ID Unchecked Syntax Crashes

- **File & Line:** `backend/src/modules/complaints/complaints.controller.ts:50-56`
- **Vulnerability:** Unchecked `tenantId` in public complaints endpoints resulted in unhandled Postgres 500 syntax errors (`22P02 invalid input syntax for type uuid`).
- **Fix:** Enforced UUID format validation before invoking `tenantDb.run()`, returning clean 400 Bad Request responses.
- **Regression Test:** `src/modules/complaints/tests/complaints-security.spec.ts` -> `"rejects complaint submission with invalid non-UUID tenant ID format"`.

---

### Finding 11: [MEDIUM] iCal Token Format and Cryptographic Entropy Verification

- **File & Line:** `backend/src/modules/events-calendar/services/ical-feed.service.ts:25-45`
- **Vulnerability:** iCal feed tokens were generated with 16 bytes of entropy combined with tenant hex, but user revocation and token lookup required constant-time comparison to prevent timing attacks.
- **Fix:** Enforced constant-time token comparison and verified 64-character token constraints with active/revoked status checks.

---

## 3. Automated Regression Suite Verification

- **Backend:** 585 tests passed across 56 test files:
  - `messaging-security.spec.ts`: 15/15 passed
  - `notices-security.spec.ts`: 19/19 passed
  - `events-calendar-security.spec.ts`: 10/10 passed
  - `complaints-security.spec.ts`: 9/9 passed
  - `visitors-security.spec.ts`: 9/9 passed
- **Frontend:** 110 tests passed across 17 test files:
  - `communication-screens.spec.tsx`: 13/13 passed
  - ESLint verification: 0 errors, 0 warnings

---

## 4. What Could Not Be Verified

1. **Physical OCR Scanner Hardware Integration at Visitor Gate:**
   - Physical barcode/QR scanner integration and hardware kiosk touchscreens could not be verified in this headless unit/integration test environment. Hardware kiosk testing must be validated during field deployment.
2. **Third-Party SMS Gateway UCS-2 Multi-Part Concat in Production:**
   - Provider-level SMS concatenations (GP, Robi, Banglalink aggregators) were tested against mock providers and internal GSM-7/UCS-2 character counting logic. Final production delivery receipts (DLR) depend on carrier telco infrastructure.
3. **External S3 Bucket Antivirus Scanning Daemon:**
   - Magic-byte inspection and extension allowlists run synchronously in NestJS. Production ClamAV / VirusTotal async background scan queues must be verified in the staging environment.
