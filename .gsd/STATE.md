# GSD State

## Current Position
- **Phase**: 10 — AI Power-Ups (Module 10)
- **Status**: Completed ✓
- **Next Phase**: 11 — Frontend: Next.js App Router Multi-Portals

## Completed in Phase 10
- **10.1 Database Schema & Data Models**:
  - `AiGenerationLog`: Audit history for AI generations (`QUESTION_PAPER`, `LESSON_PLAN`, `REPORT_REMARKS`, `PARENT_BOT`), recording raw prompts, response JSON, token usage, and user ID.
  - `AiRiskAlert`: At-risk student early warning records storing composite risk scores (0-100), risk levels (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), attendance percentage, average marks, fee arrears, specific risk factors, targeted pedagogical recommendations, and resolution status with notes.
- **10.2 Resilient Google Gemini Service**:
  - `GeminiService`: High-performance Gemini 1.5 Flash client using native Node fetch with automatic fallback heuristics for offline and deterministic test environments.
- **10.3 AI Question Paper & Lesson Plan Generator**:
  - `POST /api/v1/ai/generate-questions`: Generates customized MCQs, Creative/CQ, and Short Answer questions matching Bangladesh NCTB curriculum by class, subject, chapter, difficulty, and language (BN/EN), with optional 1-click persistence to LMS Question Bank.
  - `POST /api/v1/ai/generate-lesson-plan`: Produces structured 45-minute lesson plans with warm-up hook, direct instruction, guided practice, formative evaluation, teaching aids, and homework.
- **10.4 AI At-Risk Student Predictor & Early Warning Alert Engine**:
  - `POST /api/v1/ai/predict-risk`: Evaluates students across attendance deficit, failing marks/low exam averages, and overdue tuition fee arrears to compute multi-factor risk scores and formulate actionable intervention plans.
  - `GET /api/v1/ai/risk-alerts`: Lists unresolved early warning alerts ranked by risk severity.
  - `PATCH /api/v1/ai/risk-alerts/:id/resolve`: Records counselor/teacher actions and marks alert resolved.
- **10.5 AI Report Card Remarks & Parent Bot**:
  - `POST /api/v1/ai/generate-remarks`: Synthesizes personalized, constructive teacher remarks grounded in the student's actual grades, attendance, and strengths.
  - `POST /api/v1/ai/parent-bot/query`: Conversational AI assistant for parents answering inquiries in natural Bengali or English grounded in student academic data.
- **Verification & Test Coverage**:
  - 93 unit tests passing across all 12 test suites.
  - 0 linter warnings or errors (`oxlint`).
  - Production build clean (`nest build`).

## Next Steps
1. Execute Phase 11: Frontend — Next.js App Router Multi-Portals
   - Subdomain-based routing middleware (`[subdomain].yourdomain.com`).
   - SaaS Marketing Landing page & pricing calculator.
   - Super Admin management dashboard.
   - School Public Website template.
   - Role-based School ERP Dashboard (Principal, Teacher, Accountant).
   - Student & Parent Portal.
2. Execute Phase 12: Production VPS Docker Stack & Deployment
   - Docker Compose stack (`nextjs-app`, `nestjs-api`, `postgres-db`, `redis-server`).
   - Nginx reverse proxy with wildcard SSL (Let's Encrypt / Certbot) and Cloudflare Wildcard DNS.
   - S3/R2 database automated backup script.
