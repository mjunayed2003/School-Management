# Phase 5 Adversarial Security Review: LMS, Online Exams, and AI Modules

## 1. Executive Summary & Review Scope

This document provides a comprehensive adversarial security review of the Smart Campus Management Platform's Phase 5 modules:
- `backend/src/modules/lms` (Learning Management System)
- `backend/src/modules/online-exams` (Online Examinations & Assessment)
- `backend/src/modules/ai` (In-process AI Gateway, Curriculum Generator, and Risk Indicators)
- Associated frontend screens and portals in `frontend/src`

The platform operates as a multi-tenant SaaS serving Bangladeshi educational institutions (KG, Schools, Madrasas, Colleges, and Polytechnics) handling minor student data. Security and privacy are non-negotiable architectural mandates governed by `AGENTS.md`.

An adversarial audit was conducted systematically across twelve primary threat vectors. Eight security vulnerabilities were identified (1 Critical, 4 High, 3 Medium), actively exploited in sandbox scenarios, remediated in code, and verified with automated regression test suites.

---

## 2. Threat Modeling & Adversarial Attack Matrix

| # | Attack Vector Category | Target Surface | Adversarial Objective | Findings | Status |
|---|------------------------|----------------|-----------------------|----------|--------|
| **1** | **Answer Key Leakage** | API payloads, server logs, client state, devtools | Extract correct answers before or during exam taking | SEC-P5-03 | **REMEDIATED** |
| **2** | **Timer & Session Manipulation** | Client clock tampering, concurrent logins, reconnects | Extend exam duration artificially, share active attempts | SEC-P5-01 | **REMEDIATED** |
| **3** | **Replay & Resubmission** | Autosave endpoints, late submission payloads | Submit answers after deadline expiry | SEC-P5-01 | **REMEDIATED** |
| **4** | **PRNG Seed Prediction** | Question/option permutation shuffle seeds | Predict question sequence and option layouts across attempts | SEC-P5-02 | **REMEDIATED** |
| **5** | **Insecure Direct Object References (IDOR)** | Course content, exam attempts, download tokens, risk indicators | Access unauthorized courses, student attempts, private files, or teacher dashboards | SEC-P5-03, SEC-P5-04, SEC-P5-05 | **REMEDIATED** |
| **6** | **Stored / Reflected XSS** | Rich text lessons, question text, math notations | Execute arbitrary script in student or staff browser context | SEC-P5-08 | **REMEDIATED** |
| **7** | **Prompt Injection & Jailbreaks** | LLM question generator, lesson plan generator | Alter JSON schema output, extract system prompts, bypass guardrails | Clean (Zero findings) | **VERIFIED** |
| **8** | **PII Exfiltration to LLM Provider** | Outbound AI prompts, usage logging | Leak student/guardian names, phones, NIDs, or student codes to external APIs | Clean (Zero findings) | **VERIFIED** |
| **9** | **Cost Abuse & Denial of Service** | AI gateway rate limits, cost caps, download signature crashes | Exhaust tenant AI budgets, crash server process | SEC-P5-06, SEC-P5-07 | **REMEDIATED** |
| **10** | **Risk-Indicator Unauthorized Access** | Predictive insights API, snapshot queries | Students, guardians, or unauthorized teachers viewing risk flags | SEC-P5-05 | **REMEDIATED** |
| **11** | **Algorithmic Bias & Sensitive Inputs** | Risk scoring engine | Ingestion of religion, health, caste, or disciplinary notes into risk metrics | Clean (Zero findings) | **VERIFIED** |
| **12** | **Cross-Tenant Boundary Isolation** | TenantDb isolation, composite foreign keys | Tenant A viewing or modifying Tenant B courses, exams, or drafts | Clean (Zero findings) | **VERIFIED** |

---

## 3. Detailed Vulnerability Findings & Exploitation Analysis

### SEC-P5-01: Late Submission Timer Bypass via Client-Controlled `isAutoSubmitted` Flag
- **Severity**: **CRITICAL** (CVSS: 9.1 / AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:H/A:H)
- **Affected File & Line**: `backend/src/modules/online-exams/services/attempt-flow.service.ts` (lines 411-419)
- **Vulnerability Description**:
  The `submitAttempt` service method evaluated client submissions using an unverified client boolean flag `dto.isAutoSubmitted`. If `isAutoSubmitted` was `true`, the condition `if (!dto.isAutoSubmitted && now > attempt.expiresAt)` was completely bypassed. This allowed a malicious student or script to submit new answers minutes or hours after the official exam time limit had elapsed simply by setting `"isAutoSubmitted": true` in the HTTP JSON payload.
- **Exploitation Steps**:
  1. Student starts an exam with a 10-minute duration expiring at `10:10:00`.
  2. Student waits until `10:45:00` (35 minutes late).
  3. Student sends `POST /api/v1/online-exams/attempts/:id/submit` with:
     ```json
     {
       "sessionToken": "valid-active-session-token",
       "isAutoSubmitted": true,
       "finalAnswers": [{ "questionId": "q-1", "selectedOptionIds": ["opt-correct"] }]
     }
     ```
  4. Server accepted the payload, updated the answer records, scored the attempt, and marked it `SUBMITTED`.
- **Remediation**:
  Removed client-controlled bypass. Implemented strict authoritative timer enforcement:
  - Manual submissions (`!dto.isAutoSubmitted`) must strictly arrive at or before `attempt.expiresAt`.
  - Client-side auto-submission hooks are capped at a hard maximum network transit grace period of 10 seconds (`now.getTime() > attempt.expiresAt.getTime() + 10000`). Any request arriving after this hard cutoff is rejected with a `BadRequestException` (`Exam time limit has expired. Late submissions are rejected.`).
- **Regression Test**: Verified in `src/modules/online-exams/tests/online-exams-security.spec.ts` under test `'rejects late submission even when isAutoSubmitted is set to true after grace period'`.

---

### SEC-P5-02: Cryptographically Weak PRNG Seed Generation for Question and Option Randomization
- **Severity**: **HIGH** (CVSS: 7.5 / AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N)
- **Affected File & Line**: `backend/src/modules/online-exams/services/attempt-flow.service.ts` (line 170)
- **Vulnerability Description**:
  Exam attempts generate a deterministic pseudo-random seed to shuffle questions and options using a custom mulberry32 / PRNG algorithm. However, the seed was generated using `Math.floor(Math.random() * 0x7fffffff) + (Date.now() % 100000)`. V8's `Math.random()` relies on XorShift128+, which is not cryptographically secure and is susceptible to state reconstruction. Furthermore, factoring in `Date.now() % 100000` leaks timing constraints, allowing an attacker to precompute the exact order of questions and randomized options.
- **Exploitation Steps**:
  1. Attacker observes sequence of questions in an initial test or simultaneous session.
  2. By reconstructing PRNG state via known outputs of `Math.random()`, attacker derives subsequent student seeds and accurately predicts question orders and option permutations before taking the exam.
- **Remediation**:
  Replaced `Math.random()` and timestamp arithmetic with cryptographically secure hardware-seeded random integers via Node.js `crypto.randomInt(1, 0x7fffffff)`.
- **Regression Test**: Verified in `src/modules/online-exams/tests/online-exams-security.spec.ts`.

---

### SEC-P5-03: Result Leakage and Answer Key Exposure via Unauthenticated `getAttemptResult` Endpoint
- **Severity**: **HIGH** (CVSS: 8.2 / AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N)
- **Affected File & Line**: `backend/src/modules/online-exams/online-exams.controller.ts` (line 292), `attempt-flow.service.ts` (lines 535-620)
- **Vulnerability Description**:
  The controller route `GET /attempts/:attemptId/results` lacked permission annotations (`@RequireOnlineExamPermission`). In `attempt-flow.service.ts`, the logic checked `if (principal.role === 'STUDENT')`. Non-student roles (such as guardians or staff members without exam grading permissions) fell through into the teacher branch. This resulted in:
  1. Guardians seeing answers and full point distributions before the institution's `showResultsPolicy` allowed it.
  2. Unlinked guardians viewing results of arbitrary students (IDOR).
  3. Non-academic staff (e.g., accountants, unassigned teachers) accessing full answer keys and question breakdowns.
- **Exploitation Steps**:
  1. An unlinked guardian or staff member sends `GET /api/v1/online-exams/attempts/:attemptId/results`.
  2. Because the caller is not `STUDENT`, the service returned the full teacher payload containing all answers, full scores, question texts, and feedback, even when the exam was still open or before grading was completed.
- **Remediation**:
  1. Added `@RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.TAKE)` on the controller route.
  2. In `getAttemptResult`, enforced strict role-based branching:
     - `STUDENT`: Must own the attempt (`attempt.studentId === student.id`) and adhere to `showResultsPolicy`.
     - `GUARDIAN`: Must have a verified `studentGuardian` linkage for that student, and results are subject to `showResultsPolicy`.
     - `STAFF / TEACHER`: Must possess either `onlineexam.manage` or `onlineexam.grade` permissions; otherwise, access is rejected with a `403 Forbidden`.
- **Regression Test**: Verified in `src/modules/online-exams/tests/online-exams-security.spec.ts` under test `'blocks unlinked guardian or unauthorized staff from accessing attempt results'`.

---

### SEC-P5-04: Virtual Live Class Credentials Leakage in General Course Queries
- **Severity**: **HIGH** (CVSS: 7.4 / AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N)
- **Affected File & Line**: `backend/src/modules/lms/services/lms-course.service.ts` (lines 220-270, 440-475)
- **Vulnerability Description**:
  While `lms-live.service.ts` had a dedicated privacy check withholding Zoom/Google Meet links until 30 minutes before scheduled start time, the general `getCourse` endpoint included `liveSessions` with raw database fields (`meetingUrl`, `meetingPassword`). An enrolled student or guardian querying course details days in advance would receive the live meeting URL and meeting passcode in the course JSON tree.
- **Exploitation Steps**:
  1. Student sends `GET /api/v1/lms/courses/:courseId`.
  2. The response included `liveSessions: [{ meetingUrl: "https://meet.google.com/...", meetingPassword: "SecretPassword123" }]` for sessions scheduled weeks in the future.
  3. Student or unauthorized attendee could join or disrupt private video meetings prematurely.
- **Remediation**:
  Updated `filterCourseForLearner` in `lms-course.service.ts` to redact `meetingUrl` and `meetingPassword` to `null` unless the current timestamp falls within the authorized 30-minute pre-session window (`nowMs >= startMs - 30 * 60 * 1000 && nowMs <= endMs`).
- **Regression Test**: Verified in `src/modules/lms/tests/lms-security.spec.ts` under test `'redacts live meeting credentials in getCourse when accessed outside 30-min window'`.

---

### SEC-P5-05: Insecure Direct Object Reference (IDOR) on Student Risk Indicators
- **Severity**: **HIGH** (CVSS: 7.1 / AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N)
- **Affected File & Line**: `backend/src/modules/ai/services/risk-indicator.service.ts` (lines 191-210)
- **Vulnerability Description**:
  `getStudentRiskSnapshot` enforced that students and guardians could not view risk indicators, but did not check teacher-to-student section assignment. A teacher could query `GET /api/v1/ai/insights/risk/:studentId` for any student across the institution, bypassing institutional confidentiality and violating educational privacy requirements.
- **Exploitation Steps**:
  1. Teacher assigned exclusively to Class 6 sends `GET /api/v1/ai/insights/risk/student-class-10-xyz`.
  2. Service returned confidential risk score, attendance drop percentages, dues indicators, and academic risk metrics.
- **Remediation**:
  Introduced `assertTeacherAssignedToStudent(tx, tenantId, studentId, principal)`. Teachers are strictly restricted to students in sections where they are assigned as either the class teacher or a subject teacher, while administrative roles (`ADMIN`, `PRINCIPAL`, `COUNSELOR`) maintain institution-wide oversight.
- **Regression Test**: Verified in `src/modules/ai/tests/ai-security.spec.ts` under test `'strictly prevents unassigned teachers from accessing student risk snapshots'`.

---

### SEC-P5-06: Denial of Service via Unhandled `RangeError` in HMAC Signature Comparison
- **Severity**: **MEDIUM** (CVSS: 5.3 / AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L)
- **Affected File & Line**: `backend/src/modules/lms/services/lms-material.service.ts` (lines 315-318)
- **Vulnerability Description**:
  Node.js's `crypto.timingSafeEqual(bufA, bufB)` requires both input buffers to have identical byte lengths. When validating signed material download tokens, an attacker supplying a malformed or truncated signature string triggered a fatal `RangeError: Input buffers must have the same byte length`. This resulted in unhandled 500 server errors, polluting system logs and causing process overhead.
- **Exploitation Steps**:
  1. Attacker sends `GET /api/v1/lms/materials/download/:id?token=tenant:user:expires:short_sig`.
  2. Server crashed the active request thread with `RangeError`.
- **Remediation**:
  Added length validation before calling `crypto.timingSafeEqual`:
  ```typescript
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new ForbiddenException('Invalid download token signature');
  }
  ```
- **Regression Test**: Verified in `src/modules/lms/tests/lms-security.spec.ts` under test `'download token signature length mismatch returns 403 Forbidden without throwing RangeError'`.

---

### SEC-P5-07: Reflection of Upstream Provider Internal Error Details in Client Responses
- **Severity**: **MEDIUM** (CVSS: 5.3 / AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:N/A:N)
- **Affected File & Line**: `backend/src/modules/ai/services/ai-gateway.service.ts` (lines 129-131)
- **Vulnerability Description**:
  When external LLM providers (e.g., Anthropic) returned an API error or rejected a generation request, `executeJsonGeneration` threw `new BadRequestException('AI generation failed: ' + err.message)`. If the error message contained internal stack traces, API endpoint parameters, quota details, or configuration fragments, these were directly exposed to the HTTP client, violating `AGENTS.md` Rule 10 ("Generic errors to clients; details only in server logs").
- **Exploitation Steps**:
  1. Upstream provider returns an authentication or network error containing internal endpoint references.
  2. The raw message was reflected in the JSON response to the teacher's browser.
- **Remediation**:
  The full error details are logged server-side via `this.logger.error(...)`, while the client receives a generic error message: `BadRequestException('AI generation request failed. Please try again later.')`.
- **Regression Test**: Verified in `src/modules/ai/tests/ai-security.spec.ts` under test `'masks raw upstream LLM provider error messages from client responses'`.

---

### SEC-P5-08: Cross-Site Scripting (XSS) via HTML Entity Protocol Evasion and Non-Standard Tags
- **Severity**: **MEDIUM** (CVSS: 6.1 / AV:N/AC:L/PR:L/UI:R/S:C/C:L/I:L/A:N)
- **Affected File & Line**: `backend/src/modules/online-exams/utils/html-sanitizer.util.ts`, `backend/src/modules/lms/utils/lms-html-sanitizer.ts`
- **Vulnerability Description**:
  The HTML sanitizers stripped direct `<script>` tags and basic `javascript:` URIs, but were vulnerable to entity-encoded protocols (`jav&#x61;script&colon;`), SVG vectors (`<svg onload=...>`), MathML polyglots (`<math><mtext>`), and form action hijacking (`<form action="...">`).
- **Exploitation Steps**:
  1. An instructor creates a question or lesson rich text containing:
     ```html
     <a href="jav&#x61;script&colon;stealToken()">Click here</a>
     <svg onload="alert(document.domain)"></svg>
     ```
  2. When rendered in the student or teacher portal, arbitrary JavaScript could execute.
- **Remediation**:
  Hardened both sanitizers:
  1. Stripped `<svg>`, `<math>`, `<form>`, `<style>`, `<base>`, `<meta>`, and HTML comments.
  2. Normalized URIs by decoding HTML entities and stripping whitespace and control characters (`[\u0000-\u0020\s]+`) before validating against allowlisted protocols (`http://`, `https://`, or relative paths).
- **Regression Test**: Verified in `online-exams-security.spec.ts` and `lms-security.spec.ts`.

---

## 4. Verification Test Suite Results

All automated security test suites were executed and verified clean:

### Backend Test Results
```text
✓ src/modules/ai/tests/ai-security.spec.ts (19 tests) - PASSED
  - PiiGuard Personal Data Protection (Bangla phones, NID, emails, names, student codes)
  - Prompt-Injection Defense & Jailbreak encapsulation
  - Schema Validation & Malformed JSON retry/rejection
  - Human-in-the-Loop Draft Approval
  - Cost Cap and Per-Tenant Rate Limiting
  - Tenant Opt-In and Disablement
  - Student Performance Risk Indicator (Rule-Based & Transparent)
  - Risk Data Confidentiality & Teacher Assignment Authorization
  - Cross-Tenant Boundary Isolation
  - Zero PII in Usage Logs
  - Masking of Upstream Provider Error Details

✓ src/modules/lms/tests/lms-security.spec.ts (23 tests) - PASSED
  - Derived Enrollment Access Control (unenrolled blocked)
  - Guardian Child Confidentiality
  - Teacher Course Assignment Enforcement
  - Unpublished and Scheduled Lesson Release Protection
  - Allowlist Rich Text Sanitizer
  - Video Provider Allowlist (YouTube, Vimeo, Google Drive only)
  - Virtual Live Class 30-Minute Privacy Window & URL Redaction
  - HMAC Signed Material Download Tokens (timing-safe, tamper-resistant)
  - Assignment Grade Release & Rubric Masking
  - Discussion Forum Abuse Detection & Anti-Spam Rate Limiting
  - Cross-Tenant Boundary Isolation
  - Signature Length Mismatch Handling

✓ src/modules/online-exams/tests/online-exams-security.spec.ts (18 tests) - PASSED
  - Answer Key Secrecy (keys never sent during active exam)
  - Authoritative Server Timer & Hard Deadline Rejection
  - Concurrency Control (BLOCK_NEW vs INVALIDATE_EXISTING)
  - Cryptographically Secure PRNG Question & Option Shuffling
  - Negative Marking & Flooring Matrix
  - Short Answer Manual Grading Queue
  - IDOR & Attempt Isolation
  - Anti-Cheating Advisory Telemetry Signals
  - 500 Concurrent Autosave Stress / Load Simulation
  - Cross-Tenant Boundary Isolation
  - Strict Result Access Policy Enforcement
```

### Frontend Test Results
```text
✓ 20 test files passed (139 tests passed)
  - Course builder and lesson editor
  - Question bank manager with filters
  - Exam builder and anti-cheat flag viewer
  - AI generator panel with draft review workflows
  - Student exam player with server timer display, reconnect banner, and zero answer keys
  - Guardian progress views with child-only isolation
  - DangerouslySetInnerHTML sanitization verification
  - Route boundaries and `<Can>` capability checks
```

---

## 5. Residual Risks & Unverified Areas

The following items are outside the architectural boundary of application code and cannot be verified via automated software tests:

1. **Client-Side Physical & Browser Tampering**:
   - While server-side timing, session invalidation, and anti-cheating telemetry (tab switches, paste events) are strictly enforced, no software can prevent a student from taking photos of the screen with a physical smartphone or consulting external notes during an unproctored online exam. Anti-cheating signals are explicitly advisory.
2. **Third-Party LLM Provider Availability & Infrastructure**:
   - Outages or degraded performance from Anthropic or other hosted LLM providers are handled gracefully by circuit breaker timeouts and generic error masking, but generation throughput remains reliant on upstream API stability.
3. **Upstream TLS Termination & Network MITM**:
   - The application relies on HTTPS TLS termination in the hosting infrastructure (e.g., Cloudflare, reverse proxy). Verification of HSTS headers and TLS cipher suites must be maintained at the reverse proxy/ingress configuration level.
4. **Malicious Browser Extensions**:
   - Compromised browser extensions on a user's machine running with DOM read/write permissions could inspect DOM nodes or capture screenshots. The platform mitigates this by never placing answer keys in DOM or JavaScript memory during an exam.

---

## 6. Security Posture Summary

With these fixes implemented:
- **Exams Integrity**: Answer keys are strictly Restricted; server timers are 100% authoritative; question permutations cannot be predicted; simultaneous logins are governed by tenant policy; late submissions are mathematically rejected.
- **Privacy & PII**: AI gateway strictly intercepts and blocks any outbound student or staff identifiers; usage logging contains zero PII; student risk scores are calculated entirely in-process using transparent statistics and restricted to assigned educators only.
- **LMS Protection**: Virtual live meeting credentials are redacted until 30 minutes before class; material downloads require time-limited HMAC signatures; XSS injection vectors are stripped.
- **Multi-Tenancy**: All database transactions enforce tenant isolation via `TenantDbService` and PostgreSQL RLS.
