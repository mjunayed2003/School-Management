# Online Examination System Architecture

## 1. Overview

The Online Exams module (`backend/src/modules/online-exams`) provides secure, resilient, high-concurrency online examination capabilities for Bangladeshi schools, colleges, madrasas, and polytechnics.

In accordance with `AGENTS.md`:

- **Tenant Isolation & Forced RLS**: All 9 database tables feature `tenant_id NOT NULL`, composite foreign keys `[tenant_id, ..._id]`, and `ENABLE & FORCE ROW LEVEL SECURITY` with `app_runtime` database role grants.
- **Feature Flag Protection**: Guarded at the controller level with `@RequiresFeature(APP_FEATURES.ONLINE_EXAMS)`.
- **Restricted Answer Keys**: Answer keys are stored in a dedicated, decoupled table (`question_answer_keys`). Student-facing endpoints never join or expose answer keys during an exam, and answer keys are never delivered to the client for auto-graded items.
- **Deterministic Seeded Randomization**: Question and option orders are shuffled deterministically per student attempt using a stored 64-bit random seed and a Mulberry32 PRNG with the Fisher-Yates algorithm. When a student reconnects or refreshes, the exact same shuffled ordering is regenerated, while different students receive distinct permutations.
- **Authoritative Server-Side Timer**: The client countdown timer is purely cosmetic. The server calculates and enforces `expiresAt = min(startedAt + durationMinutes, exam.endTime)`. All autosave batches and manual submissions submitted after `expiresAt` are rejected with HTTP 400.
- **Active Session Concurrency Control**: Configurable per exam:
  - `BLOCK_NEW`: Blocks concurrent logins or attempts if an active in-progress attempt exists (HTTP 409 Conflict).
  - `INVALIDATE_EXISTING`: Issues a new active session token, immediately invalidating and blocking subsequent requests from earlier sessions/devices (HTTP 403 Forbidden).
- **Server-Side Scoring & Negative Marking**: Scoring is computed entirely on the server. Deducts `points * negativeMarkingRate` for incorrect objective answers (MCQ, True/False, Multi-select). Unanswered questions yield 0 points with no deduction. Total scores are floored at 0. Short answers are routed to a teacher manual grading queue.
- **Exam & Grading Module Decoupling**: Online exam results bridge to formal exam results and report cards strictly through `ExamsPublicApi` and `GradingPublicApi` upon teacher confirmation.
- **Anti-Cheating Advisory Telemetry**: Collects non-punitive proctoring signals (tab switch counts, copy/paste events, device/IP changes, abnormal response speed) presented to teachers with context. Signals never auto-punish or disqualify students.
- **Post-Exam Question Analytics**: Automatically computes the item difficulty index ($p = \text{correct} / \text{total}$) and discrimination index after an exam is closed.
- **High Concurrency Architecture**: Designed for concurrent test-takers with batched autosaving, indexed queries, and verified under a 500-student concurrent load test.

---

## 2. Permission Matrix

| Permission          | Roles                                    | Operational Capabilities                                                                                                  |
| ------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `question.manage`   | `PRINCIPAL`, `HEADMASTER`, `TEACHER`     | Create, update, list, and soft-delete question bank items, options, and restricted answer keys.                          |
| `onlineexam.manage` | `PRINCIPAL`, `HEADMASTER`                | Create, configure, add questions/rules, publish, close online exams, review anti-cheating signals, and compute statistics. |
| `onlineexam.take`   | `STUDENT`                                | List available exams, start attempts, resume sessions, batch autosave answers, submit attempts, and record telemetry.    |
| `onlineexam.grade`  | `PRINCIPAL`, `HEADMASTER`, `TEACHER`     | Access pending manual grading queue, grade short answer submissions with points and feedback.                            |

---

## 3. Data Model Architecture

The module introduces 9 tenant-owned tables in PostgreSQL (`schema.prisma` models 278-286) with hand-reviewed RLS policies:

### 3.1 Question Bank & Restricted Keys

- **`question_bank_items`**: Subject- and level-scoped repository of questions.
  - Question types: `MCQ`, `MULTI_SELECT`, `TRUE_FALSE`, `SHORT_ANSWER`.
  - Rich text sanitized via allowlist HTML sanitizer (stripping all scripts, onerror handlers, and iframes).
  - Images stored via tenant-scoped private keys following file security rules.
  - Multi-language support (`BANGLA`, `ENGLISH`, `ARABIC`).
  - Tags and difficulty tiers (`EASY`, `MEDIUM`, `HARD`).
  - Schema versioning and soft-deletion tracking.
- **`question_answer_keys`**: Restricted storage for correct options, rubrics, sample answers, and explanations. Kept completely separate from `question_bank_items` to prevent accidental inclusion in client DTO projections.

### 3.2 Exam Definition & Question Rules

- **`online_exams`**: Exam definition including schedule window (`startTime`, `endTime`), `durationMinutes`, `totalMarks`, `passMarks`, `negativeMarkingRate`, `attemptsAllowed`, `showResultsPolicy`, `concurrencySetting`, and `status` (`DRAFT`, `PUBLISHED`, `CLOSED`, `ARCHIVED`).
- **`online_exam_questions`**: Explicitly selected questions with individual point overrides and presentation ordering.
- **`online_exam_question_rules`**: Dynamic rule-based question picking (e.g., pick 10 `MEDIUM` questions tagged `geometry` at 2.0 points each).

### 3.3 Attempt Flow, Answers & Proctoring Telemetry

- **`online_exam_attempts`**: Tracks a student's attempt lifecycle (`IN_PROGRESS`, `SUBMITTED`, `GRADED`, `EXPIRED`, `CANCELLED`).
  - Stores `randomSeed` (`BigInt`), `startedAt`, authoritative `expiresAt`, `activeSessionToken`, and client IP/user-agent metadata.
  - Composite uniqueness on `[tenant_id, exam_id, student_id, attempt_number]`.
- **`online_exam_answers`**: Autosaved and final answers per question for an attempt.
  - `selected_option_ids`: Array of selected option IDs.
  - `text_answer`: Sanitized text for short answer items.
  - `is_auto_graded`: Flag distinguishing auto-scored objective items from manual teacher grading.
  - `score`, `graded_by_id`, `graded_at`, `feedback`.
- **`online_exam_cheating_signals`**: Advisory proctoring log capturing `signal_type` (`TAB_SWITCH`, `COPY_PASTE`, `DEVICE_CHANGE`, `ABNORMAL_SPEED`), timestamp, and contextual summary.
- **`online_exam_question_stats`**: Post-exam item analytics storing `total_attempts`, `correct_attempts`, `difficulty_index`, and `discrimination_index`.

---

## 4. Flow & Authoritative Timing Engine

```
[Student starts attempt]
         │
         ├──> Verifies enrollment in subject/level/section
         ├──> Verifies exam status == PUBLISHED and now in [startTime, endTime]
         ├──> Verifies attemptsCount < attemptsAllowed
         ├──> Checks concurrency setting:
         │      ├── BLOCK_NEW: Throws 409 if active session in progress
         │      └── INVALIDATE_EXISTING: Rotates activeSessionToken (invalidating old session)
         ├──> Computes server expiresAt = min(now + duration, exam.endTime)
         ├──> Generates 64-bit randomSeed
         ├──> Seeds Mulberry32 PRNG and applies Fisher-Yates shuffle to questions & options
         ├──> Strips all answer keys from question options
         └──> Returns AttemptSessionResult (questions without answer keys)

[Student in-progress]
         │
         ├──> Autosave batches (up to 100 answers):
         │      ├── Verifies activeSessionToken matches
         │      ├── Verifies now <= expiresAt (rejects expired autosave)
         │      └── Upserts online_exam_answers
         │
         ├──> Proctoring Telemetry:
         │      └── Advisory signals recorded (never auto-punish)
         │
         └──> Submission:
                ├── Manual submit: rejects if now > expiresAt
                ├── System auto-submit: accepts at expiry
                ├── Server-side scoring triggered
                └── Results returned per showResultsPolicy
```

---

## 5. Scoring & Negative Marking Formulas

### 5.1 Objective Questions (MCQ, True/False)

- **Correct**: $\text{pointsEarned} = \text{pointsPossible}$
- **Incorrect**: $\text{pointsEarned} = -(\text{pointsPossible} \times \text{negativeMarkingRate})$
- **Unanswered**: $\text{pointsEarned} = 0$

### 5.2 Multi-Select Questions

- **Exact Match** (all correct options chosen, no incorrect options): $\text{pointsEarned} = \text{pointsPossible}$
- **Partial or Wrong**: $\text{pointsEarned} = -(\text{pointsPossible} \times \text{negativeMarkingRate})$
- **Unanswered**: $\text{pointsEarned} = 0$

### 5.3 Attempt Total Score

$$\text{totalScore} = \max\left(0, \sum \text{pointsEarned}\right)$$

---

## 6. Verification & Security Test Suite

The test suite in `backend/src/modules/online-exams/tests/online-exams-security.spec.ts` verifies:

1. **Answer Key Secrecy**: Start and resume payloads strictly omit all answer key data, rubrics, and correct flags. Students cannot query the question bank directly.
2. **Server Timer Integrity**: Manipulated client timers have zero effect. Late manual submissions and late autosaves are rejected with HTTP 400.
3. **Session Concurrency**:
   - `BLOCK_NEW` rejects simultaneous sessions with 409 Conflict.
   - `INVALIDATE_EXISTING` rotates tokens; older session autosaves are rejected with 403 Forbidden.
4. **Deterministic Randomization & Fairness**: Two students receive different permutations of questions and options, yet identical answers yield identical scores.
5. **Scoring Table & Negative Marking**: Correct points, penalty deductions, floored zero scores, multi-select exact matching, and manual grading queue workflows.
6. **Student IDOR Protection**: Students cannot view other students' attempts or results.
7. **Advisory Telemetry**: Anti-cheating signals are recorded for teacher inspection without auto-disqualifying students.
8. **Load Testing (500 Concurrent Attempts)**: 500 simulated concurrent students autosaving batches in parallel without data corruption, race conditions, or cross-tenant leakage.
9. **Cross-Tenant Boundary Isolation**: Cross-tenant attempts, queries, and question creations are strictly blocked.
