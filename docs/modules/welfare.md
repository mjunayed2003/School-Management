# Student Welfare & Safeguarding Module (Discipline, Health Records, Counseling)

## 1. Overview & Classification

The Student Welfare system manages **Restricted-class** sensitive records for minors across multi-tenant educational institutions (KG, school, madrasa, college, polytechnic). Because this subsystem handles disciplinary history, chronic health conditions, psychiatric support notes, and crisis interventions, security and strict need-to-know access control are the absolute highest priorities.

### Core Principles

1. **Restricted-Class Data Tier**: Field-level encryption at rest (`FieldEncryptionService`) using AES-256-GCM authenticated ciphertext (`version:iv:tag:ciphertext`). Plaintext is never stored in raw database columns.
2. **Strict Need-to-Know Scoping**: Possession of a staff role is insufficient for blanket access. Permissions are evaluated on student-level relationships (class teacher assignment, reporting author, assigned counselor).
3. **Dedicated Access Auditing**: Every read operation generates an immutable `welfare_access_logs` entry documenting who accessed the record, when, which student was affected, and the clinical/administrative `reasonCode` (`CARE`, `EMERGENCY`, `ADMINISTRATIVE`, `AUDIT`).
4. **No Bulk Exports**: Bulk export endpoints for welfare data are strictly disabled to prevent exfiltration.
5. **Privacy-Preserving Notifications**: SMS and email notifications triggered by welfare events never contain medical details, diagnostic criteria, incident descriptions, or counselor notes. They emit generic boilerplate instructing guardians to contact the institution.
6. **Configurable Retention & Erasure**: Scheduled anonymization and automated hard deletion based on institution retention policy (`WelfareRetentionPolicy`), with support for Right-to-be-Forgotten data destruction.

---

## 2. Architecture & Database Design

### Tenant Isolation & RLS

All welfare tables are tenant-owned, enforce `tenant_id NOT NULL`, composite foreign keys `(tenant_id, id)`, and PostgreSQL Row-Level Security (RLS) forced via `tenant_isolation_policy` on `tenant_id = current_setting('app.tenant_id', true)::uuid`. The application accesses the database exclusively through `TenantDbService` as the unprivileged `app_runtime` database role.

### Schema Entities (`prisma/schema.prisma`)

- **`DisciplineIncident`**: Disciplinary infractions, severity levels (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), encrypted description, encrypted internal notes, action taken, follow-up status, and guardian notification flags.
- **`StudentHealthRecord`**: Clinical profile per student. Encrypted allergies, encrypted chronic conditions, encrypted medications, encrypted vaccination records, encrypted doctor details, blood group, and emergency contact details.
- **`HealthUpdateRequest`**: Guardian-initiated health profile updates requiring review and approval by school health officers (`NURSE`, `HEALTH_OFFICER`, `PRINCIPAL`).
- **`CounselingSession`**: Highly confidential guidance notes, session type (`ACADEMIC`, `BEHAVIORAL`, `TRAUMA`, `CRISIS`, etc.), encrypted session notes, encrypted action plan, and counselor-curated `sharedSummary`.
- **`CounselingBreakGlass`**: Emergency override authorizations initiated by school leadership (`PRINCIPAL`, `VICE_PRINCIPAL`) providing time-limited access to counseling notes upon written justification.
- **`WelfareAccessLog`**: Append-only log recording every read of welfare records.
- **`WelfareRetentionPolicy`**: Tenant-level data retention horizons (`anonymizeAfterYears`, `hardDeleteAfterYears`, `autoRunEnabled`).

---

## 3. Discipline Subsystem

### Access Scoping Matrix

- **Principal / Vice Principal / Super Admin**: Full visibility across the tenant. Internal notes decrypted.
- **Class Teacher**: Can only view incidents for students currently enrolled in their assigned section or incidents they personally reported. Internal notes decrypted.
- **Subject / Regular Teacher**: Can **ONLY** view incidents that they personally reported (`reportedById === principal.userId`). They cannot see incidents reported by other colleagues.
- **Guardian**: Can view incidents for their linked child **ONLY** if the incident is flagged with `notifyGuardian = true`. **Internal notes are strictly stripped**.
- **Student**: Can view incidents where they are the subject. **Internal notes are strictly stripped**.

### Endpoints

- `POST /api/v1/discipline`: Records new incident (`discipline.write`, strict `.strict()` DTO & tenant-owned `academicYearId` verification). Description and internal notes encrypted at rest.
- `GET /api/v1/discipline`: Paginated query (`page`, `limit`, `severity`, `incidentType`, `search`) respecting need-to-know filters (`discipline.read`); returns `{ data, total, meta }`.
- `GET /api/v1/discipline/:id`: Incident details with allowlisted `reasonCode` validation (`CARE`, `COUNSELING`, `AUDIT`, `LEGAL`, `EMERGENCY`, `ADMINISTRATIVE`) and immutable access-log recording (`discipline.read`); client `apiClient` strictly bypasses cache so decrypted welfare reads never skip audit logging.
- `PUT /api/v1/discipline/:id`: Update action/notes (`discipline.write`). Restricted to leadership or author.
- `DELETE /api/v1/discipline/:id`: Soft delete (`deletedAt`) with immutable audit trail (`discipline.write`).

---

## 4. Health Records Subsystem

### Access Scoping Matrix

- **Designated Health Personnel (`NURSE`, `HEALTH_OFFICER`) & Principal**: Full access to complete health records and guardian update queue.
- **Class Teacher (`health.emergency`)**: Allowed access **ONLY** to the optimized `EmergencyHealthSummary` (`GET /api/v1/health/students/:studentId/emergency-summary`), which exposes **allergies and emergency contacts only**. Chronic conditions, medications, psychiatric history, and doctor details are stripped.
- **Other Teachers**: Completely blocked (`ForbiddenException`).
- **Guardians**: Can view their linked child's health record and submit `HealthUpdateRequest` proposals for staff approval. Direct writes to active health records by guardians are forbidden.

### Endpoints

- `GET /api/v1/health/students/:studentId/emergency-summary`: Emergency health summary (`health.emergency`). Always bypasses client `apiClient` cache so audit logging executes on every read.
- `GET /api/v1/health/students/:studentId`: Full health record (`health.read`) with allowlisted `reasonCode` validation (`CARE`, `COUNSELING`, `AUDIT`, `LEGAL`, `EMERGENCY`, `ADMINISTRATIVE`); strictly uncached in `apiClient`.
- `PUT /api/v1/health/students/:studentId`: Upsert health record (`health.write`, strict `.strict()` DTO supporting explicit field clearing).
- `GET /api/v1/health/requests`: List guardian update proposals (`health.write`, strict query validation).
- `POST /api/v1/health/students/:studentId/request-update`: Submit guardian update proposal (`health.read`, strict `proposedChanges` allowlist matching clinical fields).
- `POST /api/v1/health/requests/:requestId/review`: Approve/reject guardian proposal (`health.write`, validated merge on approval).

---

## 5. Counseling Subsystem & Break-Glass Protocol

### Confidentiality Guarantee

Counseling notes and therapeutic records are accessible **ONLY** to the `COUNSELOR` role and author. Even school principals are denied access by default.

### Break-Glass Emergency Access

In life-threatening situations, active self-harm risks, or severe child protection investigations:

1. School leadership (`PRINCIPAL`, `VICE_PRINCIPAL`, `OWNER`, `SUPER_ADMIN`) must invoke `POST /api/v1/counseling/break-glass`.
2. A detailed written justification (`reason`, minimum 10 characters) and time window (15–180 minutes, default 60 minutes) are mandatory.
3. An active `counseling_break_glass_accesses` authorization is created.
4. The assigned counselor is notified immediately (`notifiedAt: new Date()`).
5. An immutable security audit log entry (`SECURITY_BREAK_GLASS`) is recorded.
6. When reading session notes, the session access is recorded with `action: 'BREAKGLASS_READ'`.
7. Once `expiresAt` passes, access is automatically revoked. Early revocation can be triggered via `POST /api/v1/counseling/break-glass/:id/revoke`.

### Guardian and Student Boundary

Guardians and students cannot view counseling notes or action plans. A counselor may optionally draft a `sharedSummary` and explicitly flag `isSharedWithGuardian` or `isSharedWithStudent` to communicate high-level advice.

### Endpoints

- `POST /api/v1/counseling/sessions`: Record session (`counseling.write`, `.strict()` DTO validation).
- `GET /api/v1/counseling/sessions`: List sessions (`counseling.read`, supports `sessionType` & `search`, returns `{ data, total, meta }`). Strictly excluded from `apiClient` cache.
- `GET /api/v1/counseling/sessions/:id`: Get session details (`counseling.read`, allowlisted `reasonCode` validation). Strictly excluded from `apiClient` cache.
- `PUT /api/v1/counseling/sessions/:id`: Update session (`counseling.write`, authoring counselor/super admin only).
- `DELETE /api/v1/counseling/sessions/:id`: Soft delete (`counseling.write`).
- `POST /api/v1/counseling/break-glass`: Emergency break-glass authorization (`counseling.breakglass`).
- `POST /api/v1/counseling/break-glass/:id/revoke`: Early revocation (`counseling.breakglass`, owner/issuer IDOR check + `SUPER_ADMIN`/`OWNER`).

---

## 6. Retention, Anonymization & Data Erasure

- **`WelfareRetentionService.runRetentionCleanup(tenantId)`**:
  - Automatically identifies records older than `anonymizeAfterYears` (default 5 years).
  - Replaces encrypted text fields (`notesEncrypted`, `descriptionEncrypted`, `allergiesEncrypted`) with `[ANONYMIZED PER RETENTION POLICY]` ciphertext.
  - Stamps `anonymizedAt: new Date()`.
  - Hard-deletes records exceeding `hardDeleteAfterYears` (default 10 years).
- **Right to be Forgotten (`hardDeleteStudentWelfareData`)**:
  - On approved privacy erasure requests, permanently purges discipline, health, and counseling records for the student.
