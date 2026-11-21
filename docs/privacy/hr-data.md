# HR & Recruitment Data Privacy Policy

## 1. Classification & Guiding Principles

Human Resource records and candidate job application files are classified as **Restricted Class** data under the Smart Campus Security Architecture.

Because school staff members are entrusted with minors, maintaining strict privacy over staff personal documentation, health disclosures, performance reviews, salary increments, and candidate data is essential.

---

## 2. Technical Privacy Controls

### 2.1 Encryption at Rest

- Sensitive candidate phone numbers are encrypted via AES-256-GCM (`FieldEncryptionService.encryptField`).
- Exact-match lookups are facilitated using HMAC-SHA256 blind indices (`phoneBidx`) derived with a tenant-scoped cryptographic salt.
- Encrypted document payloads (`encrypted_payload` in `hr_documents`) ensure document titles and metadata are protected even in direct database dumps.

### 2.2 Access Logging on Every View

Every retrieval of an HR document, generation of a signed download link, and file streaming generates an immutable access log entry in `hr_document_access_logs`:

- `tenant_id`: Tenant boundary identifier.
- `document_id`: Target document UUID.
- `staff_profile_id`: Target employee profile.
- `actor_user_id`: Principal performing the access.
- `actor_role`: System role of the accessor.
- `ip_address`: Client IP address.
- `user_agent`: Client browser or software agent.
- `access_reason`: Declared business justification for document inspection.
- `accessed_at`: UTC timestamp.

### 2.3 Short-Lived Signed URLs

- Document files are never placed under a public static assets folder.
- Access to raw bytes requires an HMAC-SHA256 signature calculated over `tenantId:documentId:actorUserId:expiresAt`.
- Signed tokens have a hard expiration limit of 15 minutes.
- If an attacker intercepts a signed URL after expiration or tampers with the document or actor parameter, the server rejects the request with HTTP 403 Forbidden.

### 2.4 Colleague Privacy in Performance Appraisals

- Performance appraisals contain sensitive subjective manager evaluations and employee self-ratings.
- The system enforces query-level scoping:
  ```ts
  const isEmployee = review.staffProfile.userId === principal.userId;
  const isReviewer = review.reviewerProfile.userId === principal.userId;
  const isHrAdmin = ['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'HR_MANAGER'].includes(principal.role);

  if (!isEmployee && !isReviewer && !isHrAdmin) {
    throw new ForbiddenException('You are not authorized to view this performance review');
  }
  ```
- Peer colleagues and teachers not explicitly assigned as the direct supervisor cannot view, enumerate, or deduce review ratings.

---

## 3. Applicant Data Retention & Anonymization

Under data protection principles, unsuccessful candidate records must not be retained indefinitely.

1. **Configurable Retention Window:**
   Institutions configure their candidate retention window via `recruitment_configs` (default: 12 months).
2. **Automated Purge & Redaction (`RecruitmentRetentionService`):**
   When the retention threshold is reached for un-hired applicants:
   - Physical CV files on disk are unlinked and permanently deleted.
   - Database PII columns are redacted:
     - `name`: `[ANONYMIZED APPLICANT]`
     - `email`: `redacted@anonymized.local`
     - `phone_cipher`: `ANONYMIZED`
     - `phone_bidx`: `ANONYMIZED`
     - `cover_letter`: `NULL`
     - `cv_file_name`: `PURGED.pdf`
   - All confidential interview notes associated with the candidate are permanently deleted.
   - Status is flagged: `is_anonymized = true`, `anonymized_at = now()`.
   - Audit log records the total count of purged candidates.
