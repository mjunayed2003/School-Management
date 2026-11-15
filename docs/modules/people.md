# People & Community: Teachers, Students, and Guardians

## 1. Overview & Compliance

The **People & Community** domain encompasses three core modules in `backend/src/modules/`:

- **`teachers`**: Educator profiles, academic qualifications, and class/subject assignments.
- **`students`**: Student admissions, demographic records, encrypted birth registration numbers, annual enrollment history, and sibling relationships.
- **`guardians`**: Family and emergency contacts, encrypted phone numbers and NIDs, multi-student relationships, and sibling derivation.

In strict compliance with `AGENTS.md`:

1. **Multi-Tenancy & Forced RLS**: All tables feature a non-null `tenant_id`, composite foreign keys `(tenant_id, id)`, and forced PostgreSQL Row-Level Security (`ENABLE ROW LEVEL SECURITY; FORCE ROW LEVEL SECURITY;`).
2. **Database Access Exclusively via TenantDb**: All queries execute within tenant transactions setting transaction-local `app.tenant_id`.
3. **Application-Level PII Encryption**: Sensitive personal identifiers (phone numbers, national IDs, and birth registration numbers) are encrypted using AES-256-GCM with unique 96-bit random nonces. Exact-match searchability is preserved through HMAC-SHA256 blind indexing.
4. **Deny-by-Default Scoped Access**: Domain scope providers plug directly into `core/access`. Object access denial strictly yields `404 Not Found` (never 403) to prevent IDOR enumeration.
5. **Annual Enrollment Immutability**: Historical academic progression is preserved in `student_enrollments`, maintaining an append-only annual record that is never overwritten.

---

## 2. Domain Models & Relational Architecture

### 2.1 Teachers (`teachers`)

| Column               | Type              | Description                                                |
| :------------------- | :---------------- | :--------------------------------------------------------- |
| `id`                 | `UUID` (PK)       | Unique identifier                                          |
| `tenant_id`          | `UUID`            | Owning tenant identifier                                   |
| `user_id`            | `UUID` (Optional) | Composite FK to `users(tenant_id, id)`                     |
| `name_bn`, `name_en` | `VARCHAR(150)`    | Dual-script bilingual teacher name                         |
| `designation`        | `VARCHAR(100)`    | Official title (e.g. Senior Teacher, Lecturer)             |
| `subjects`           | `VARCHAR(100)[]`  | Teaching specialty areas                                   |
| `qualification`      | `VARCHAR(255)`    | Degree and certifications                                  |
| `joining_date`       | `DATE`            | Institution appointment date                               |
| `phone`              | `TEXT`            | AES-256-GCM encrypted phone bundle                         |
| `phone_bidx`         | `VARCHAR(64)`     | HMAC-SHA256 normalized blind index                         |
| `email`              | `VARCHAR(255)`    | Work or contact email                                      |
| `status`             | `TeacherStatus`   | `ACTIVE`, `INACTIVE`, `ON_LEAVE`, `RESIGNED`, `TERMINATED` |
| `deleted_at`         | `TIMESTAMPTZ(6)`  | Soft delete timestamp                                      |

### 2.2 Students (`students`)

| Column                     | Type                      | Description                                                   |
| :------------------------- | :------------------------ | :------------------------------------------------------------ |
| `id`                       | `UUID` (PK)               | Unique identifier                                             |
| `tenant_id`                | `UUID`                    | Owning tenant identifier                                      |
| `user_id`                  | `UUID` (Optional)         | Composite FK to `users(tenant_id, id)`                        |
| `student_code`             | `VARCHAR(50)`             | Tenant-unique student identifier (e.g. `STU-2026-0001`)       |
| `name_bn`, `name_en`       | `VARCHAR(150)`            | Primary official name                                         |
| `name_ar`                  | `VARCHAR(150)` (Optional) | Arabic script name (Madrasa curriculum)                       |
| `date_of_birth`            | `DATE`                    | Birth date                                                    |
| `gender`                   | `Gender`                  | `MALE`, `FEMALE`, `OTHER`                                     |
| `religion`                 | `Religion` (Optional)     | `ISLAM`, `HINDUISM`, `BUDDHISM`, `CHRISTIANITY`, `OTHER`      |
| `blood_group`              | `BloodGroup` (Optional)   | ABO and Rh factor                                             |
| `birth_reg_no`             | `TEXT`                    | AES-256-GCM encrypted birth certificate registration          |
| `birth_reg_no_bidx`        | `VARCHAR(64)`             | Normalized blind index (Bangla numerals converted)            |
| `address`                  | `JSONB`                   | Structured residence and contact address                      |
| `photo_url`                | `VARCHAR(500)`            | Secure tenant-scoped photo path                               |
| `category_id`              | `UUID` (Optional)         | Composite FK to `student_categories(tenant_id, id)`           |
| `status`                   | `StudentStatus`           | `ACTIVE`, `TRANSFERRED`, `PASSED_OUT`, `DROPPED`, `SUSPENDED` |
| `current_academic_year_id` | `UUID`                    | Active academic year pointer                                  |
| `current_level_id`         | `UUID`                    | Active class / grade level pointer                            |
| `current_section_id`       | `UUID`                    | Active section pointer                                        |
| `current_roll_number`      | `VARCHAR(50)`             | Active roll number in assigned section                        |
| `deleted_at`               | `TIMESTAMPTZ(6)`          | Soft delete timestamp                                         |

### 2.3 Guardians & Relationship Mapping (`guardians` & `student_guardians`)

A student can have multiple guardians (father, mother, legal guardian), and a guardian can be associated with multiple students (siblings):

- **`guardians`**: Stores profile, encrypted contact phone, and optional encrypted NID.
- **`student_guardians`**: Join table with composite foreign keys, containing:
  - `is_primary`: Identifies the primary contact (only one primary per student).
  - `is_emergency_contact`: Designates emergency notification routing.

### 2.4 Annual Enrollment History (`student_enrollments`)

Student academic progression is strictly append-only. Each academic session creates an immutable historical row:

- `(tenant_id, student_id, academic_year_id)` is strictly unique.
- Promoting a student updates their status in the previous year to `COMPLETED` or `PROMOTED` and appends a new row for the target academic year. Historical records are never modified or overwritten.

---

## 3. Sensitive Field Encryption & Blind Indexing

All personal identifiers of minors and families are encrypted before persisting to PostgreSQL:

- **Stored Format**: `v2:<12-byte-random-iv-hex>:<16-byte-auth-tag-hex>:<ciphertext-hex>`.
- **Blind Index Normalization**:
  - Bangladeshi phone numbers: international prefixes (`+880`, `880`, `00880`) and punctuation are normalized to the canonical 11-digit national format (`01XXXXXXXXX`).
  - Bangla numerals (`০-৯`) in phone numbers, NIDs, and BRNs are converted to Western digits (`0-9`).
  - Domain separation prefixes (`phone:`, `nid:`, `birth_reg_no:`) prevent cross-column hash correlation.
- **UI Masking**: API list and detail responses automatically return masked strings (e.g. `01*******78`, `2005**********123`).
- **PII Reveal Endpoint**: Unmasked plaintext requires explicit `pii.reveal` permission. The operation logs a `PII_REVEALED` audit record with entity ID and actor details while guaranteeing **zero plaintext** is recorded in audit logs.

---

## 4. Object-Level Access Control & Scope Providers

The `core/access` framework enforces query-level scoping and object-level verification:

```mermaid
flowchart TD
    User([Authenticated Principal]) --> Auth[JWT & Tenant Guard]
    Auth --> Scope{Role & Context}
    Scope -->|Principal / Admin| All[Full Tenant Scope: ALL]
    Scope -->|Class Teacher| CTScope[Assigned Section: RESTRICTED]
    Scope -->|Subject Teacher| STScope[Assigned Subject Sections: RESTRICTED]
    Scope -->|Guardian| GScope[Linked Children: RESTRICTED]
    Scope -->|Student| SScope[Self Record: RESTRICTED]
    Scope -->|Librarian / Driver| None[Zero Records: NONE]
```

### Access Scope Matrix:

1. **Principal / Admin / Super Admin**: Full tenant-wide read/manage scope (`ALL`).
2. **Accountant**: Full tenant-wide read scope (`ALL`), but denied deletion privileges (`DELETE` blocked).
3. **Class Teacher**:
   - Scope resolved via `TeachersPublicService.getClassTeacherSectionId(tenantId, userId)`.
   - Constrained to `WHERE current_section_id = :assignedSectionId`.
4. **Subject Teacher**:
   - Scope resolved via `TeachersPublicService.getTeacherAssignedSectionIds(tenantId, userId)`.
   - Constrained to `WHERE current_section_id IN (:assignedSectionIds)`.
5. **Guardian**:
   - Scope resolved via `GuardiansPublicService.getLinkedStudentIdsForGuardian(tenantId, userId)`.
   - Constrained to `WHERE id IN (:linkedStudentIds)`.
6. **Student**:
   - Constrained strictly to self: `WHERE user_id = :userId`.
7. **IDOR Leak Prevention**:
   - When any principal attempts to view a student out of their permitted scope, `AccessService.enforce()` returns `404 Not Found` (never 403), preventing existence enumeration.

---

## 5. Duplicate Detection Engine

To prevent accidental double admissions across sessions, `StudentsService` executes automated duplicate detection during admission:

1. **Birth Registration Number Blind Index**:
   Matches `birth_reg_no_bidx` against existing active student records within the tenant.
2. **Composite Demographic Matching**:
   Evaluates `(name_en OR name_bn) + date_of_birth + guardian_phone_bidx`. If an active student shares identical name, birth date, and parent phone, a duplicate alert is triggered.
3. **Behavior**:
   - By default, potential duplicates reject the request with `409 Conflict`.
   - Authorized administrative users may pass `allowDuplicate: true` to bypass false positives (e.g. twins with distinct birth registration numbers).

---

## 6. Sibling Derivation Algorithm

Siblings are dynamically resolved through shared active guardians:

1. Load all active guardian linkages for target student $S_A$ from `student_guardians`.
2. Filter for parental or legal guardian relationships (`FATHER`, `MOTHER`, `LEGAL_GUARDIAN`).
3. Query all other students in `student_guardians` who share one or more of these guardian IDs within the same tenant.
4. Returns an array of sibling student profiles with shared guardian IDs, feeding directly into the automated sibling fee discount engine.
