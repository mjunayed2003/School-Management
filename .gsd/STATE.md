# GSD State

## Current Position
- **Phase**: 6 — Examination, Grading & Result Processing Engine (Module 6)
- **Status**: Completed ✓
- **Next Phase**: 7 — Finance, Fee Collection & Accounting (Module 7)

## Completed in Phase 6
- **6.1 Database Schema & Data Models**:
  - `ExamTerm`: Term setup, start/end dates, weightage percentage, and `isMarksLocked` protection.
  - `GradeScale`: Standard Bangladesh 5.0 scale (A+ 80–100, A 70–79, A- 60–69, B 50–59, C 40–49, D 33–39, F 0–32) and custom scale support.
  - `ExamSchedule`: Exam date, time window, room allocation, max and pass marks.
  - `ExamMarkDistribution`: Component marks (CQ, MCQ, Practical, CA) with individual pass marks and `isPassSeparate` rule.
  - `ExamMark`: Subject-wise student scores, component breakdown, calculated GP, letter grade, pass/fail status, and absence tracking.
  - `ProcessedResult`: Final processed result per student per term (Total marks, GPA, Letter Grade, Class Merit Rank, Section Merit Rank, Result Status).
  - `ExamSeatPlan`: Exam hall seat allocations partitioned across halls and benches.
- **6.2 Component-Wise Marks Entry & Separate Pass Validation**:
  - `POST /api/v1/exam/marks`: Marks entry validating component boundaries (CQ <= cqMax, MCQ <= mcqMax, etc.).
  - `isPassSeparate` enforcement: Automatically marks student as `isPassed = false` and assigns `gradePoint = 0.0, letterGrade = 'F'` if any component falls below its respective pass threshold (e.g. CQ < 23 or MCQ < 10) regardless of the aggregate total.
  - Principal marks edit lock: `PATCH /api/v1/exam/terms/:id/lock` prevents alterations once marks are locked.
- **6.3 Bangladesh 4th Subject GPA Engine & Class Result Processing**:
  - `POST /api/v1/exam/process-results`: Batch class result computation engine.
  - **Authentic Bangladesh 4th Subject GPA Rule**:
    - Optional (4th) subject points exceeding 2.00 (`Math.max(0, optionalGP - 2.0)`) are added to the sum of compulsory grade points.
    - Capped at maximum `5.00` GPA.
    - Failing the 4th subject does NOT fail the overall exam.
    - Failing ANY compulsory subject automatically results in overall `GPA = 0.00` and letter grade `'F'`.
  - **Dense Merit Ranking**: Generates both overall `classRank` and per-section `sectionRank` ordered by GPA descending, then total marks descending.
- **6.4 Tabulation Sheet & Fee-Due Marksheet Access**:
  - `GET /api/v1/exam/tabulation-sheet`: Broadsheet layout displaying all subjects, components, total, GPA, and merit positions.
  - `GET /api/v1/exam/report-card`: Marksheet view featuring fee-due guard checking.
  - `POST /api/v1/exam/seat-plan`: Exam hall allocation engine distributing students across rooms and benches (2 students per bench).
- **Verification & Test Coverage**:
  - 58 unit tests passing across all 8 test suites (`exam.spec.ts`, `attendance.spec.ts`, `student.spec.ts`, `academic.spec.ts`, `saas.service.spec.ts`, `auth.service.spec.ts`, `guards.spec.ts`, `app.controller.spec.ts`).
  - 0 linter warnings or errors (`oxlint`).
  - Production build clean (`nest build`).

## Next Steps
1. Execute Phase 7: Finance, Fee Collection & Accounting (Module 7).
   - Fee heads, class fee structures, student-level waivers (% or flat amount).
   - Automated 1st of month tuition fee invoice generation cron + 10th of month late fine cron.
   - Counter POS cash collection with printable receipt.
   - Online payment gateway (bKash, Nagad, SSLCommerz) webhook reconciliation.
   - Double-entry ledger integration (Income/Expense vouchers, cashbook, balance sheet).
