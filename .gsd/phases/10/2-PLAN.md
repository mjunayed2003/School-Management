# Phase 10: AI Power-Ups — Plan 2: AI Core Services & Endpoints

## 1. Goal

Implement the business logic, Zod validation schemas, NestJS controller, and services for the four primary AI features:

1. **AI Question Paper Generator**: Generates MCQs, Creative/CQ, and Short Answer questions with marks, rubrics, and answer keys, with optional direct export to LMS Question Bank.
2. **AI Lesson Plan Generator**: Generates 45-minute lesson plans formatted with hook/warm-up, direct instruction, active learning, formative checks, and homework.
3. **AI At-Risk Student Predictor**: Analyzes attendance percentage (< 75%), average marks (< 50% or failing subjects), and fee payment dues; generates risk score (0-100), risk category, and actionable intervention plans.
4. **AI Report Card Remarks Generator**: Crafts personalized, constructive, strengths-and-growth teacher remarks based on student academic performance and attendance.
5. **AI Parent Assistant Q&A**: Answers parent inquiries about student schedules, attendance, homework, and fees using grounded tenant data.

## 2. API Endpoints

- `POST /api/v1/ai/generate-questions`: Feature gated with `AI_GENERATOR`, RBAC `ai:generate`.
- `POST /api/v1/ai/generate-lesson-plan`: Feature gated with `AI_LESSON_GENERATOR`, RBAC `ai:generate`.
- `POST /api/v1/ai/predict-risk`: Feature gated with `AI_RISK_PREDICTOR`, RBAC `ai:predict`.
- `GET /api/v1/ai/risk-alerts`: List active at-risk student warnings.
- `PATCH /api/v1/ai/risk-alerts/:id/resolve`: Resolve an at-risk alert with action notes.
- `POST /api/v1/ai/generate-remarks`: Feature gated with `AI_PARENT_BOT` / `AI_GENERATOR`, RBAC `ai:generate`.
- `POST /api/v1/ai/parent-bot/query`: Feature gated with `AI_PARENT_BOT`.

## 3. Verification Criteria

- All endpoints validate inputs using Zod 4 schemas and `StandardSchemaValidationPipe`.
- Tenant context (`schoolId`) strictly isolated in all queries and generations.
