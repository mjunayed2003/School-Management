# GSD State

## Current Position
- **Phase**: 8 — LMS, Digital Diary, Homework & CBT Online Exam (Module 8)
- **Status**: Completed ✓
- **Next Phase**: 9 — HR, Payroll & Operations (Module 9)

## Completed in Phase 8
- **8.1 Database Schema & Data Models**:
  - `Homework`: Subject-wise homework entries, descriptions, deadlines, max marks, and file attachments.
  - `HomeworkSubmission`: Student submissions, timestamps, on-time vs late status (`SUBMITTED` / `LATE`), teacher marks, and feedback.
  - `QuestionBank`: Question repository by subject, chapter, type (`MCQ_SINGLE`, `MCQ_MULTIPLE`, `TRUE_FALSE`), difficulty, and answer keys.
  - `OnlineExam`: CBT exam configurations (duration in minutes, pass marks, negative marking penalty, randomized shuffle flag, start/end windows).
  - `OnlineExamQuestion`: Question mapping to exams with custom ordering.
  - `OnlineExamAttempt`: Student attempt tracking (started timestamp, answers JSON, score, correct/wrong counts, passed flag, `IN_PROGRESS` / `COMPLETED` / `EXPIRED` status).
  - `EResource`: Learning material repository (PDF, lecture slides, video embeds, download counters).
- **8.2 Digital Diary & Homework Lifecycle**:
  - `POST /api/v1/lms/homework`: Teacher creates assignments with attachments and due dates.
  - `POST /api/v1/lms/homework/submit`: Student submission tracking with automated late detection based on `dueDate`.
  - `PATCH /api/v1/lms/homework/submissions/:id/grade`: Teacher grading and feedback with boundary enforcement.
- **8.3 CBT Online Exam & Auto-Grading Engine**:
  - `POST /api/v1/lms/online-exams/:id/start`: Starts timed student attempt, enforces active exam window, prevents multiple completed attempts, and shuffles question order using Fisher-Yates without leaking answer keys.
  - `POST /api/v1/lms/online-exams/submit`: Auto-grading engine computing correct answers and applying negative mark deductions (`negativeMarkPerWrong`). Checks timer expiration and sets status to `EXPIRED` if past deadline.
- **8.4 E-Resource Digital Library**:
  - `POST /api/v1/lms/resources` & `GET /api/v1/lms/resources`: Class and subject cataloging with real-time download count tracking.
- **Verification & Test Coverage**:
  - 74 unit tests passing across all 10 test suites (`lms.spec.ts`, `finance.spec.ts`, `exam.spec.ts`, `attendance.spec.ts`, `student.spec.ts`, `academic.spec.ts`, `saas.service.spec.ts`, `auth.service.spec.ts`, `guards.spec.ts`, `app.controller.spec.ts`).
  - 0 linter warnings or errors (`oxlint`).
  - Production build clean (`nest build`).

## Next Steps
1. Execute Phase 9: HR, Payroll & Operations (Module 9).
   - Staff directory, leave application and approval workflow.
   - Grade-based payroll (Basic + Allowances - Deductions - PF) and payslip generation.
   - Transport management (vehicles, routes, student allocations, live GPS tracking via WebSocket).
   - Library (book catalog, issue/return, fines), Inventory, and Hostel room allocations.
   - Cashless Canteen POS (RFID card wallet, menu items, daily spend limits, order POS).
