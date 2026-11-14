# Phase 6.2 Plan: Marks Entry, Separate Pass Validation & Bangladesh 4th Subject GPA Engine

## Goal

Implement marks entry with CQ/MCQ/Practical separate pass checking, and the authentic Bangladesh 4th subject GPA calculation algorithm.

## Tasks

1. Validation schemas:
   - `CreateExamTermDto`, `CreateGradeScaleDto`, `SetMarkDistributionDto`, `EnterExamMarksDto`, `ProcessResultDto`.
2. Marks Entry with Component Validation:
   - Validates marks <= max marks per component (CQ, MCQ, Practical).
   - If `isPassSeparate` is true, verifies that each individual component meets its minimum pass mark.
   - Computes subject grade point (0.0 to 5.0) and letter grade against active `GradeScale`.
   - Rejects edits if `isMarksLocked` is true for the term.
3. Bangladesh 4th Subject GPA Logic:
   - Identifies student's 4th (optional) subject from `StudentOptionalSubject`.
   - Compulsory subjects: If any compulsory subject is Failed (Grade Point 0.0), overall GPA is 0.00 (F).
   - 4th Subject: If student passes, additional points = `Math.max(0, optionalGP - 2.0)`. Added to the sum of compulsory grade points.
   - Overall GPA = `Math.min(5.0, (sum(compulsoryGP) + additionalPoints) / totalCompulsorySubjects)`.
   - If student fails 4th subject, it does not fail the student.
