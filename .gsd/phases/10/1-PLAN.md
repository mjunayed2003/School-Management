# Phase 10: AI Power-Ups — Plan 1: Architecture, Data Models & Gemini Service

## 1. Goal

Design and implement the foundational AI infrastructure for the multi-tenant SaaS School Management System. This includes the database models for AI generation tracking and at-risk student alerts, the resilient Gemini API client with fallback simulation for test/offline environments, and subscription feature gating (`AI_GENERATOR`, `AI_LESSON_GENERATOR`, `AI_RISK_PREDICTOR`, `AI_PARENT_BOT`).

## 2. Requirements & Features

1. **Subscription Feature Gating**:
   - `AI_GENERATOR`: AI Question Generator (Premium, Enterprise)
   - `AI_LESSON_GENERATOR`: AI Lesson Plan Generator (Premium, Enterprise)
   - `AI_RISK_PREDICTOR`: AI At-Risk Student Early Warning (Enterprise)
   - `AI_PARENT_BOT`: AI Parent Q&A Bot & Report Card Remarks (Enterprise)
2. **Database Schema**:
   - `AiGenerationLog`: Audit history of generated prompts, responses, model name, tokens used, and requestor.
   - `AiRiskAlert`: Predictive risk records per student factoring attendance, marks, and fee dues with recommended pedagogical interventions.
3. **Gemini Service Integration**:
   - Resilient Google Gemini 1.5 Flash client using native `fetch`.
   - Support for `GEMINI_API_KEY` configuration via `ConfigService`.
   - Realistic mock fallback engine when API key is unset, guaranteeing fast, deterministic unit and offline test runs.

## 3. Verification Criteria

- `prisma generate` passes with all new models and relations.
- Resilient Gemini client handles both live API responses and fallback mock responses gracefully.
