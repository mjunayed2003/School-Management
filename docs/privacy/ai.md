# Artificial Intelligence & Machine Learning Privacy Policy

## 1. Core Principles

The Smart Campus Management Platform is a multi-tenant SaaS that manages sensitive data belonging to minors and educational institutions in Bangladesh. In accordance with `AGENTS.md` and national child data privacy mandates, the AI module enforces absolute privacy boundaries:

1. **Zero Personally Identifiable Information (PII) Transmission**:
   - Personally identifiable data of students, guardians, and staff is **NEVER** transmitted to any external AI provider (such as Anthropic Claude or OpenAI).
   - All outbound prompts are scanned prior to dispatch by an automated `PiiGuardService`. If any personal identifier (names, phone numbers, NID, BRN, emails, student codes) is detected, the outbound request is blocked immediately (HTTP 400).

2. **No Model Training or Fine-Tuning**:
   - Tenant data, curriculum inputs, exam results, and institutional records are never used for model training, continuous learning, or fine-tuning.
   - Provider terms must explicitly prohibit retention and training on API payload data.

3. **No Prompt Personal Data Retention in Logs**:
   - The token accounting table (`ai_usage`) records only technical metadata: actor ID, action type, model name, token counts, cost in USD cents, duration, and sanitized academic topic keywords.
   - Raw user prompts containing unstructured text are never stored in audit logs or usage logs.

4. **In-Process Student Performance Risk Engine**:
   - Student risk indicators and early warnings are computed **entirely in-process** on the tenant's own database using transparent, deterministic statistical rules.
   - **NO external LLM or third-party service is ever invoked** for student performance analysis.
   - Sensitive categories—including religion, health records, discipline notes, and guardian marital status—are strictly prohibited from being read or evaluated.
   - Advisory labels and explanations are strictly confidential: shown only to authorized class teachers, counselors, and school principals; never exposed to students or guardians automatically.

5. **Tenant Opt-In and Absolute Disablement**:
   - Tenants have full sovereign control over AI features.
   - Administrators can disable AI features entirely with a single setting (`is_ai_enabled: false`). When disabled, the AI Gateway rejects all outbound requests at the perimeter.
   - Administrators can disable the student risk indicator independently (`is_risk_indicator_enabled: false`).

---

## 2. PiiGuard Protection Matrix

`PiiGuardService` scans all outbound text against rigorous pattern detectors tailored to Bangladeshi and international formats:

| Category | Detection Criteria | Handling Strategy |
| :--- | :--- | :--- |
| **Bangladeshi Phone Numbers** | Standard 11-digit mobile patterns (`+8801...`, `01[3-9]...`) with optional spacing or hyphens. | Outbound prompt blocked or redacted. |
| **National ID (NID)** | 10-digit Smart NID, 13-digit legacy NID, and 17-digit birth-year prefixed NID. | Outbound prompt blocked or redacted. |
| **Birth Registration No (BRN)** | 17-digit national birth registration numbers. | Outbound prompt blocked or redacted. |
| **Email Addresses** | RFC 5322 email patterns across all domains. | Outbound prompt blocked or redacted. |
| **Institutional Codes** | Student codes (`STD-...`), Roll numbers (`ROLL-...`), Staff IDs (`EMP-...`). | Outbound prompt blocked or redacted. |
| **Personal Names** | Labeled names (`Student Name: ...`) and known planted name patterns. | Outbound prompt blocked or redacted. |

---

## 3. Human-in-the-Loop Content Safeguard

- All AI-generated content (exam questions, lesson plans) is created in a `PENDING_REVIEW` draft state inside `ai_drafts`.
- AI drafts are tagged with `"AI-generated"` metadata.
- Generated items **never enter the institution's official question bank or lesson syllabus** without explicit manual review, verification, and approval by a qualified teacher.
