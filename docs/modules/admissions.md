# Admissions & Enrollment Module

## 1. Overview & Architecture

The **Admissions** module (`backend/src/modules/admissions`) provides an end-to-end, multi-tenant digital admission workflow for Bangladeshi schools, madrasas, colleges, and polytechnics. It manages everything from admission cycle configuration and public online applications to test marks entry, merit list generation, and final transactional enrollment.

In strict compliance with `AGENTS.md`:

1. **Multi-Tenancy & Forced RLS**: All tables feature a non-null `tenant_id`, composite foreign keys `(tenant_id, id)`, and forced PostgreSQL Row-Level Security (`ENABLE ROW LEVEL SECURITY; FORCE ROW LEVEL SECURITY;`).
2. **Domain Service Integration (No Raw Inserts)**: Admitted candidates are enrolled exclusively through `StudentsPublicService` and `GuardiansPublicService`. Raw database inserts into student or guardian tables are strictly prohibited.
3. **Application-Level PII Encryption**: Sensitive identifiers (birth certificate registration numbers, guardian phone numbers, and NIDs) are encrypted at the application level using AES-256-GCM with unique 96-bit nonces. Exact-match lookups are facilitated through HMAC-SHA256 blind indexing.
4. **Anti-Bot & Public Portal Hardening**: Public application endpoints are rate-limited per IP, defended by hidden honeypot fields and pluggable CAPTCHA/bot-verification hooks. No user account is required to apply.
5. **Two-Factor Status Verification**: Public status inquiries require both an unguessable tracking code and a second factor (the last 4 digits of the guardian's phone number), returning minimal, non-sensitive application data to prevent data harvesting.
6. **State Machine Integrity**: Workflow transitions follow a strict server-side state machine. Every transition is audited with the acting principal and notes.
7. **Merit List Freezing & Immutability**: Merit lists are calculated using pure deterministic scoring and tie-breaking functions. Once frozen, list modifications are blocked unless explicitly unfrozen with a documented justification and audit record.

---

## 2. Relational Schema & State Machine

### 2.1 Database Models

```
┌────────────────────┐       1:N       ┌────────────────────────┐
│  admission_cycles  │────────────────▶│ admission_applications │
└────────────────────┘                 └────────────────────────┘
          │ 1:N                                     │ 1:N
          ▼                                         ├──▶ admission_documents
┌──────────────────────┐                            └──▶ admission_workflow_logs
│ admission_merit_lists│
└──────────────────────┘
```

1. **`admission_cycles`**: Cycle definitions per academic year and class level (`open_date`, `close_date`, `seat_count`, `application_fee`, `required_documents`, `eligibility_rules`).
2. **`admission_applications`**: Candidate submissions with encrypted PII, status, tracking code, test scores, and enrollment pointers.
3. **`admission_documents`**: Uploaded attachments (birth certificate, transcript, photo) with verified flags.
4. **`admission_workflow_logs`**: Append-only status transition log (`from_status`, `to_status`, `actor_id`, `actor_type`, `note`).
5. **`admission_merit_lists`**: Calculated applicant rankings, quota assignments, criteria, and freeze state.

### 2.2 Application State Machine

```
[ SUBMITTED ] ───────────▶ [ UNDER_REVIEW ] ───────────▶ [ TEST_SCHEDULED ]
      │                          │                              │
      │                          ▼                              ▼
      │                   [ SHORTLISTED ] ◀────────── [ TEST_RESULT_ENTERED ]
      │                          │                              │
      │                          ▼                              ▼
      │                   [ WAITLISTED ] ────────────▶ [ SELECTED ]
      │                          │                              │
      ▼                          ▼                              ▼
[ REJECTED / WITHDRAWN ]  [ REJECTED / WITHDRAWN ]         [ OFFER_SENT ]
                                                                │
                                                                ▼
                                                           [ ACCEPTED ]
                                                                │
                                                                ▼
                                                           [ ENROLLED ]
```

Allowed Transitions:

- `SUBMITTED`: `UNDER_REVIEW`, `WITHDRAWN`, `REJECTED`
- `UNDER_REVIEW`: `TEST_SCHEDULED`, `SHORTLISTED`, `WAITLISTED`, `SELECTED`, `REJECTED`, `WITHDRAWN`
- `TEST_SCHEDULED`: `TEST_RESULT_ENTERED`, `WITHDRAWN`, `REJECTED`
- `TEST_RESULT_ENTERED`: `SHORTLISTED`, `WAITLISTED`, `SELECTED`, `REJECTED`, `WITHDRAWN`
- `SHORTLISTED`: `SELECTED`, `WAITLISTED`, `REJECTED`, `WITHDRAWN`
- `WAITLISTED`: `SELECTED`, `REJECTED`, `WITHDRAWN`
- `SELECTED`: `OFFER_SENT`, `REJECTED`, `WITHDRAWN`
- `OFFER_SENT`: `ACCEPTED`, `REJECTED`, `WITHDRAWN`
- `ACCEPTED`: `ENROLLED`, `WITHDRAWN`
- `ENROLLED`: Terminal state

---

## 3. Security Hardening & Threat Mitigations

### 3.1 Public Portal Protection

- **Tenant Resolution from Host**: Public endpoints resolve tenant context using the verified `Host` header (subdomain extraction mapped via `TenantsPublicService`), preventing cross-tenant submission mix-ups.
- **Strict IP Rate Limiting**:
  - `POST /admissions/public/apply`: Max 5 requests / minute / IP.
  - `POST /admissions/public/status`: Max 10 requests / minute / IP.
- **Honeypot Trap**: Invisible field `hpWebsite` must remain empty. Automated crawlers and bots that fill this field are rejected immediately with `400 Bad Request`.
- **Pluggable Bot Verification**: Validates anti-bot tokens or CAPTCHA signatures.

### 3.2 Unguessable Tracking Code & Two-Factor Status Check

- **Entropy**: Codes follow the format `ADM-<YEAR>-<8-HEX>` (e.g. `ADM-2026-F9A2B81C`) generated using `crypto.randomBytes(4)`. With 32 bits of entropy per year per tenant (>4.2 billion combinations), brute-force enumeration is computationally infeasible.
- **Second Factor**: Status checks require both the `trackingCode` and the last 4 digits of the guardian's phone number. Mismatches return a generic `404 Not Found` without disclosing whether the tracking code exists.
- **Minimal Response (No PII Leak)**: The status endpoint returns only candidate name, cycle/class name, application status, and test schedule details. Phone numbers, NIDs, addresses, and birth registration numbers are never returned.

### 3.3 File Upload Hardening

- **Content Inspection by Magic Bytes**: Only PDF (`%PDF-`), PNG, JPEG, and WEBP formats are accepted. Client-provided extensions and MIME headers are ignored.
- **Script & Active Content Defense**: Uploaded buffers are inspected to reject polyglot files containing `<script`, `<svg`, `<?xml`, or `<!DOCTYPE html`.
- **Random File Names**: Storage filenames are generated as `crypto.randomUUID() + ext`. Client filenames are discarded.
- **Tenant-Scoped Storage**: Files are written exclusively to `uploads/<tenantId>/admissions/<randomFileName>`.
- **Short-Lived Signed URLs**: Documents are viewed via HMAC-SHA256 signed URLs with timestamp expiration (default 15 minutes), preventing unauthorized access and cross-tenant leakage.

### 3.4 Merit List Freezing & Immutability

- Merit lists rank candidates based on configurable weights (test marks %, previous GPA %), reserved quotas, and tie-breakers (test marks > previous GPA > date of birth).
- Once approved, staff can freeze the list (`isFrozen = true`).
- Any modification to a frozen list requires an explicit unfreeze request with a mandatory documented reason (minimum 10 characters) and is fully audited.

### 3.5 Transactional All-or-Nothing Enrollment

When staff enrolls a selected candidate:

1. Validates application is in `SELECTED` or `ACCEPTED` status.
2. Verifies the assigned academic section belongs to the cycle level.
3. Invokes `GuardiansPublicService.createGuardian` to create or link the guardian.
4. Invokes `StudentsPublicService.createStudent` to create the student profile and initial annual enrollment history record.
5. If an optional fee plan is attached to the cycle, queries `FeeStructurePublicApi.calculateStudentFees` to record initial fee breakdown.
6. Transitions application status to `ENROLLED`.
7. If any step fails (e.g. invalid section, duplicate conflict), the entire transaction rolls back.

---

## 4. Endpoints & Permissions

| Endpoint                                  | Method | Permission          | Description                                            |
| :---------------------------------------- | :----- | :------------------ | :----------------------------------------------------- |
| `/admissions/public/cycles`               | `GET`  | Public              | List open admission cycles for institution             |
| `/admissions/public/apply`                | `POST` | Public              | Submit new admission application                       |
| `/admissions/public/status`               | `POST` | Public              | Check status using tracking code + phone last 4 digits |
| `/admissions/documents/view`              | `GET`  | Public (Signed URL) | View uploaded document with valid signature            |
| `/admissions/cycles`                      | `POST` | `admission.manage`  | Create admission cycle                                 |
| `/admissions/cycles`                      | `GET`  | `admission.read`    | List all admission cycles                              |
| `/admissions/cycles/:id`                  | `PUT`  | `admission.manage`  | Update admission cycle configuration                   |
| `/admissions/applications`                | `GET`  | `admission.read`    | Search and filter applications in cycle                |
| `/admissions/applications/:id`            | `GET`  | `admission.read`    | Get detailed application profile (masked PII)          |
| `/admissions/applications/:id/status`     | `POST` | `admission.review`  | Transition application workflow state                  |
| `/admissions/applications/:id/test-marks` | `POST` | `admission.review`  | Enter admission test scores                            |
| `/admissions/merit-lists/generate`        | `POST` | `admission.manage`  | Generate ranked merit list preview                     |
| `/admissions/merit-lists/:id/freeze`      | `POST` | `admission.manage`  | Freeze merit list and select candidates                |
| `/admissions/merit-lists/:id/unfreeze`    | `POST` | `admission.manage`  | Unfreeze merit list with audited reason                |
| `/admissions/applications/:id/enroll`     | `POST` | `admission.enroll`  | Officially enroll candidate into student registry      |
| `/admissions/documents/:id/signed-url`    | `GET`  | `admission.read`    | Generate signed download URL for document              |
