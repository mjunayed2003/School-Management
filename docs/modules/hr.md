# HR & Recruitment Modules (`backend/src/modules/hr` & `backend/src/modules/recruitment`)

## 1. Overview & Classification

The HR & Recruitment modules provide comprehensive human resources management and candidate acquisition capabilities for educational institutions (schools, madrasas, colleges, polytechnics) operating on the Smart Campus Management Platform.

### 1.1 Data Classification: Restricted Class

HR records contain highly sensitive personal information regarding minors' educators and campus staff, including:

- National Identity Card (NID), Passport, and Birth Certificate copies.
- Service and disciplinary history, promotions, and salary increments.
- Medical and emergency contact information.
- Performance appraisal ratings, self-assessments, and manager review notes.
- Candidate CVs, candidate contact details, and confidential interview feedback.

All HR documents and sensitive applicant data are categorized as **Restricted Class**:

1. **Mandatory Access Logging:** Every document view, download, or signed URL issuance is logged in `hr_document_access_logs` with actor ID, role, client IP, user agent, timestamp, and access reason.
2. **Encrypted Storage:** Personal identifiers and candidate phone numbers are encrypted at rest with AES-256-GCM (`CipherService`/`FieldEncryptionService`) with HMAC blind indexing for searchable lookups.
3. **Signed Short-Lived URLs:** Documents cannot be accessed directly via public URLs. Time-limited (15-minute TTL) HMAC-SHA256 tokens are required.
4. **Strict Principal Isolation (IDOR Defense):** Teachers and non-administrative staff may only view their own profile, their own documents, their own leave balances, and their own performance appraisals.

---

## 2. Core Capabilities

### 2.1 Staff Master Record & Service History

- Extends the core user and teacher profile with detailed employment metadata (employment type, department, designation, joining date, confirmation date, emergency contact).
- **Append-Only Service Records:** Changes in designation, department, confirmation, promotions, salary increments, disciplinary actions, and exits are stored as immutable `HrServiceRecord` entries with approval audit trails.

### 2.2 Leave Management & Concurrency Safety

- **Configurable Leave Types:** Annual, casual, medical, maternity/paternity, study leave, and unpaid leave with carry-forward rules and optional document attachment requirements.
- **Sequential Multi-Level Approval Chain:** Applications go through multi-step review (e.g. Level 1 Department Head, Level 2 Principal). Stepping out of order or skipping levels throws `BadRequestException`.
- **Atomic Balance Deduction:** Approval uses atomic database checks (`remainingDays: { gte: application.totalDays }`) in PostgreSQL transactions. Concurrent approvals cannot drive the balance below zero.
- **Payroll Integration:** The `HrPublicService` interface exposes `getUnpaidLeaveSummary` so that the `payroll` module can calculate unpaid leave salary deductions without direct database table access.

### 2.3 Performance Appraisals & Privacy Scoping

- **Cycles & Forms:** Annual, probation, and periodic review cycles.
- **Dual Review Structure:** Self-review by employee, followed by manager review and finalization by HR/Principal.
- **Colleague Privacy Isolation:** Reviews are strictly restricted to the employee, their assigned reviewer, and HR administrators. Peer teachers cannot query or infer another employee's performance appraisal.

### 2.4 Recruitment & Candidate Acquisition

- **Job Postings:** Lifecycle from DRAFT to PUBLISHED and CLOSED. Public listing endpoints only show active published openings.
- **Public Application Form:**
  - Rate limiting and anti-bot defense (honeypot field and CAPTCHA token hook).
  - CV File Security: Strict magic byte verification (PDF, DOCX), 5MB size limit, path traversal defense, and executable polyglot signature rejection.
- **Candidate Pipeline:** Stages (`APPLIED`, `SCREENING`, `SHORTLISTED`, `INTERVIEW`, `OFFER_PENDING`, `OFFER_ACCEPTED`, `HIRED`, `REJECTED`, `WITHDRAWN`).
- **Confidential Interview Notes:** Visible exclusively to interview panel members and HR/Principal.
- **Offer Letters:** Gross salary in integer minor units, joining date, acceptance deadline, and Bangla PDF rendering.
- **Atomic Hire Conversion:** Concurrently transitions applicant to `HIRED`, creates `HrStaffProfile`, records `JOINING` service record, and optionally invokes `TeachersPublicService.createTeacher` in a single transaction.
- **Applicant Data Retention & Anonymization:** Configurable retention period (default 12 months). Scheduled job purges candidate CV files from disk and redacts personal identifiers.

---

## 3. Permissions Reference

| Permission           | Description                                                    | Authorized Roles                                                            |
| -------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `hr.read`            | View staff profiles and service records                        | `PRINCIPAL`, `HR_MANAGER`, `TEACHER` (own), `STAFF` (own)                   |
| `hr.manage`          | Create/update staff profiles, service records, and leave types | `SUPER_ADMIN`, `ADMIN`, `PRINCIPAL`, `HR_MANAGER`                           |
| `hr.documents.read`  | View and download staff personnel documents                    | `PRINCIPAL`, `HR_MANAGER`, `TEACHER` (own), `STAFF` (own)                   |
| `leave.request`      | Apply for leave and view leave balances                        | All authenticated employees                                                 |
| `leave.approve`      | Review and decide leave approval steps                         | `SUPER_ADMIN`, `ADMIN`, `PRINCIPAL`, `HR_MANAGER`                           |
| `performance.read`   | View appraisal cycles and assigned reviews                     | `PRINCIPAL`, `HR_MANAGER`, `TEACHER` (assigned/own), `STAFF` (assigned/own) |
| `performance.manage` | Create appraisal cycles and finalize reviews                   | `SUPER_ADMIN`, `ADMIN`, `PRINCIPAL`, `HR_MANAGER`                           |
| `recruitment.read`   | View job posts, applicants, and interview notes                | `PRINCIPAL`, `HR_MANAGER`, `TEACHER` (panel)                                |
| `recruitment.manage` | Publish jobs, advance stages, issue offers, convert hires      | `SUPER_ADMIN`, `ADMIN`, `PRINCIPAL`, `HR_MANAGER`                           |
