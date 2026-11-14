# Smart Campus Management Platform: Complete Data Model & Schema Specification

## 1. Schema Invariants & Global Design Standards

This document establishes the comprehensive database schema for all 34 domain modules of the **Smart Campus Management Platform**. All table structures, constraints, indexes, and column definitions adhere strictly to the engineering invariants defined in [AGENTS.md](file:///D:/Node%20Project/School_Management_System/backend/AGENTS.md) and [overview.md](file:///D:/Node%20Project/School_Management_System/docs/architecture/overview.md).

### 1.1 Universal Architectural Conventions

1. **Multi-Tenancy & RLS:** Every tenant-owned table contains `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`. Row-Level Security is strictly enforced (`ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`). The database role `app_user` evaluates:
   `USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`
   `WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`.
2. **Monetary Precision:** All currency fields store integer values representing minor currency units (Poisha in Bangladesh, where 100 Poisha = 1 BDT) typed as `BIGINT`. Floating point numbers are strictly forbidden for currency.
3. **Temporal Uniformity:** All timestamps are typed as `TIMESTAMP WITH TIME ZONE` (TIMESTAMPTZ) and stored in UTC. Presentation layers convert to `Asia/Dhaka` (UTC+6).
4. **Primary Keys:** Every primary key is a randomly distributed `UUID` generated via `gen_random_uuid()` to prevent ID enumeration attacks across tenants.
5. **Soft Deletion & Auditing:**
   - Audited mutable tables include: `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `created_by UUID NULL`, `updated_by UUID NULL`, `deleted_at TIMESTAMPTZ NULL` (for soft deletion).
   - High-stakes mutation triggers write old and new state snapshots to the immutable `audit_logs` table.
6. **Field-Level Encryption:** Sensitive PII (NID numbers, Birth Registration Numbers, phone numbers, banking coordinates, and medical/counseling notes) is encrypted at the application layer using AES-256-GCM before database insertion. The schema stores encrypted text as `TEXT` with associated IV and authentication tag columns or structured encrypted envelope text.
7. **Cross-Module Boundaries:** Foreign keys cross domain modules only at foundational entity boundaries (e.g., `tenant_id`, `user_id`, `student_id`). Cross-module business workflows decouple via domain events rather than deep joins.

---

## 2. Module Group 1: Core Platform, Identity & SaaS Governance

This group encompasses Module 01 (Platform Core), Module 02 (Auth & RBAC), Module 31 (Subscription Billing), and Module 32 (Support Tickets).

### 2.1 Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    tenants ||--o{ tenant_configs : has
    tenants ||--o{ feature_flags : configures
    tenants ||--o{ audit_logs : logs
    tenants ||--o{ users : contains
    tenants ||--o{ roles : defines
    users ||--o{ user_roles : assigned
    roles ||--o{ user_roles : grants
    roles ||--o{ role_permissions : has
    users ||--o{ sessions : authenticates
    tenants ||--o{ tenant_subscriptions : subscribes
    subscription_plans ||--o{ tenant_subscriptions : plans
    tenant_subscriptions ||--o{ tenant_saas_invoices : bills
    tenants ||--o{ support_tickets : files
    support_tickets ||--o{ support_ticket_messages : contains

    tenants {
        uuid id PK
        varchar name
        varchar subdomain UK
        varchar custom_domain UK
        varchar institution_type
        varchar status
        varchar plan_tier
        timestamptz created_at
    }

    users {
        uuid id PK
        uuid tenant_id FK
        varchar email
        text phone_encrypted
        text password_hash
        varchar status
        text totp_secret_encrypted
        boolean totp_enabled
    }

    audit_logs {
        uuid id PK
        uuid tenant_id FK
        uuid actor_id
        varchar action
        varchar entity_type
        uuid entity_id
        text old_value_encrypted
        text new_value_encrypted
        inet ip_address
    }
```

### 2.2 Table Definitions

#### `tenants`

- **Purpose:** Authoritative registry of all tenant organizations in the multi-tenant cluster.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `name VARCHAR(255) NOT NULL`
  - `subdomain VARCHAR(63) NOT NULL UNIQUE`
  - `custom_domain VARCHAR(255) NULL UNIQUE`
  - `institution_type VARCHAR(32) NOT NULL` (e.g., `'kg'`, `'school'`, `'madrasa'`, `'college'`, `'polytechnic'`)
  - `status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'` (`'ACTIVE'`, `'SUSPENDED'`, `'MAINTENANCE'`)
  - `plan_tier VARCHAR(32) NOT NULL DEFAULT 'BASIC'` (`'BASIC'`, `'STANDARD'`, `'PREMIUM'`)
  - `logo_storage_key VARCHAR(512) NULL`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `deleted_at TIMESTAMPTZ NULL`
- **Indexes:** `idx_tenants_subdomain` on (`subdomain`), `idx_tenants_custom_domain` on (`custom_domain`).
- **RLS & Security:** Root catalog table. Managed exclusively by Super Admins (`app_user` cannot query cross-tenant metadata).

#### `tenant_configs`

- **Purpose:** Stores versioned settings and regional/pedagogical parameters per tenant.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Dhaka'`
  - `locale VARCHAR(16) NOT NULL DEFAULT 'bn_BD'`
  - `currency_code VARCHAR(8) NOT NULL DEFAULT 'BDT'`
  - `academic_calendar_type VARCHAR(32) NOT NULL DEFAULT 'GREGORIAN'` (`'GREGORIAN'`, `'HIJRI'`, `'BANGLA'`)
  - `settings_json JSONB NOT NULL DEFAULT '{}'::jsonb`
  - `version INT NOT NULL DEFAULT 1`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** `idx_tenant_configs_tenant` on (`tenant_id`).
- **RLS & Security:** Enforces RLS by `tenant_id`.

#### `feature_flags`

- **Purpose:** Controls dynamic feature toggles and modular plan entitlements per tenant.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `module_key VARCHAR(64) NOT NULL`
  - `is_enabled BOOLEAN NOT NULL DEFAULT FALSE`
  - `quota_limits JSONB NOT NULL DEFAULT '{}'::jsonb`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** `idx_feature_flags_tenant_module` UNIQUE (`tenant_id`, `module_key`).
- **RLS & Security:** Enforces RLS by `tenant_id`.

#### `audit_logs`

- **Purpose:** Append-only, tamper-evident audit trail capturing all privileged and PII operations.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `actor_id UUID NOT NULL` (references `users(id)`)
  - `actor_role VARCHAR(64) NOT NULL`
  - `action VARCHAR(64) NOT NULL` (e.g., `'STUDENT_PII_UNMASKED'`, `'FEE_WAIVER_GRANTED'`, `'GRADE_OVERRIDDEN'`)
  - `entity_type VARCHAR(64) NOT NULL`
  - `entity_id UUID NOT NULL`
  - `old_value_encrypted TEXT NULL`
  - `new_value_encrypted TEXT NULL`
  - `ip_address INET NOT NULL`
  - `user_agent TEXT NULL`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** `idx_audit_logs_tenant_entity` on (`tenant_id`, `entity_type`, `entity_id`), `idx_audit_logs_created_at` on (`created_at`).
- **RLS & Security:** RLS enforced by `tenant_id`. Immutable table: `UPDATE` and `DELETE` grants are permanently revoked from `app_user`.

#### `users`

- **Purpose:** Central authentication identity record for staff, students, and guardians.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `email VARCHAR(255) NULL`
  - `phone_encrypted TEXT NOT NULL`
  - `phone_hash VARCHAR(64) NOT NULL` (HMAC-SHA256 for indexed search)
  - `password_hash VARCHAR(255) NOT NULL` (Argon2id)
  - `status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'` (`'ACTIVE'`, `'LOCKED'`, `'PENDING_ACTIVATION'`)
  - `totp_secret_encrypted TEXT NULL`
  - `totp_enabled BOOLEAN NOT NULL DEFAULT FALSE`
  - `last_login_at TIMESTAMPTZ NULL`
  - `failed_login_attempts INT NOT NULL DEFAULT 0`
  - `locked_until TIMESTAMPTZ NULL`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `deleted_at TIMESTAMPTZ NULL`
- **Indexes:** `idx_users_tenant_email` on (`tenant_id`, `email`), `idx_users_tenant_phone_hash` on (`tenant_id`, `phone_hash`).
- **RLS & Security:** RLS enforced by `tenant_id`. Sensitive fields encrypted at rest.

#### `roles` & `permissions` & `role_permissions` & `user_roles`

- **Purpose:** RBAC governance specifying granular operational privileges.
- **Columns in `roles`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(64) NOT NULL`, `is_system_role BOOLEAN NOT NULL DEFAULT FALSE`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ`. (Unique on `tenant_id`, `name`).
- **Columns in `permissions`:** `id VARCHAR(64) PRIMARY KEY`, `module VARCHAR(64) NOT NULL`, `action VARCHAR(64) NOT NULL`, `description TEXT`.
- **Columns in `role_permissions`:** `role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE`, `permission_id VARCHAR(64) NOT NULL REFERENCES permissions(id) ON DELETE CASCADE`, `PRIMARY KEY (role_id, permission_id)`.
- **Columns in `user_roles`:** `user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`, `role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE`, `tenant_id UUID NOT NULL`, `PRIMARY KEY (user_id, role_id)`.
- **RLS & Security:** RLS enforced by `tenant_id`.

#### `sessions`

- **Purpose:** Manages active user authentication sessions and refresh token rotation with reuse detection.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`
  - `refresh_token_hash VARCHAR(64) NOT NULL UNIQUE`
  - `user_agent TEXT NULL`
  - `ip_address INET NOT NULL`
  - `expires_at TIMESTAMPTZ NOT NULL`
  - `revoked_at TIMESTAMPTZ NULL`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** `idx_sessions_user_token` on (`user_id`, `refresh_token_hash`), `idx_sessions_expires_at` on (`expires_at`).
- **RLS & Security:** RLS enforced by `tenant_id`.

#### `subscription_plans` & `tenant_subscriptions` & `tenant_saas_invoices`

- **Purpose:** Administers commercial SaaS billing tiers, seat quotas, and platform revenue invoices.
- **Columns in `subscription_plans`:** `id UUID PK`, `name VARCHAR(64) NOT NULL`, `billing_interval VARCHAR(32) NOT NULL`, `base_price_poisha BIGINT NOT NULL`, `per_student_price_poisha BIGINT NOT NULL`, `included_sms_quota INT NOT NULL`, `storage_gb_limit INT NOT NULL`.
- **Columns in `tenant_subscriptions`:** `id UUID PK`, `tenant_id UUID NOT NULL REFERENCES tenants(id)`, `plan_id UUID NOT NULL REFERENCES subscription_plans(id)`, `start_date DATE NOT NULL`, `next_billing_date DATE NOT NULL`, `status VARCHAR(32) NOT NULL`, `created_at TIMESTAMPTZ`.
- **Columns in `tenant_saas_invoices`:** `id UUID PK`, `tenant_id UUID NOT NULL REFERENCES tenants(id)`, `invoice_number VARCHAR(64) NOT NULL UNIQUE`, `total_amount_poisha BIGINT NOT NULL`, `status VARCHAR(32) NOT NULL`, `paid_at TIMESTAMPTZ NULL`.
- **RLS & Security:** Core platform system tables.

#### `support_tickets` & `support_ticket_messages`

- **Purpose:** In-platform technical support and incident management.
- **Columns in `support_tickets`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `ticket_number VARCHAR(32) NOT NULL UNIQUE`, `submitted_by_user_id UUID NOT NULL`, `category VARCHAR(64) NOT NULL`, `priority VARCHAR(32) NOT NULL`, `subject VARCHAR(255) NOT NULL`, `description TEXT NOT NULL`, `status VARCHAR(32) NOT NULL`, `sla_due_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ`.
- **Columns in `support_ticket_messages`:** `id UUID PK`, `ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE`, `sender_user_id UUID NOT NULL`, `is_platform_staff BOOLEAN NOT NULL DEFAULT FALSE`, `message_text TEXT NOT NULL`, `attachment_file_key VARCHAR(512) NULL`, `created_at TIMESTAMPTZ`.
- **RLS & Security:** RLS enforced by `tenant_id`.

---

## 3. Module Group 2: Academic Core & Master Data

This group encompasses Module 03 (Academic Structure), Module 09 (Timetable), Module 11 (Syllabus and Lesson Plans), Module 12 (Homework), and Module 26 (LMS and Online Exams).

### 3.1 Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    academic_years ||--o{ class_levels : contains
    academic_years ||--o{ class_routines : schedules
    shifts ||--o{ sections : partitions
    class_levels ||--o{ sections : subdivides
    class_levels ||--o{ class_subject_allocations : assigns
    subjects ||--o{ class_subject_allocations : maps
    rooms ||--o{ class_routines : hosts
    time_slots ||--o{ class_routines : times
    subjects ||--o{ class_routines : teaches
    subjects ||--o{ syllabus_units : outlines
    syllabus_units ||--o{ lesson_plans : plans
    lesson_plans ||--o{ daily_lesson_logs : logs
    sections ||--o{ homework_assignments : gives
    homework_assignments ||--o{ homework_submissions : submits
    homework_submissions ||--o{ homework_evaluations : grades
    subjects ||--o{ question_banks : stores
    subjects ||--o{ online_courses : publishes
    online_courses ||--o{ online_quizzes : tests

    academic_years {
        uuid id PK
        uuid tenant_id FK
        varchar name
        date start_date
        date end_date
        boolean is_active
    }

    class_levels {
        uuid id PK
        uuid tenant_id FK
        varchar name
        int numeric_rank
        varchar stream_type
    }

    sections {
        uuid id PK
        uuid tenant_id FK
        uuid class_level_id FK
        uuid shift_id FK
        varchar name
        int capacity
        uuid class_teacher_id
    }

    subjects {
        uuid id PK
        uuid tenant_id FK
        varchar code
        varchar name_en
        varchar name_bn
        int total_credit
        bigint pass_marks
    }
```

### 3.2 Table Definitions

#### `academic_years`

- **Columns:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(64) NOT NULL` (e.g., `"2027"`), `start_date DATE NOT NULL`, `end_date DATE NOT NULL`, `is_active BOOLEAN NOT NULL DEFAULT FALSE`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ`.
- **Indexes:** `idx_academic_years_tenant` on (`tenant_id`, `is_active`).

#### `shifts`

- **Columns:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(64) NOT NULL` (Morning, Day, Evening), `start_time TIME NOT NULL`, `end_time TIME NOT NULL`, `created_at TIMESTAMPTZ`.
- **Indexes:** `idx_shifts_tenant` on (`tenant_id`).

#### `class_levels`

- **Columns:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(64) NOT NULL` (Class 6, Alim 1st Year, 4th Sem), `numeric_rank INT NOT NULL`, `stream_type VARCHAR(32) NOT NULL DEFAULT 'GENERAL'`, `created_at TIMESTAMPTZ`.
- **Indexes:** `idx_class_levels_tenant` on (`tenant_id`, `numeric_rank`).

#### `sections`

- **Columns:** `id UUID PK`, `tenant_id UUID NOT NULL`, `class_level_id UUID NOT NULL REFERENCES class_levels(id) ON DELETE CASCADE`, `shift_id UUID NOT NULL REFERENCES shifts(id)`, `name VARCHAR(64) NOT NULL` (Section A, Padma), `room_id UUID NULL`, `capacity INT NOT NULL DEFAULT 50`, `class_teacher_id UUID NULL`, `created_at TIMESTAMPTZ`.
- **Indexes:** `idx_sections_class` on (`tenant_id`, `class_level_id`).

#### `rooms`

- **Columns:** `id UUID PK`, `tenant_id UUID NOT NULL`, `room_number VARCHAR(32) NOT NULL`, `building VARCHAR(64) NOT NULL`, `room_type VARCHAR(32) NOT NULL`, `capacity INT NOT NULL`, `created_at TIMESTAMPTZ`.
- **Indexes:** `idx_rooms_tenant` on (`tenant_id`, `room_number`).

#### `subjects`

- **Columns:** `id UUID PK`, `tenant_id UUID NOT NULL`, `code VARCHAR(32) NOT NULL`, `name_en VARCHAR(128) NOT NULL`, `name_bn VARCHAR(128) NOT NULL`, `name_ar VARCHAR(128) NULL`, `subject_type VARCHAR(32) NOT NULL` (compulsory, elective, practical, 4th_subject), `theory_marks INT NOT NULL DEFAULT 100`, `mcq_marks INT NOT NULL DEFAULT 0`, `practical_marks INT NOT NULL DEFAULT 0`, `ca_marks INT NOT NULL DEFAULT 0`, `total_credit NUMERIC(4,2) NOT NULL DEFAULT 1.0`, `created_at TIMESTAMPTZ`.
- **Indexes:** `idx_subjects_tenant_code` on (`tenant_id`, `code`).

#### `class_subject_allocations`

- **Columns:** `id UUID PK`, `tenant_id UUID NOT NULL`, `class_level_id UUID NOT NULL REFERENCES class_levels(id) ON DELETE CASCADE`, `subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE`, `is_mandatory BOOLEAN NOT NULL DEFAULT TRUE`, `created_at TIMESTAMPTZ`.
- **Indexes:** UNIQUE (`tenant_id`, `class_level_id`, `subject_id`).

#### `time_slots` & `class_routines` & `teacher_substitutions`

- **Columns in `time_slots`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `shift_id UUID NOT NULL`, `name VARCHAR(32) NOT NULL`, `start_time TIME NOT NULL`, `end_time TIME NOT NULL`, `is_break BOOLEAN DEFAULT FALSE`.
- **Columns in `class_routines`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `academic_year_id UUID NOT NULL`, `section_id UUID NOT NULL REFERENCES sections(id)`, `day_of_week INT NOT NULL` (1=Sunday, 7=Saturday), `time_slot_id UUID NOT NULL REFERENCES time_slots(id)`, `subject_id UUID NOT NULL REFERENCES subjects(id)`, `teacher_id UUID NOT NULL`, `room_id UUID NULL`.
  - _Constraint:_ UNIQUE (`tenant_id`, `day_of_week`, `time_slot_id`, `teacher_id`), UNIQUE (`tenant_id`, `day_of_week`, `time_slot_id`, `room_id`).
- **Columns in `teacher_substitutions`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `routine_id UUID NOT NULL`, `substitution_date DATE NOT NULL`, `original_teacher_id UUID NOT NULL`, `substitute_teacher_id UUID NOT NULL`, `status VARCHAR(32) NOT NULL`.

#### `syllabus_units` & `lesson_plans` & `daily_lesson_logs`

- **Columns in `syllabus_units`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `subject_id UUID NOT NULL`, `term_name VARCHAR(64) NOT NULL`, `unit_number INT NOT NULL`, `title VARCHAR(255) NOT NULL`, `planned_hours INT NOT NULL`.
- **Columns in `lesson_plans`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `syllabus_unit_id UUID NOT NULL REFERENCES syllabus_units(id)`, `teacher_id UUID NOT NULL`, `planned_date DATE NOT NULL`, `objectives TEXT NOT NULL`, `status VARCHAR(32) NOT NULL`.
- **Columns in `daily_lesson_logs`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `lesson_plan_id UUID NOT NULL REFERENCES lesson_plans(id)`, `actual_date DATE NOT NULL`, `topics_covered TEXT NOT NULL`, `completion_percentage INT NOT NULL`.

#### `homework_assignments` & `homework_submissions` & `homework_evaluations`

- **Columns in `homework_assignments`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `section_id UUID NOT NULL REFERENCES sections(id)`, `subject_id UUID NOT NULL REFERENCES subjects(id)`, `teacher_id UUID NOT NULL`, `title VARCHAR(255) NOT NULL`, `description TEXT NOT NULL`, `attachment_key VARCHAR(512) NULL`, `due_date TIMESTAMPTZ NOT NULL`.
- **Columns in `homework_submissions`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `assignment_id UUID NOT NULL REFERENCES homework_assignments(id) ON DELETE CASCADE`, `student_id UUID NOT NULL`, `submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `attachment_keys_json JSONB NOT NULL DEFAULT '[]'::jsonb`, `is_late BOOLEAN NOT NULL DEFAULT FALSE`.
- **Columns in `homework_evaluations`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `submission_id UUID NOT NULL REFERENCES homework_submissions(id) ON DELETE CASCADE`, `evaluated_by_teacher_id UUID NOT NULL`, `score_awarded NUMERIC(5,2) NOT NULL`, `feedback TEXT NULL`.

#### `online_courses` & `question_banks` & `online_quizzes` & `quiz_attempts`

- **Columns in `question_banks`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `subject_id UUID NOT NULL`, `question_text TEXT NOT NULL`, `question_type VARCHAR(32) NOT NULL`, `options_json JSONB NOT NULL DEFAULT '[]'::jsonb`, `correct_answer_json JSONB NOT NULL`, `marks NUMERIC(4,2) NOT NULL`.
- **Columns in `online_quizzes`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `subject_id UUID NOT NULL`, `title VARCHAR(255) NOT NULL`, `duration_minutes INT NOT NULL`, `start_time TIMESTAMPTZ NOT NULL`, `end_time TIMESTAMPTZ NOT NULL`.
- **Columns in `quiz_attempts`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `quiz_id UUID NOT NULL REFERENCES online_quizzes(id) ON DELETE CASCADE`, `student_id UUID NOT NULL`, `score_obtained NUMERIC(5,2) NOT NULL`, `is_passed BOOLEAN NOT NULL`.

---

## 4. Module Group 3: Admissions, Student Information & Lifecycle

This group encompasses Module 04 (Admissions), Module 05 (Student Information), Module 06 (Student Lifecycle), and Module 07 (Student Welfare).

### 4.1 Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    admission_campaigns ||--o{ admission_applications : receives
    admission_applications ||--o{ application_documents : has
    admission_applications ||--o{ entrance_exam_scores : grades
    admission_applications ||--o| students : enrolls
    students ||--o{ student_enrollments : tracks
    guardians ||--o{ student_guardian_maps : links
    students ||--o{ student_guardian_maps : binds
    students ||--o{ student_addresses : locates
    students ||--o{ promotion_records : promotes
    students ||--o{ certificate_requests : requests
    certificate_requests ||--o{ departmental_clearances : clears
    students ||--o| student_health_profiles : maintains
    students ||--o{ disciplinary_incidents : incurs
    students ||--o{ counseling_sessions : attends

    students {
        uuid id PK
        uuid tenant_id FK
        uuid user_id FK
        varchar student_id_number UK
        varchar first_name_en
        varchar last_name_en
        varchar full_name_bn
        text birth_registration_number_encrypted
        date dob
        varchar status
    }

    guardians {
        uuid id PK
        uuid tenant_id FK
        uuid user_id FK
        varchar full_name_en
        text nid_number_encrypted
        text phone_encrypted
    }

    student_health_profiles {
        uuid id PK
        uuid tenant_id FK
        uuid student_id FK
        varchar blood_group
        text allergies_encrypted
        text chronic_conditions_encrypted
    }
```

### 4.2 Table Definitions

#### `admission_campaigns` & `admission_applications` & `application_documents`

- **Columns in `admission_campaigns`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `academic_year_id UUID NOT NULL`, `title VARCHAR(255) NOT NULL`, `application_fee_poisha BIGINT NOT NULL DEFAULT 0`, `is_open BOOLEAN NOT NULL DEFAULT TRUE`.
- **Columns in `admission_applications`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `campaign_id UUID NOT NULL REFERENCES admission_campaigns(id)`, `application_number VARCHAR(32) NOT NULL UNIQUE`, `applied_class_id UUID NOT NULL`, `first_name_en VARCHAR(128) NOT NULL`, `last_name_en VARCHAR(128) NOT NULL`, `full_name_bn VARCHAR(255) NOT NULL`, `birth_registration_number_encrypted TEXT NOT NULL`, `dob DATE NOT NULL`, `gender VARCHAR(16) NOT NULL`, `guardian_name VARCHAR(255) NOT NULL`, `guardian_phone_encrypted TEXT NOT NULL`, `guardian_phone_hash VARCHAR(64) NOT NULL`, `guardian_nid_encrypted TEXT NOT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED'`.
- **Columns in `application_documents`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE`, `document_type VARCHAR(64) NOT NULL`, `file_storage_key VARCHAR(512) NOT NULL`, `is_verified BOOLEAN NOT NULL DEFAULT FALSE`.
- **RLS & Security:** RLS enforced by `tenant_id`. Sensitive guardian/student fields encrypted at rest.

#### `students`

- **Purpose:** Authoritative individual student identity record.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL`
  - `student_id_number VARCHAR(64) NOT NULL` (e.g., `"SCH-2027-0104"`)
  - `admission_number VARCHAR(64) NOT NULL`
  - `admission_date DATE NOT NULL`
  - `first_name_en VARCHAR(128) NOT NULL`
  - `last_name_en VARCHAR(128) NOT NULL`
  - `full_name_bn VARCHAR(255) NOT NULL`
  - `birth_registration_number_encrypted TEXT NOT NULL`
  - `dob DATE NOT NULL`
  - `gender VARCHAR(16) NOT NULL`
  - `blood_group VARCHAR(8) NULL`
  - `religion VARCHAR(32) NULL`
  - `photo_storage_key VARCHAR(512) NULL`
  - `status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'` (`'ACTIVE'`, `'SUSPENDED'`, `'EXPELLED'`, `'TRANSFERRED'`, `'GRADUATED'`)
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `deleted_at TIMESTAMPTZ NULL`
- **Indexes:** UNIQUE (`tenant_id`, `student_id_number`), UNIQUE (`tenant_id`, `admission_number`), `idx_students_tenant_status` on (`tenant_id`, `status`), Trigram GIN index `idx_students_name_trgm` on (`first_name_en`, `last_name_en`, `full_name_bn`).
- **RLS & Security:** RLS enforced by `tenant_id`. Birth registration number encrypted at rest with AES-256-GCM.

#### `student_enrollments`

- **Purpose:** Session-specific enrollment linking student to academic year, class level, section, and roll.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE`
  - `academic_year_id UUID NOT NULL REFERENCES academic_years(id)`
  - `class_level_id UUID NOT NULL REFERENCES class_levels(id)`
  - `section_id UUID NOT NULL REFERENCES sections(id)`
  - `roll_number INT NOT NULL`
  - `stream VARCHAR(32) NOT NULL DEFAULT 'GENERAL'`
  - `is_active BOOLEAN NOT NULL DEFAULT TRUE`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** UNIQUE (`tenant_id`, `academic_year_id`, `section_id`, `roll_number`), `idx_enrollment_student` on (`tenant_id`, `student_id`).
- **RLS & Security:** RLS enforced by `tenant_id`.

#### `guardians` & `student_guardian_maps` & `student_addresses`

- **Columns in `guardians`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `user_id UUID NULL REFERENCES users(id)`, `full_name_en VARCHAR(255) NOT NULL`, `full_name_bn VARCHAR(255) NOT NULL`, `nid_number_encrypted TEXT NOT NULL`, `phone_encrypted TEXT NOT NULL`, `phone_hash VARCHAR(64) NOT NULL`, `email VARCHAR(255) NULL`, `relationship VARCHAR(32) NOT NULL`, `occupation VARCHAR(128) NULL`, `monthly_income_poisha BIGINT NULL`.
- **Columns in `student_guardian_maps`:** `student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE`, `guardian_id UUID NOT NULL REFERENCES guardians(id) ON DELETE CASCADE`, `tenant_id UUID NOT NULL`, `is_primary_contact BOOLEAN NOT NULL DEFAULT TRUE`, `is_authorized_pickup BOOLEAN NOT NULL DEFAULT TRUE`, `PRIMARY KEY (student_id, guardian_id)`.
- **Columns in `student_addresses`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE`, `address_type VARCHAR(16) NOT NULL` (PRESENT, PERMANENT), `division VARCHAR(64) NOT NULL`, `district VARCHAR(64) NOT NULL`, `upazila VARCHAR(64) NOT NULL`, `street_address TEXT NOT NULL`.
- **RLS & Security:** RLS enforced by `tenant_id`. NID and phone encrypted at rest.

#### `promotion_batches` & `promotion_records` & `certificate_requests` & `departmental_clearances`

- **Columns in `promotion_batches`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `from_year_id UUID NOT NULL`, `to_year_id UUID NOT NULL`, `executed_by_user_id UUID NOT NULL`, `execution_date TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- **Columns in `promotion_records`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `batch_id UUID NOT NULL REFERENCES promotion_batches(id) ON DELETE CASCADE`, `student_id UUID NOT NULL REFERENCES students(id)`, `previous_roll INT NOT NULL`, `new_roll INT NOT NULL`, `result_status VARCHAR(32) NOT NULL`.
- **Columns in `certificate_requests`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `type VARCHAR(32) NOT NULL` (TRANSFER_CERTIFICATE, TESTIMONIAL, CHARACTER), `serial_number VARCHAR(64) NOT NULL UNIQUE`, `verification_hash VARCHAR(64) NOT NULL UNIQUE`, `status VARCHAR(32) NOT NULL DEFAULT 'PENDING_CLEARANCE'`.
- **Columns in `departmental_clearances`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `request_id UUID NOT NULL REFERENCES certificate_requests(id) ON DELETE CASCADE`, `department VARCHAR(32) NOT NULL`, `is_cleared BOOLEAN NOT NULL DEFAULT FALSE`, `cleared_by_user_id UUID NULL`, `notes TEXT NULL`.

#### `disciplinary_incidents` & `student_health_profiles` & `counseling_sessions`

- **Columns in `disciplinary_incidents`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `incident_date DATE NOT NULL`, `severity VARCHAR(16) NOT NULL`, `description TEXT NOT NULL`, `reported_by_staff_id UUID NOT NULL`, `status VARCHAR(32) NOT NULL`.
- **Columns in `student_health_profiles`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE`, `blood_group VARCHAR(8) NULL`, `height_cm NUMERIC(5,2) NULL`, `weight_kg NUMERIC(5,2) NULL`, `allergies_encrypted TEXT NULL`, `chronic_conditions_encrypted TEXT NULL`, `emergency_medication_encrypted TEXT NULL`, `physician_name VARCHAR(128) NULL`, `physician_phone_encrypted TEXT NULL`.
- **Columns in `counseling_sessions`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `counselor_id UUID NOT NULL`, `session_date DATE NOT NULL`, `case_notes_encrypted TEXT NOT NULL`, `confidentiality_level VARCHAR(32) NOT NULL DEFAULT 'RESTRICTED'`.
- **RLS & Security:** RLS enforced by `tenant_id`. Health and counseling tables represent **Restricted Class** data: field-level encrypted with zero-trust logging.

---

## 5. Module Group 4: Attendance, Examination & Intelligence

This group encompasses Module 08 (Attendance), Module 10 (Exams and Results), Module 27 (AI Features), and Module 28 (Reporting and Government Reports).

### 5.1 Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    students ||--o{ daily_attendance : logs
    students ||--o{ period_attendance : marks
    students ||--o{ student_mark_entries : earns
    exam_terms ||--o{ exam_schedules : schedules
    grading_schemes ||--o{ grading_scale_details : defines
    exam_schedules ||--o{ student_mark_entries : records
    exam_terms ||--o{ exam_result_summaries : compiles
    students ||--o{ exam_result_summaries : summarizes
    students ||--o{ ai_risk_assessments : evaluates

    daily_attendance {
        uuid id PK
        uuid tenant_id FK
        uuid student_id FK
        date attendance_date
        varchar status
        time check_in_time
        varchar source
    }

    student_mark_entries {
        uuid id PK
        uuid tenant_id FK
        uuid exam_schedule_id FK
        uuid student_id FK
        numeric theory_marks
        numeric mcq_marks
        numeric practical_marks
        numeric ca_marks
        numeric total_marks
        boolean is_absent
        boolean is_locked
    }

    exam_result_summaries {
        uuid id PK
        uuid tenant_id FK
        uuid exam_term_id FK
        uuid student_id FK
        numeric total_obtained_marks
        numeric cgpa
        varchar final_letter_grade
        int section_rank
        boolean has_failed
    }
```

### 5.2 Table Definitions

#### `daily_attendance`

- **Purpose:** High-throughput daily attendance records per student.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE`
  - `academic_year_id UUID NOT NULL REFERENCES academic_years(id)`
  - `attendance_date DATE NOT NULL`
  - `status VARCHAR(16) NOT NULL` (`'PRESENT'`, `'LATE'`, `'ABSENT'`, `'HALF_DAY'`, `'EXCUSED'`)
  - `check_in_time TIME NULL`
  - `check_out_time TIME NULL`
  - `source VARCHAR(32) NOT NULL DEFAULT 'MANUAL_WEB'` (`'MANUAL_WEB'`, `'MANUAL_PWA'`, `'RFID_GATE'`, `'BIOMETRIC'`)
  - `recorded_by_user_id UUID NULL`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** UNIQUE (`tenant_id`, `student_id`, `attendance_date`), `idx_daily_attendance_date_status` on (`tenant_id`, `attendance_date`, `status`). Partitioned by range on `attendance_date`.
- **RLS & Security:** RLS enforced by `tenant_id`.

#### `period_attendance` & `student_leave_applications` & `staff_attendance`

- **Columns in `period_attendance`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `routine_id UUID NOT NULL REFERENCES class_routines(id)`, `attendance_date DATE NOT NULL`, `status VARCHAR(16) NOT NULL`, `marked_by_teacher_id UUID NOT NULL`.
- **Columns in `student_leave_applications`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `start_date DATE NOT NULL`, `end_date DATE NOT NULL`, `reason TEXT NOT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'PENDING'`, `actioned_by_user_id UUID NULL`.
- **Columns in `staff_attendance`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `employee_id UUID NOT NULL`, `attendance_date DATE NOT NULL`, `status VARCHAR(16) NOT NULL`, `check_in_time TIME NULL`, `check_out_time TIME NULL`, `overtime_minutes INT DEFAULT 0`.
- **Indexes:** `idx_period_att_search` on (`tenant_id`, `attendance_date`, `routine_id`).

#### `exam_terms` & `grading_schemes` & `grading_scale_details` & `exam_schedules`

- **Columns in `exam_terms`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `academic_year_id UUID NOT NULL`, `title VARCHAR(128) NOT NULL` (Half-Yearly, Pre-Test, Final), `start_date DATE NOT NULL`, `end_date DATE NOT NULL`, `is_published BOOLEAN NOT NULL DEFAULT FALSE`.
- **Columns in `grading_schemes`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(64) NOT NULL` (e.g., "Bangladesh National GPA 5.0", "BTEB GPA 4.0"), `is_default BOOLEAN NOT NULL DEFAULT TRUE`.
- **Columns in `grading_scale_details`:** `id UUID PK`, `grading_scheme_id UUID NOT NULL REFERENCES grading_schemes(id) ON DELETE CASCADE`, `letter_grade VARCHAR(8) NOT NULL` (A+, A, A-, B, C, D, F), `grade_point NUMERIC(3,2) NOT NULL`, `min_percentage NUMERIC(5,2) NOT NULL`, `max_percentage NUMERIC(5,2) NOT NULL`, `remarks VARCHAR(64) NULL`.
- **Columns in `exam_schedules`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `exam_term_id UUID NOT NULL REFERENCES exam_terms(id) ON DELETE CASCADE`, `class_level_id UUID NOT NULL REFERENCES class_levels(id)`, `subject_id UUID NOT NULL REFERENCES subjects(id)`, `exam_date DATE NOT NULL`, `start_time TIME NOT NULL`, `end_time TIME NOT NULL`, `max_theory NUMERIC(5,2) NOT NULL DEFAULT 100`, `max_mcq NUMERIC(5,2) NOT NULL DEFAULT 0`, `max_practical NUMERIC(5,2) NOT NULL DEFAULT 0`, `max_ca NUMERIC(5,2) NOT NULL DEFAULT 0`, `pass_mark NUMERIC(5,2) NOT NULL DEFAULT 33`.

#### `student_mark_entries`

- **Purpose:** Component-level marks awarded to students for examination routines.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `exam_schedule_id UUID NOT NULL REFERENCES exam_schedules(id) ON DELETE CASCADE`
  - `student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE`
  - `theory_marks NUMERIC(5,2) NOT NULL DEFAULT 0`
  - `mcq_marks NUMERIC(5,2) NOT NULL DEFAULT 0`
  - `practical_marks NUMERIC(5,2) NOT NULL DEFAULT 0`
  - `ca_marks NUMERIC(5,2) NOT NULL DEFAULT 0`
  - `total_marks NUMERIC(5,2) NOT NULL DEFAULT 0`
  - `letter_grade VARCHAR(8) NOT NULL`
  - `grade_point NUMERIC(3,2) NOT NULL`
  - `is_absent BOOLEAN NOT NULL DEFAULT FALSE`
  - `evaluated_by_teacher_id UUID NOT NULL`
  - `is_locked BOOLEAN NOT NULL DEFAULT FALSE`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** UNIQUE (`tenant_id`, `exam_schedule_id`, `student_id`), `idx_marks_student` on (`tenant_id`, `student_id`).
- **RLS & Security:** RLS enforced by `tenant_id`. Locking marks prevents updates without principal moderation.

#### `exam_result_summaries`

- **Purpose:** Consolidated term results, CGPA tabulations, and merit ranks.
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `exam_term_id UUID NOT NULL REFERENCES exam_terms(id) ON DELETE CASCADE`
  - `student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE`
  - `total_obtained_marks NUMERIC(6,2) NOT NULL`
  - `cgpa NUMERIC(3,2) NOT NULL`
  - `final_letter_grade VARCHAR(8) NOT NULL`
  - `section_rank INT NOT NULL`
  - `class_rank INT NOT NULL`
  - `has_failed BOOLEAN NOT NULL DEFAULT FALSE`
  - `failing_subjects_count INT NOT NULL DEFAULT 0`
  - `class_teacher_remarks TEXT NULL`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** UNIQUE (`tenant_id`, `exam_term_id`, `student_id`), `idx_results_ranking` on (`tenant_id`, `exam_term_id`, `class_rank`).
- **RLS & Security:** RLS enforced by `tenant_id`.

#### `ai_risk_assessments` & `ai_remark_drafts` & `executive_kpi_snapshots`

- **Columns in `ai_risk_assessments`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `risk_score NUMERIC(4,3) NOT NULL` (0.000 to 1.000), `risk_factors_json JSONB NOT NULL`, `recommended_interventions_json JSONB NOT NULL`, `assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- **Columns in `ai_remark_drafts`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `exam_term_id UUID NOT NULL`, `generated_remark_bn TEXT NOT NULL`, `is_accepted BOOLEAN NOT NULL DEFAULT FALSE`.
- **Columns in `executive_kpi_snapshots`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `snapshot_date DATE NOT NULL`, `total_enrolled_students INT NOT NULL`, `attendance_rate NUMERIC(5,2) NOT NULL`, `fee_collection_mtd_poisha BIGINT NOT NULL`, `fee_arrears_poisha BIGINT NOT NULL`, `created_at TIMESTAMPTZ`.

---

## 6. Module Group 5: Finance, Accounting & Payroll

This group encompasses Module 13 (Fees and Finance), Module 14 (Full Accounting), and Module 15 (Payroll).

### 6.1 Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    account_heads ||--o{ fee_heads : maps_to
    fee_structures ||--o{ fee_structure_items : contains
    fee_heads ||--o{ fee_structure_items : defines
    students ||--o{ student_fee_invoices : billed
    student_fee_invoices ||--o{ invoice_items : itemizes
    student_fee_invoices ||--o{ fee_payment_transactions : settles
    account_heads ||--o{ journal_voucher_items : entries
    journal_vouchers ||--o{ journal_voucher_items : balances
    fee_payment_transactions ||--o| journal_vouchers : posts_to
    employees ||--o{ payslips : receives
    payroll_runs ||--o{ payslips : compiles
    payroll_runs ||--o| journal_vouchers : expenses

    student_fee_invoices {
        uuid id PK
        uuid tenant_id FK
        varchar invoice_number UK
        uuid student_id FK
        int month
        date due_date
        bigint total_payable_poisha
        bigint paid_amount_poisha
        varchar status
    }

    journal_vouchers {
        uuid id PK
        uuid tenant_id FK
        varchar voucher_number UK
        date voucher_date
        varchar voucher_type
        varchar status
    }

    journal_voucher_items {
        uuid id PK
        uuid voucher_id FK
        uuid account_head_id FK
        bigint debit_poisha
        bigint credit_poisha
    }
```

### 6.2 Table Definitions

#### `fee_heads` & `fee_structures` & `fee_structure_items`

- **Columns in `fee_heads`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(128) NOT NULL` (Tuition, Annual Session Fee, Lab Fee, Sports Fee), `code VARCHAR(32) NOT NULL`, `is_recurring BOOLEAN NOT NULL DEFAULT TRUE`, `account_head_id UUID NOT NULL` (links to Chart of Accounts), `created_at TIMESTAMPTZ`.
- **Columns in `fee_structures`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `academic_year_id UUID NOT NULL`, `class_level_id UUID NOT NULL`, `name VARCHAR(128) NOT NULL`, `total_amount_poisha BIGINT NOT NULL`.
- **Columns in `fee_structure_items`:** `id UUID PK`, `fee_structure_id UUID NOT NULL REFERENCES fee_structures(id) ON DELETE CASCADE`, `fee_head_id UUID NOT NULL REFERENCES fee_heads(id)`, `amount_poisha BIGINT NOT NULL`.
- **RLS & Security:** RLS enforced by `tenant_id`.

#### `student_fee_invoices` & `invoice_items`

- **Purpose:** Authoritative monthly student billing statements.
- **Columns in `student_fee_invoices`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `invoice_number VARCHAR(64) NOT NULL UNIQUE` (e.g., `"INV-2027-04-10294"`)
  - `student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE`
  - `academic_year_id UUID NOT NULL REFERENCES academic_years(id)`
  - `month INT NOT NULL` (1 to 12)
  - `due_date DATE NOT NULL`
  - `subtotal_poisha BIGINT NOT NULL`
  - `discount_poisha BIGINT NOT NULL DEFAULT 0`
  - `fine_poisha BIGINT NOT NULL DEFAULT 0`
  - `total_payable_poisha BIGINT NOT NULL`
  - `paid_amount_poisha BIGINT NOT NULL DEFAULT 0`
  - `status VARCHAR(32) NOT NULL DEFAULT 'UNPAID'` (`'UNPAID'`, `'PARTIALLY_PAID'`, `'PAID'`, `'OVERDUE'`, `'WAIVED'`)
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Columns in `invoice_items`:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `invoice_id UUID NOT NULL REFERENCES student_fee_invoices(id) ON DELETE CASCADE`
  - `fee_head_id UUID NOT NULL REFERENCES fee_heads(id)`
  - `amount_poisha BIGINT NOT NULL`
- **Indexes:** `idx_invoices_student_month` on (`tenant_id`, `student_id`, `academic_year_id`, `month`), `idx_invoices_status` on (`tenant_id`, `status`).
- **RLS & Security:** RLS enforced by `tenant_id`. Currency strictly in 64-bit integer Poisha.

#### `fee_payment_transactions`

- **Purpose:** Immutable payment records settled via cash counter or mobile financial services (bKash/Nagad).
- **Columns:**
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`
  - `invoice_id UUID NOT NULL REFERENCES student_fee_invoices(id) ON DELETE CASCADE`
  - `receipt_number VARCHAR(64) NOT NULL UNIQUE`
  - `payment_date TIMESTAMPTZ NOT NULL DEFAULT NOW()`
  - `amount_paid_poisha BIGINT NOT NULL`
  - `payment_method VARCHAR(32) NOT NULL` (`'CASH'`, `'BKASH'`, `'NAGAD'`, `'ROCKET'`, `'BANK_TRANSFER'`)
  - `gateway_transaction_id VARCHAR(128) NULL`
  - `collected_by_user_id UUID NOT NULL`
  - `is_reconciled BOOLEAN NOT NULL DEFAULT FALSE`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** UNIQUE (`tenant_id`, `gateway_transaction_id`), `idx_payments_invoice` on (`tenant_id`, `invoice_id`).
- **RLS & Security:** RLS enforced by `tenant_id`. Unique gateway transaction ID guarantees payment webhook idempotency.

#### `account_heads` & `journal_vouchers` & `journal_voucher_items`

- **Purpose:** IFRS-compliant double-entry general ledger.
- **Columns in `account_heads`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `account_code VARCHAR(32) NOT NULL`, `name VARCHAR(128) NOT NULL`, `type VARCHAR(32) NOT NULL` (ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE), `parent_id UUID NULL REFERENCES account_heads(id)`. (UNIQUE on `tenant_id`, `account_code`).
- **Columns in `journal_vouchers`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `voucher_number VARCHAR(64) NOT NULL UNIQUE`, `voucher_date DATE NOT NULL`, `voucher_type VARCHAR(32) NOT NULL` (RECEIPT, PAYMENT, JOURNAL, CONTRA), `narration TEXT NOT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'POSTED'`, `created_by_user_id UUID NOT NULL`, `approved_by_user_id UUID NULL`, `created_at TIMESTAMPTZ`.
- **Columns in `journal_voucher_items`:** `id UUID PK`, `voucher_id UUID NOT NULL REFERENCES journal_vouchers(id) ON DELETE CASCADE`, `account_head_id UUID NOT NULL REFERENCES account_heads(id)`, `debit_poisha BIGINT NOT NULL DEFAULT 0`, `credit_poisha BIGINT NOT NULL DEFAULT 0`, `particulars VARCHAR(255) NULL`.
- **Indexes:** `idx_jv_items_voucher` on (`voucher_id`), `idx_jv_items_head` on (`account_head_id`).
- **RLS & Security:** RLS enforced by `tenant_id`. Every posted voucher requires: `SUM(debit_poisha) = SUM(credit_poisha)`.

#### `salary_structures` & `payroll_runs` & `payslips`

- **Columns in `salary_structures`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(128) NOT NULL`, `basic_salary_poisha BIGINT NOT NULL`, `house_rent_poisha BIGINT NOT NULL`, `medical_poisha BIGINT NOT NULL`, `conveyance_poisha BIGINT NOT NULL`.
- **Columns in `payroll_runs`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `month INT NOT NULL`, `year INT NOT NULL`, `total_gross_poisha BIGINT NOT NULL`, `total_net_poisha BIGINT NOT NULL`, `status VARCHAR(32) NOT NULL`, `processed_by_user_id UUID NOT NULL`.
- **Columns in `payslips`:** `id UUID PK`, `payroll_run_id UUID NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE`, `employee_id UUID NOT NULL`, `gross_poisha BIGINT NOT NULL`, `deductions_poisha BIGINT NOT NULL`, `net_poisha BIGINT NOT NULL`, `payment_status VARCHAR(32) NOT NULL DEFAULT 'UNPAID'`.
- **RLS & Security:** RLS enforced by `tenant_id`. Employee bank accounts encrypted at rest.

---

## 7. Module Group 6: HR, Facilities & Campus Logistics

This group encompasses Module 16 (HR), Module 17 (Library), Module 18 (Transport and GPS), Module 19 (Hostel), Module 20 (Canteen POS), Module 21 (Inventory), and Module 22 (Assets and Maintenance).

### 7.1 Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    employees ||--o{ staff_leave_requests : submits
    employees ||--o{ employee_leave_balances : holds
    book_titles ||--o{ book_copies : catalogs
    book_copies ||--o{ book_circulations : lends
    vehicles ||--o{ vehicle_assignments : assigns
    transport_routes ||--o{ route_stops : contains
    transport_routes ||--o{ student_transport_enrollments : boards
    hostel_buildings ||--o{ hostel_rooms : contains
    hostel_rooms ||--o{ hostel_beds : has
    hostel_beds ||--o{ hostel_allotments : occupies
    students ||--o| student_wallets : balances
    canteen_items ||--o{ canteen_order_items : purchases
    canteen_orders ||--o{ canteen_order_items : contains
    inventory_suppliers ||--o{ purchase_orders : supplies
    inventory_items ||--o{ stock_consumptions : consumes
    fixed_assets ||--o{ maintenance_work_orders : repairs

    employees {
        uuid id PK
        uuid tenant_id FK
        uuid user_id FK
        varchar employee_code UK
        varchar designation
        text nid_encrypted
        text phone_encrypted
    }

    vehicles {
        uuid id PK
        uuid tenant_id FK
        varchar registration_number UK
        int capacity
        varchar tracker_imei
    }

    book_copies {
        uuid id PK
        uuid tenant_id FK
        uuid book_title_id FK
        varchar accession_number UK
        varchar status
    }
```

### 7.2 Table Definitions

#### `employees` & `employee_leave_balances` & `staff_leave_requests`

- **Columns in `employees`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `user_id UUID NOT NULL REFERENCES users(id)`, `employee_code VARCHAR(32) NOT NULL`, `designation VARCHAR(64) NOT NULL`, `department VARCHAR(64) NOT NULL`, `employment_type VARCHAR(32) NOT NULL` (PERMANENT, CONTRACTUAL, MPO_ENLISTED), `mpo_index_number VARCHAR(64) NULL`, `joining_date DATE NOT NULL`, `nid_encrypted TEXT NOT NULL`, `phone_encrypted TEXT NOT NULL`, `phone_hash VARCHAR(64) NOT NULL`.
- **Columns in `employee_leave_balances`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `employee_id UUID NOT NULL REFERENCES employees(id)`, `leave_type_id UUID NOT NULL`, `year INT NOT NULL`, `entitled_days INT NOT NULL`, `used_days INT NOT NULL DEFAULT 0`.
- **Columns in `staff_leave_requests`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `employee_id UUID NOT NULL REFERENCES employees(id)`, `leave_type_id UUID NOT NULL`, `start_date DATE NOT NULL`, `end_date DATE NOT NULL`, `reason TEXT NOT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'PENDING'`.
- **RLS & Security:** RLS enforced by `tenant_id`. Employee NID and phone encrypted at rest.

#### `book_titles` & `book_copies` & `book_circulations`

- **Columns in `book_titles`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `isbn VARCHAR(32) NULL`, `title VARCHAR(255) NOT NULL`, `author VARCHAR(255) NOT NULL`, `publisher VARCHAR(128) NULL`, `ddc_code VARCHAR(32) NULL`, `language VARCHAR(16) NOT NULL DEFAULT 'bn'`.
- **Columns in `book_copies`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `book_title_id UUID NOT NULL REFERENCES book_titles(id) ON DELETE CASCADE`, `accession_number VARCHAR(64) NOT NULL`, `shelf_location VARCHAR(64) NOT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE'`. (UNIQUE on `tenant_id`, `accession_number`).
- **Columns in `book_circulations`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `book_copy_id UUID NOT NULL REFERENCES book_copies(id)`, `member_user_id UUID NOT NULL`, `issue_date DATE NOT NULL`, `due_date DATE NOT NULL`, `return_date DATE NULL`, `overdue_fine_poisha BIGINT NOT NULL DEFAULT 0`.
- **RLS & Security:** RLS enforced by `tenant_id`.

#### `vehicles` & `transport_routes` & `route_stops` & `student_transport_enrollments`

- **Columns in `vehicles`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `registration_number VARCHAR(64) NOT NULL`, `capacity INT NOT NULL`, `tracker_imei VARCHAR(64) NULL`. (UNIQUE on `tenant_id`, `registration_number`).
- **Columns in `transport_routes`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `route_name VARCHAR(128) NOT NULL`, `monthly_fee_poisha BIGINT NOT NULL`.
- **Columns in `route_stops`:** `id UUID PK`, `route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE`, `stop_name VARCHAR(128) NOT NULL`, `sequence_order INT NOT NULL`, `pickup_time TIME NOT NULL`, `drop_time TIME NOT NULL`, `latitude NUMERIC(9,6) NOT NULL`, `longitude NUMERIC(9,6) NOT NULL`.
- **Columns in `student_transport_enrollments`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `route_id UUID NOT NULL REFERENCES transport_routes(id)`, `route_stop_id UUID NOT NULL REFERENCES route_stops(id)`, `is_active BOOLEAN NOT NULL DEFAULT TRUE`.

#### `hostel_buildings` & `hostel_rooms` & `hostel_beds` & `hostel_allotments` & `hostel_gate_passes`

- **Columns in `hostel_buildings`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(128) NOT NULL`, `gender VARCHAR(16) NOT NULL`, `warden_id UUID NOT NULL`.
- **Columns in `hostel_rooms`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `building_id UUID NOT NULL REFERENCES hostel_buildings(id) ON DELETE CASCADE`, `room_number VARCHAR(32) NOT NULL`, `capacity INT NOT NULL`, `monthly_rent_poisha BIGINT NOT NULL`.
- **Columns in `hostel_beds`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `room_id UUID NOT NULL REFERENCES hostel_rooms(id) ON DELETE CASCADE`, `bed_label VARCHAR(32) NOT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE'`.
- **Columns in `hostel_allotments`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `bed_id UUID NOT NULL REFERENCES hostel_beds(id)`, `allotment_date DATE NOT NULL`, `vacating_date DATE NULL`.
- **Columns in `hostel_gate_passes`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `leave_time TIMESTAMPTZ NOT NULL`, `expected_return_time TIMESTAMPTZ NOT NULL`, `actual_return_time TIMESTAMPTZ NULL`, `status VARCHAR(32) NOT NULL`.

#### `canteen_items` & `student_wallets` & `canteen_orders` & `canteen_order_items`

- **Columns in `canteen_items`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(128) NOT NULL`, `selling_price_poisha BIGINT NOT NULL`, `current_stock INT NOT NULL DEFAULT 0`.
- **Columns in `student_wallets`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL UNIQUE REFERENCES students(id)`, `current_balance_poisha BIGINT NOT NULL DEFAULT 0`, `daily_spending_limit_poisha BIGINT NOT NULL DEFAULT 20000`, `is_locked BOOLEAN NOT NULL DEFAULT FALSE`.
- **Columns in `canteen_orders`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `order_number VARCHAR(64) NOT NULL UNIQUE`, `student_id UUID NOT NULL REFERENCES students(id)`, `total_amount_poisha BIGINT NOT NULL`, `payment_method VARCHAR(32) NOT NULL` (WALLET_RFID, CASH), `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- **Columns in `canteen_order_items`:** `id UUID PK`, `order_id UUID NOT NULL REFERENCES canteen_orders(id) ON DELETE CASCADE`, `canteen_item_id UUID NOT NULL REFERENCES canteen_items(id)`, `quantity INT NOT NULL`, `unit_price_poisha BIGINT NOT NULL`.

#### `inventory_items` & `purchase_orders` & `stock_consumptions` & `fixed_assets` & `maintenance_work_orders`

- **Columns in `inventory_items`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(128) NOT NULL`, `unit VARCHAR(32) NOT NULL`, `current_quantity NUMERIC(10,2) NOT NULL DEFAULT 0`, `min_threshold NUMERIC(10,2) NOT NULL DEFAULT 10`.
- **Columns in `purchase_orders`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `po_number VARCHAR(64) NOT NULL UNIQUE`, `supplier_name VARCHAR(128) NOT NULL`, `total_cost_poisha BIGINT NOT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'ORDERED'`.
- **Columns in `fixed_assets`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `asset_tag VARCHAR(64) NOT NULL UNIQUE`, `name VARCHAR(128) NOT NULL`, `purchase_cost_poisha BIGINT NOT NULL`, `room_id UUID NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'`.
- **Columns in `maintenance_work_orders`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `asset_id UUID NOT NULL REFERENCES fixed_assets(id)`, `issue_description TEXT NOT NULL`, `repair_cost_poisha BIGINT NOT NULL DEFAULT 0`, `status VARCHAR(32) NOT NULL DEFAULT 'OPEN'`.

---

## 8. Module Group 7: Communications, Hardware & Integrations

This group encompasses Module 23 (Communication), Module 24 (Visitor Management), Module 25 (Device Integration), Module 29 (Multi-branch), Module 30 (Website CMS), Module 33 (Data Migration), and Module 34 (Public API and Webhooks).

### 8.1 Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    tenants ||--o{ notices : broadcasts
    tenants ||--o{ sms_dispatch_logs : dispatches
    tenants ||--o{ guardian_complaints : receives
    tenants ||--o{ iot_devices : connects
    iot_devices ||--o{ raw_punch_logs : streams
    tenants ||--o{ visitors : registers
    visitors ||--o{ visitor_passes : issues
    tenants ||--o{ branches : operates
    tenants ||--o{ cms_pages : hosts
    tenants ||--o{ data_migration_jobs : migrates
    tenants ||--o{ api_keys : authorizes
    tenants ||--o{ webhook_endpoints : triggers

    notices {
        uuid id PK
        uuid tenant_id FK
        varchar title
        text content_rich_text
        date publish_date
        varchar target_audience
    }

    raw_punch_logs {
        uuid id PK
        uuid tenant_id FK
        uuid device_id FK
        varchar card_rfid
        timestamptz punch_timestamp
        boolean is_processed
    }

    webhook_endpoints {
        uuid id PK
        uuid tenant_id FK
        varchar target_url
        text signing_secret_encrypted
        jsonb subscribed_events
    }
```

### 8.2 Table Definitions

#### `notices` & `sms_dispatch_logs` & `guardian_complaints`

- **Columns in `notices`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `title VARCHAR(255) NOT NULL`, `content_rich_text TEXT NOT NULL`, `publish_date DATE NOT NULL`, `expiry_date DATE NULL`, `target_audience VARCHAR(32) NOT NULL DEFAULT 'ALL'`, `attachment_storage_key VARCHAR(512) NULL`, `is_published BOOLEAN NOT NULL DEFAULT TRUE`.
- **Columns in `sms_dispatch_logs`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `recipient_phone_encrypted TEXT NOT NULL`, `recipient_phone_hash VARCHAR(64) NOT NULL`, `message_text_unicode TEXT NOT NULL`, `sms_parts_count INT NOT NULL DEFAULT 1`, `cost_poisha BIGINT NOT NULL`, `gateway_provider VARCHAR(64) NOT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'SENT'`, `sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- **Columns in `guardian_complaints`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `guardian_id UUID NOT NULL REFERENCES guardians(id)`, `category VARCHAR(64) NOT NULL`, `subject VARCHAR(255) NOT NULL`, `description TEXT NOT NULL`, `assigned_to_user_id UUID NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED'`.
- **RLS & Security:** RLS enforced by `tenant_id`. Phone numbers encrypted at rest.

#### `iot_devices` & `raw_punch_logs`

- **Columns in `iot_devices`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `device_serial_number VARCHAR(128) NOT NULL UNIQUE`, `device_model VARCHAR(64) NOT NULL`, `location_label VARCHAR(128) NOT NULL`, `device_type VARCHAR(32) NOT NULL` (FINGERPRINT, FACIAL, RFID_TURNSTILE), `last_heartbeat_at TIMESTAMPTZ NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'ONLINE'`.
- **Columns in `raw_punch_logs`:** `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE`, `device_id UUID NOT NULL REFERENCES iot_devices(id)`, `card_rfid VARCHAR(64) NOT NULL`, `punch_timestamp TIMESTAMPTZ NOT NULL`, `punch_state VARCHAR(16) NOT NULL DEFAULT 'CHECK_IN'`, `is_processed BOOLEAN NOT NULL DEFAULT FALSE`, `processed_at TIMESTAMPTZ NULL`.
  - _Constraint:_ UNIQUE (`tenant_id`, `device_id`, `card_rfid`, `punch_timestamp`). Partitioned monthly.

#### `visitors` & `visitor_passes`

- **Columns in `visitors`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `full_name VARCHAR(128) NOT NULL`, `phone_encrypted TEXT NOT NULL`, `nid_encrypted TEXT NOT NULL`, `photo_storage_key VARCHAR(512) NULL`, `is_blacklisted BOOLEAN NOT NULL DEFAULT FALSE`.
- **Columns in `visitor_passes`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `visitor_id UUID NOT NULL REFERENCES visitors(id)`, `pass_number VARCHAR(64) NOT NULL UNIQUE`, `host_employee_id UUID NOT NULL REFERENCES employees(id)`, `purpose VARCHAR(255) NOT NULL`, `entry_time TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `exit_time TIMESTAMPTZ NULL`.

#### `branches` & `inter_branch_transfers`

- **Columns in `branches`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `name VARCHAR(128) NOT NULL`, `branch_code VARCHAR(32) NOT NULL UNIQUE`, `address TEXT NOT NULL`, `principal_in_charge_id UUID NULL`, `is_main_branch BOOLEAN NOT NULL DEFAULT FALSE`.
- **Columns in `inter_branch_transfers`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `student_id UUID NOT NULL REFERENCES students(id)`, `source_branch_id UUID NOT NULL REFERENCES branches(id)`, `target_branch_id UUID NOT NULL REFERENCES branches(id)`, `transfer_date DATE NOT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'COMPLETED'`.

#### `cms_pages` & `cms_notices` & `data_migration_jobs`

- **Columns in `cms_pages`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `slug VARCHAR(128) NOT NULL`, `title VARCHAR(255) NOT NULL`, `content_json JSONB NOT NULL DEFAULT '{}'::jsonb`, `is_published BOOLEAN NOT NULL DEFAULT TRUE`. (UNIQUE on `tenant_id`, `slug`).
- **Columns in `data_migration_jobs`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `job_type VARCHAR(64) NOT NULL`, `file_storage_key VARCHAR(512) NOT NULL`, `total_rows INT NOT NULL DEFAULT 0`, `processed_rows INT NOT NULL DEFAULT 0`, `error_rows_count INT NOT NULL DEFAULT 0`, `status VARCHAR(32) NOT NULL DEFAULT 'UPLOADED'`.

#### `api_keys` & `webhook_endpoints` & `webhook_delivery_logs`

- **Columns in `api_keys`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `key_name VARCHAR(64) NOT NULL`, `key_hash VARCHAR(255) NOT NULL UNIQUE` (Argon2id), `scopes_json JSONB NOT NULL DEFAULT '[]'::jsonb`, `ip_allowlist_json JSONB NULL`, `last_used_at TIMESTAMPTZ NULL`, `expires_at TIMESTAMPTZ NULL`, `is_revoked BOOLEAN NOT NULL DEFAULT FALSE`.
- **Columns in `webhook_endpoints`:** `id UUID PK`, `tenant_id UUID NOT NULL`, `target_url VARCHAR(512) NOT NULL`, `signing_secret_encrypted TEXT NOT NULL`, `subscribed_events_json JSONB NOT NULL DEFAULT '[]'::jsonb`, `is_active BOOLEAN NOT NULL DEFAULT TRUE`.
- **Columns in `webhook_delivery_logs`:** `id UUID PK`, `webhook_endpoint_id UUID NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE`, `event_type VARCHAR(64) NOT NULL`, `payload_json JSONB NOT NULL`, `response_status_code INT NULL`, `status VARCHAR(32) NOT NULL DEFAULT 'DELIVERED'`, `dispatched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

---

## 9. Explicit Data Model Assumptions

1. **Database Platform:** PostgreSQL 16+ is assumed with `gen_random_uuid()`, `pg_trgm`, and native table partitioning enabled.
2. **Encryption Key Hierarchy:** Application-level encryption utilizes AES-256-GCM. The encryption key is injected via secure environment variables (`APP_ENCRYPTION_KEY`) and supports versioned rotation without altering table definitions.
3. **Partition Pruning:** Massive tables (`daily_attendance`, `student_mark_entries`, `raw_punch_logs`, `audit_logs`) require queries to include partitioning filter keys (`attendance_date`, `created_at`) to enable PostgreSQL partition pruning.
4. **Idempotent Migration Scripts:** All table definitions and indexes must be deployed using idempotent DDL (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`) running under the privileged `migration_user` role.
