# Standard Operating Procedure (SOP): Tenant Offboarding & Verified Deletion

## 1. Scope & Purpose
This document specifies the mandatory protocol for tenant offboarding, data portability export, data retention freezing, and permanent verified deletion under the Smart Campus Management Platform. The platform stores sensitive student and minor data, requiring strict compliance with data privacy standards and irreversible verified data purging upon tenant departure.

---

## 2. Offboarding Lifecycle Stages

```
  [ ACTIVE TENANT ]
         │
         ▼
  1. Full Encrypted Data Export (AES-256-GCM + SHA-256 Checksum)
         │
         ▼
  2. Offboarding Retention Period (TenantStatus: OFFBOARDING, 30-Day Freeze)
         │
         ▼
  3. Operator Confirmation Gate (Tenant Subdomain Slug Verification)
         │
         ▼
  4. Topological Cascade Deletion (Zero Remaining Rows Verification)
         │
         ▼
  5. File Storage Purge (/uploads, /attachments, /reports)
         │
         ▼
  6. Cryptographic Deletion Certificate Generation (HMAC-SHA256 Signature)
         │
         ▼
  [ PERMANENTLY PURGED ] (Audit record preserved in tenant_offboarding_records)
```

---

## 3. Step 1: Encrypted Data Export Archive
Prior to retention or deletion, the tenant organization must receive an immutable, fully encrypted portable archive containing their entire organizational history:

1. **Tenant-Scoped Data Extraction**:
   - Queries strictly filter every entity by `tenant_id` to guarantee zero cross-tenant contamination.
   - Entities exported: Academic years, branches, users, roles, levels, shifts, sections, subjects, students, teachers, guardians, enrollments, attendance, invoices, ledger entries, support tickets, and migration batches.
2. **Cryptographic Protection**:
   - Payload is encrypted using authenticated `AES-256-GCM` with a dedicated KMS encryption key.
   - Package structure: `IV (12 bytes) || AuthTag (16 bytes) || Ciphertext`.
   - A canonical `SHA-256` checksum is calculated across the encrypted archive for integrity verification.
3. **Signed Download Token**:
   - Delivered via signed, short-lived download token with a 7-day expiry window.

---

## 4. Step 2: Offboarding Retention Freeze
1. The tenant status is updated from `ACTIVE` to `OFFBOARDING`.
2. All active subscriptions are transitioned to `CANCELLED` to halt recurring billing charges.
3. A configurable retention window (default 30 days) begins. During this window:
   - Tenant staff cannot access administrative or write actions.
   - Tenant remains read-only for dispute resolution or legal hold.

---

## 5. Step 3 & 4: Permanent Cascade Deletion Protocol
Upon expiration of the retention window and explicit Super Admin execution:
1. **Confirmation Gate**: Operator must supply the exact tenant subdomain slug (e.g., `ideal-school`). Mismatches reject with `400 Bad Request`.
2. **Pre-Deletion Census**: Row counts across all tenant-owned tables are recorded.
3. **Topological Order Purge**: Rows are deleted in strict foreign key dependency order:
   ```sql
   1.  student_ledger_entries
   2.  invoice_lines
   3.  invoices
   4.  student_attendance_records
   5.  staff_attendance_records
   6.  student_enrollments
   7.  students
   8.  guardians
   9.  section_subject_teachers
   10. teachers
   11. sections
   12. subjects
   13. levels
   14. shifts
   15. academic_years
   16. support_ticket_messages
   17. support_tickets
   18. tenant_onboarding_checklists
   19. legacy_migration_batches
   20. user_roles
   21. users
   22. branches
   23. tenant_subscriptions
   24. tenants
   ```
4. **Storage File Deletion**: Purges tenant disk directories (`/uploads/${tenantId}`, `/attachments/${tenantId}`, `/reports/${tenantId}`).
5. **Zero-Row Verification Gate**: The system runs a post-deletion query asserting `COUNT(*) = 0` on student, user, and branch tables. If any residual row is detected, the transaction aborts with a fatal verification error.

---

## 6. Cryptographic Deletion Certificate
Upon verified deletion, the platform issues an immutable, digitally signed JSON Certificate recorded in `tenant_offboarding_records`:

```json
{
  "certificateId": "c928424d-86e5-4db2-9c44-55c3c0f498c1",
  "targetTenantId": "7f8b9e1a-4c2d-4e8f-9a1b-3c5d7e9f1a2b",
  "tenantSlug": "ideal-school",
  "tenantName": "Ideal School and College",
  "deletedAt": "2026-11-21T21:30:00.000Z",
  "tablesWiped": {
    "students": 1420,
    "teachers": 65,
    "guardians": 1390,
    "invoices": 8450,
    "studentLedgerEntries": 12800,
    "studentAttendance": 45000,
    "users": 1550,
    "branches": 2
  },
  "totalRowsDeleted": 70677,
  "storageDirectoriesPurged": [
    "/uploads/7f8b9e1a-4c2d-4e8f-9a1b-3c5d7e9f1a2b",
    "/attachments/7f8b9e1a-4c2d-4e8f-9a1b-3c5d7e9f1a2b",
    "/reports/7f8b9e1a-4c2d-4e8f-9a1b-3c5d7e9f1a2b"
  ],
  "executedByUserId": "11111111-2222-3333-4444-555555555555",
  "auditSignatureSha256": "4a7d18e9f5647a3219467c9c0b784a9e1e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6b",
  "issuer": "Smart Campus Management Platform - Tenant Lifecycle Engine",
  "status": "VERIFIED_PERMANENT_DELETION"
}
```

The signature is generated via `HMAC-SHA256(certificateId || targetTenantId || tenantSlug || deletedAt || totalRowsDeleted || executedByUserId, platformMasterSecret)`.

---

## 7. Audit Preservation
The `tenant_offboarding_records` table is a platform master table with `tenant_id` set to nullable. When the `Tenant` row is deleted, the offboarding record persists with `targetTenantId`, preserving the certificate, verification report, and full audit trail for regulatory compliance.
