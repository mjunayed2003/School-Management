# Artificial Intelligence (AI) Module Architecture

## 1. Overview

The AI module (`backend/src/modules/ai`) provides curriculum assistance tools (question generation, lesson planning), token cost and rate management, prompt injection defenses, in-process student risk indicators, and performance analytics summaries for Bangladeshi schools, colleges, madrasas, and polytechnics.

In strict compliance with `AGENTS.md`:

- **Modular Monolith**: Resides in `backend/src/modules/ai` with zero cross-module repository imports. Reuses other modules strictly via their public APIs.
- **Forced Row Level Security (RLS)**: Tables 287-290 (`ai_tenant_settings`, `ai_usage`, `ai_drafts`, `risk_snapshots`) enforce `tenant_id NOT NULL`, composite foreign keys `[tenant_id, ..._id]`, and `ENABLE & FORCE ROW LEVEL SECURITY` with `app_runtime` database role grants.
- **Single AI Gateway**: Every external LLM call passes through `AiGatewayService`, which enforces tenant opt-in, per-tenant and per-user sliding window rate limits, monthly USD cost caps, execution timeouts, and audit logging.
- **Provider Abstraction**:
  - `LlmProvider` interface.
  - `AnthropicProvider`: Production adapter for Claude 3.5 Sonnet / Haiku with strict timeout abort signals. Real keys are refused in development mode to prevent data exposure or unintended charges.
  - `FakeLlmProvider`: Deterministic in-memory adapter for development and testing without network dependencies.
- **Zero-PII Outbound Guarantee**: `PiiGuardService` scans every outbound prompt for Bangladeshi phone numbers, NIDs, birth registration numbers, email addresses, student codes, and planted names. If PII is detected, the outbound call is blocked immediately.
- **Prompt-Injection Defense**: User topic and syllabus inputs are encapsulated in passive, delimited XML data blocks (`<curriculum_context>`). System directives instruct the model to treat the content as inert data and reject embedded commands.
- **Human-in-the-Loop Content Approval**: Generated questions and lesson plans are stored strictly as `PENDING_REVIEW` drafts in `ai_drafts` labeled `"AI-generated"`. They never enter the official Question Bank until reviewed and approved by a teacher.
- **In-Process Student Performance Risk Engine**: Computed entirely in TypeScript/SQL without external AI. Produces explainable factors ("attendance dropped 18 percent over 4 weeks"). Never uses sensitive categories (religion, health, discipline records, family status). Access is strictly restricted to class teachers, counselors, and principals; hidden from students and guardians.
- **Analytics Summaries**: Class averages, pass rates, and weak topics (identified from question statistics where $p < 0.5$) computed with SQL and TypeScript arithmetic.

---

## 2. Permission Matrix

| Permission      | Allowed Roles                                     | Description                                                                                                                  |
| :-------------- | :------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------- |
| `ai.use`        | `PRINCIPAL`, `HEADMASTER`, `TEACHER`              | Request AI question generation and lesson plan drafts.                                                                       |
| `ai.review`     | `PRINCIPAL`, `HEADMASTER`, `TEACHER`              | Review, edit, approve, or reject AI-generated drafts.                                                                        |
| `ai.admin`      | `PRINCIPAL`, `HEADMASTER`, `ADMIN`                | Manage AI tenant settings, enable/disable features, set monthly cost caps and rate limits.                                   |
| `insights.read` | `PRINCIPAL`, `HEADMASTER`, `TEACHER`, `COUNSELOR` | Access student performance risk indicators and class analytics summaries. **Students and guardians are strictly forbidden.** |

---

## 3. Data Model & Architecture

### 3.1 AI Tenant Settings (`ai_tenant_settings`)

- Tracks institution-level opt-in (`is_ai_enabled`), risk indicator flag (`is_risk_indicator_enabled`), monthly cost cap in USD cents (`monthly_cost_cap_usd_cents`), and rate limit per minute (`rate_limit_per_minute`).

### 3.2 AI Usage (`ai_usage`)

- Append-only token accounting table.
- Stores `prompt_tokens`, `completion_tokens`, `total_tokens`, `cost_usd_cents`, `duration_ms`, `status`, and sanitized curriculum metadata.
- **Strictly excludes prompts with personal data.**

### 3.3 AI Drafts (`ai_drafts`)

- Stores curriculum drafts (`QUESTION`, `LESSON_PLAN`) with status (`PENDING_REVIEW`, `APPROVED`, `REJECTED`).
- Stores validated JSON content, teacher review metadata, and audit tracking.

### 3.4 Student Risk Snapshots (`risk_snapshots`)

- Stores in-process explainable risk evaluations (`overall_risk_score`, `risk_level`, `factors` JSONB, `attendance_score`, `academic_score`, `fees_due_score`, `assignment_score`, `is_advisory_only`).
- Indexed by `[tenant_id, student_id]` and `[tenant_id, risk_level]`.

---

## 4. Security & Risk Indicator Engine Flow

```
[Outbound Prompt] ──> [PromptBuilderService] (XML Encapsulation)
                             │
                             ▼
                      [PiiGuardService]
                             │
        ┌────────────────────┴────────────────────┐
        │                                         │
 (PII Detected)                           (Clean Curriculum Text)
        │                                         │
        ▼                                         ▼
[400 Bad Request]                         [AiGatewayService]
(Transmission Blocked)                            │
                                                  ├── Check Tenant is_ai_enabled
                                                  ├── Check Sliding Window Rate Limits
                                                  ├── Check Monthly Cost Cap in ai_usage
                                                  └── Invoke LlmProvider with Timeout
                                                          │
                                                          ▼
                                                  [Validate with Zod]
                                                          │
                                                          ▼
                                                  [Save to ai_drafts (PENDING_REVIEW)]
                                                          │
                                                          ▼
                                                  [Teacher Review & Approval]
                                                          │
                                                          ▼
                                                  [Persist to Question Bank]
```

---

## 5. Verification & Testing

The security test suite (`backend/src/modules/ai/tests/ai-security.spec.ts`) covers:

1. **PII Guarding**: Planted phone numbers, NIDs, BRNs, emails, student codes, and personal names in prompts are blocked.
2. **Prompt-Injection Resilience**: Malicious adversarial prompts inside topic text do not alter the output format or leak system prompts.
3. **Invalid JSON Handling**: Malformed or non-conforming model responses are retried once and rejected if invalid.
4. **Human-in-the-Loop Isolation**: AI drafts never appear in the Question Bank without explicit teacher approval.
5. **Cost Cap & Rate Limiting**: Exceeding monthly USD caps or requests/min limits blocks further AI generation.
6. **Tenant Disablement**: When AI is disabled by the tenant, all AI requests are rejected with 403 Forbidden.
7. **Transparent Risk Indicators**: Rule-based score and factual explanations match test fixtures; sensitive categories (religion, health, marital status) are excluded.
8. **Strict Query/Review Validation & Lesson Plan Approval**: Unknown fields rejected by `.strict()` Zod schemas across review/query/settings/risk endpoints, UUID validation enforced on path params (`ParseUUIDPipe`), and `POST /api/v1/ai/drafts/:id/approve` supports both `QUESTION` and `LESSON_PLAN` drafts cleanly.
9. **Audited Risk Computation & Non-Mock Analytics**: `RiskIndicatorService.computeStudentRisk` writes an immutable `AI_RISK_SNAPSHOT_COMPUTED` audit log entry in the same RLS transaction, and `AnalyticsSummaryService` derives cohort percentages strictly from live `RiskSnapshot` metrics (zero hardcoded mock constants).
10. **Risk Confidentiality**: Students, guardians, and unassigned teachers cannot access student risk indicators (403 Forbidden).
11. **Cross-Tenant Boundary Isolation**: Tenant B cannot access Tenant A's drafts, settings, usage, or risk data.
12. **Zero PII in Usage Logs**: Verifies that no personal identifiers or raw user prompts are written to `ai_usage`.
13. **Universal LLM Provider (`gemini-3.5-flash-lite`) & Safe Dev Opt-In** (`universal-llm.provider.spec.ts`): Sends Gemini API keys via `x-goog-api-key` header (never URL query strings), enforces `responseMimeType: 'application/json'` + Zod validation, strips thinking parts (`thought: true`), falls back to `gemini-3.5-flash-lite` on 404/503, refuses real AI keys in development unless `ALLOW_REAL_AI_KEYS_IN_DEV=true`, keeps `FakeLlmProvider` strictly active in `NODE_ENV=test`, and executes external LLM HTTP calls outside PostgreSQL transactions to prevent 20s transaction timeouts.
