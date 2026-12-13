# Exam Form Fill-Up & Subject Combination Management Module

## 1. Overview & Architecture

The **Exam Form Fill-Up & Subject Combination Management** module handles the public board and internal examination entry workflows for Bangladeshi institutions (HSC/SSC Education Boards, Bangladesh Technical Education Board [BTEB], Madrasah Education Board, and University affiliations).

### Key Responsibilities

- **Subject Combination Rules:** Configurable stream/group curricula (Science, Humanities, Business Studies, Honours sets) with compulsory subjects, restricted elective pools, and 4th/optional subject rules.
- **Board/University Registration Tracking:** Session, roll number, center code, and identity registration numbers stored with application-level AES-256-GCM encryption and blind indexes.
- **Exam Form Fill-Up Workflow:** Window-driven submission with strict deadline enforcement, late fee computation, multi-tier eligibility verification (attendance percentage, fee clearance, prior results), staff approval state machine, and payment recording.
- **Admit Card Issuance:** Verifiable bilingual (Bangla and English) PDF generation with unguessable verification QR codes and atomic gap-free sequential numbering (`ADM-YYYY-XXXXXX`). Reissue audit logging preserves full history and rotates verification tokens.
- **Board Submission Export:** CSV/XLSX export for Education Board upload with formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r` escaped with `'`), role restriction, SHA-256 checksums, and audit trail logging.

---

## 2. Security & Tenancy Rules

1. **Forced Multi-Tenancy (RLS):** Every table contains `tenant_id NOT NULL` with PostgreSQL Row Level Security (RLS) enabled and forced (`ALTER TABLE ... FORCE ROW LEVEL SECURITY`).
2. **Composite Foreign Keys:** Relationships enforce `(tenant_id, id)` references, rendering cross-tenant data references impossible.
3. **Database Transactions via TenantDb:** Every database operation runs through `TenantDb.run(tenantId, tx)` setting session-local `app.tenant_id`. No raw unsafe queries.
4. **Deny-by-Default Access Control:**
   - `formfillup.submit`: Student self-submission or guardian submission for linked children only.
   - `formfillup.review`: Administrative and staff approval or rejection.
   - `admitcard.issue`: Admit card generation and reissuance (requires payment in full).
   - `formfillup.export`: Exporting board submission data (restricted to Headmaster, Principal, Exam Controller).
5. **Encryption at Rest:** Sensitive student identity/registration numbers are encrypted using `FieldEncryptionService` (AES-256-GCM) with blind indexes for exact-match lookups.
6. **Formula Injection Sanitization:** All export fields starting with spreadsheet command characters (`=`, `+`, `-`, `@`, `\t`, `\r`) are escaped with a leading single quote (`'`).

---

## 3. Database Schema

```mermaid
erDiagram
    TENANT ||--o{ SUBJECT_COMBINATION : owns
    TENANT ||--o{ STUDENT_SUBJECT_CHOICE : owns
    TENANT ||--o{ BOARD_REGISTRATION : owns
    TENANT ||--o{ FORM_FILLUP_WINDOW : owns
    TENANT ||--o{ EXAM_FORM_FILLUP : owns
    TENANT ||--o{ ADMIT_CARD : owns
    TENANT ||--o{ ADMIT_CARD_REISSUE_LOG : owns
    TENANT ||--o{ FORM_FILLUP_EXPORT_LOG : owns
    TENANT ||--o{ ADMIT_CARD_SEQUENCE : owns

    SUBJECT_COMBINATION ||--o{ STUDENT_SUBJECT_CHOICE : governs
    FORM_FILLUP_WINDOW ||--o{ EXAM_FORM_FILLUP : opens
    EXAM_FORM_FILLUP ||--o| ADMIT_CARD : generates
    ADMIT_CARD ||--o{ ADMIT_CARD_REISSUE_LOG : tracks
```

---

## 4. Workflow Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SUBMITTED : Submit within window (Check eligibility)
    SUBMITTED --> REJECTED : Staff review rejects (Requires reason)
    SUBMITTED --> APPROVED : Staff review approves
    REJECTED --> SUBMITTED : Student/Staff resubmits
    APPROVED --> PAID : Dues/Fee paid in full
    PAID --> ADMIT_ISSUED : Issue admit card (Gap-free seq + QR)
    ADMIT_ISSUED --> ADMIT_ISSUED : Reissue (Rotates token & logs reason)
```

---

## 5. Public API & Cross-Module Reuse

- `StudentsPublicService`: Verifies student identity and linked guardian IDs for IDOR defense.
- `FinancePublicApi`: Verifies dues clearance (`currentBalancePoisha <= 0n`).
- `AttendancePublicService`: Verifies minimum attendance requirement (`attendancePercentage >= minAttendancePercentage`).
- `ExamsPublicApi`: Verifies prior examination pass requirements.

---

## 6. Hardening & Audit Updates

- **Fail-Closed Encryption & IDOR Guards**: `BoardRegistrationService` requires `FieldEncryptionService` / configured blind-index key with no hardcoded fallback key, and enforces student/guardian/staff access checks on `GET /api/v1/form-fillup/board-registrations/:studentId`. `listFormFillups`, `getFormFillupById`, and `recordPayment` enforce guardian child-linkage checks, staff role allowlists, and a max page limit (`take <= 100`).
- **State Machine & Audit Trail**: `reviewFormFillup` blocks modifying `PAID` or `ADMIT_ISSUED` records, `recordPayment` blocks duplicate or rejected-form payments, and window creation, subject combinations, review decisions, payments, admit card issuance, and reissues record `AuditLog` entries inside the same tenant transaction.
- **Unicode Admit Card PDF**: `AdmitCardPdfService` embeds `NotoSansBengali` via `@pdf-lib/fontkit` (with `regenerator-runtime` + `patchFontkitGposAnchor`) and selects Unicode/Latin fonts dynamically per string so bilingual titles and student names render cleanly.
- **Route & DTO Validation**: UUID params are validated with `ParseUUIDPipe`, and `ReviewFormFillupDto.decision` is restricted to `'APPROVE' | 'REJECT'`.
