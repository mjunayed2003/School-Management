# Phase 6.1 Plan: Exam Structure, Grade Scale & Mark Distribution Models

## Goal

Design database models for exam terms, exam schedules, grading scales, mark distributions, marks entry, and processed results.

## Tasks

1. Add Prisma Models:
   - `ExamTerm`: Term setup, start/end date, weightage percentage, lock status (`isMarksLocked`).
   - `ExamSchedule`: Exam date, time, room, subject, class mapping.
   - `GradeScale`: Custom grade bands (min, max, grade point, letter grade e.g. A+, A, etc.).
   - `ExamMarkDistribution`: CQ/MCQ/Practical/Viva components with max marks, pass marks, and `isPassSeparate` flag.
   - `ExamMark`: Subject-wise student scores (CQ, MCQ, Practical, Total, Grade Point, Letter Grade, Pass/Fail).
   - `ProcessedResult`: Final processed result per student per exam term (Total marks, GPA, Letter Grade, Class Merit Rank, Section Merit Rank, Result Status).
   - `TabulationSheet`: Snapshot records for printable tabulation sheets.
   - `ExamSeatPlan`: Exam hall seat allocations.
2. Update relations with `School`, `AcademicSession`, `Class`, `Section`, `Subject`, `Student`.
3. Validate and generate Prisma client.
