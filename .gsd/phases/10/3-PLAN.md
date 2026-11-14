# Phase 10: AI Power-Ups — Plan 3: Testing & Verification

## 1. Goal

Provide exhaustive unit tests covering all AI services, prompt construction, parsing logic, fallback behaviors, and at-risk student scoring algorithms. Ensure full type-safety, zero linter errors (`oxlint`), and clean production builds (`nest build`).

## 2. Test Cases

1. **AI Question Paper Generation**:
   - Generates requested number of questions with correct difficulty and format.
   - Saves generation log to `AiGenerationLog`.
   - Optionally saves questions to `QuestionBank`.
2. **AI Lesson Plan Generation**:
   - Creates structured lesson plan adhering to educational standards.
   - Logs generation history.
3. **AI At-Risk Student Prediction**:
   - Correctly identifies high-risk students when attendance < 70% and marks < 40%.
   - Computes weighted risk score and creates `AiRiskAlert`.
   - Marks alert as resolved with teacher notes.
4. **AI Remarks Generator**:
   - Generates personalized positive and constructive feedback.
5. **AI Parent Bot**:
   - Returns helpful grounded responses based on context.

## 3. Verification Criteria

- `pnpm test` passes all tests.
- `pnpm run lint` passes with 0 warnings and 0 errors.
- `pnpm run build` succeeds without TS errors.
