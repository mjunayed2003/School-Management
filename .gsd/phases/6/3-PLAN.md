# Phase 6.3 Plan: Result Processing Engine, Tabulation Sheet, Fee-Due Guard & Verification

## Goal

Implement batch result processing, merit position ranking (class & section), tabulation sheet generation, fee-due marksheet block, marks locking, and unit tests.

## Tasks

1. Result Processing Service:
   - Processes all enrolled students for an exam term and class.
   - Calculates total score, GPA, final grade letter, pass/fail status.
   - Computes dense merit ranking across class and per section.
   - Stores in `ProcessedResult`.
2. Tabulation Sheet:
   - Generates tabular summary of all subjects, marks, grades, total, and GPA for all students in section.
3. Fee-Due Result Blocking:
   - If student has unpaid overdue tuition fee invoices, hide detailed report card / marksheet and display fee due notice.
4. Marks Locking & Approval:
   - Lock term marks (`isMarksLocked: true`) to prevent teacher tampering.
   - Unlock endpoint for Principal.
5. Unit Tests:
   - Test CQ/MCQ separate pass failures.
   - Test 4th subject GPA point addition and GPA capping at 5.00.
   - Test merit ranking.
   - Test fee-due result blocking.
   - Run `pnpm test`, `oxlint`, `pnpm build`.
