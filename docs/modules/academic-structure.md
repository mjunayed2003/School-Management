# Academic Structure Module (`backend/src/modules/academic-structure`)

## 1. Overview

The **Academic Structure** module provides the multi-tenant curriculum, calendar, and structural backbone for the Smart Campus Management Platform. It models and organizes academic years, terms, class/grade levels, shifts, departments, subject groups, subjects, level-to-subject mappings, sections, and teacher assignments.

In accordance with `AGENTS.md`:

- **All database queries strictly execute through `TenantDb.run()`**, wrapped in PostgreSQL transactions with session-local `set_config('app.tenant_id', ...)` isolation.
- **Tenant isolation is enforced and forced at the database layer** via Row-Level Security (`ENABLE` and `FORCE ROW LEVEL SECURITY`) on all 10 tables, with composite unique keys `(tenant_id, id)` and composite foreign keys preventing any cross-tenant data leakage.
- **Zero hardcoded institution-type if-else statements**: Institution-specific behavior and initial structures originate entirely from declarative, data-driven templates (JSON) that are previewable, idempotently applicable, audited, and completely editable post-onboarding.
- **Bangla and Arabic are first-class**: Full Unicode NFC normalization (`normalize('NFC')`) is applied at the input layer, with UTF-8 storage supporting multilingual names (e.g., Arabic names for madrasa subjects like `القرآن المجيد والتجويد` and Bangla level names like `১ম শ্রেণি`).

---

## 2. Entities & Database Schema

All entities reside in tenant-scoped PostgreSQL tables with composite foreign keys:

| Table Name                 | Description                                                                      | Key Constraints & Indexes                                                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `academic_years`           | Academic sessions (e.g. 2026). Status: `PLANNED`, `ACTIVE`, `CLOSED`.            | **Partial unique index**: Strictly only **ONE** active year per tenant (`WHERE status = 'ACTIVE' AND deleted_at IS NULL`). Composite unique `(tenant_id, name)`.   |
| `terms`                    | Sub-periods (Semesters, Trimesters, Quarters) belonging to an academic year.     | Composite FK `(tenant_id, academic_year_id) -> academic_years(tenant_id, id)`. Unique `(tenant_id, academic_year_id, name)`.                                       |
| `levels`                   | Ordered grade/class/semester levels (Play, Class 1-10, HSC 11-12, Semester 1-8). | Unique `(tenant_id, code)`. Ordered by `order_index`.                                                                                                              |
| `shifts`                   | School shifts (Morning, Day, Evening).                                           | Unique `(tenant_id, name)`. Validated 24-hr `HH:mm` format.                                                                                                        |
| `departments`              | Academic departments (Science, Arts, Civil, Computer Technology).                | Unique `(tenant_id, code)`.                                                                                                                                        |
| `subject_groups`           | Streams/groups (Science, Business Studies, Humanities).                          | Unique `(tenant_id, code)`.                                                                                                                                        |
| `subjects`                 | Course offerings (`THEORY`, `PRACTICAL`, `BOTH`).                                | Unique `(tenant_id, code)`. Supports `name_bn`, `name_en`, and optional `name_ar`.                                                                                 |
| `sections`                 | Physical cohorts belonging to level + year + shift + capacity.                   | Composite FKs to `academic_years`, `levels`, and `shifts`. Unique `(tenant_id, academic_year_id, level_id, shift_id, name)`. Soft reference to `class_teacher_id`. |
| `level_subjects`           | Maps subjects to specific levels and optional groups with marks distribution.    | Composite FKs to `levels`, `subjects`, and `subject_groups`. Unique `(tenant_id, level_id, subject_id, subject_group_id)`.                                         |
| `section_subject_teachers` | Assigns teachers to subject instruction within a section.                        | Composite FKs to `sections` and `subjects`. Unique `(tenant_id, section_id, subject_id, teacher_id)`. Soft reference to `teacher_id`.                              |

### Database Constraints & Security Hand-Crafted in Migration

Migration `backend/prisma/migrations/20261115050000_academic_structure/migration.sql` enforces:

1. `FORCE ROW LEVEL SECURITY` on all 10 tables.
2. Tenant isolation policy:
   ```sql
   CREATE POLICY "academic_years_tenant_isolation_policy" ON "academic_years"
     FOR ALL
     USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
     WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
   ```
3. Partial unique index for single active academic year:
   ```sql
   CREATE UNIQUE INDEX "academic_years_one_active_per_tenant_idx"
     ON "academic_years" ("tenant_id")
     WHERE "status" = 'ACTIVE' AND "deleted_at" IS NULL;
   ```
4. Revocation of all privileges from `PUBLIC`, `anon`, and `authenticated`, with minimal DML (`SELECT, INSERT, UPDATE, DELETE`) granted only to `app_runtime` and `app_jobs`.

---

## 3. Institution Templates System (Data-Driven Onboarding)

Instead of hardcoded conditional logic in services, the module provides a declarative template engine loading structured JSON files from `src/modules/academic-structure/templates/`:

- **`kg.template.json`**: Pre-primary Playgroup, Nursery, Kindergarten levels, morning shift, foundational subjects (Bangla, English, Basic Math, Drawing, General Knowledge).
- **`school.template.json`**: Class 1 to Class 10 levels, Science, Business Studies, and Humanities groups, morning/day shifts, NCTB-aligned subjects.
- **`madrasa.template.json`**: Ibtedayee (1-5), Dakhil (6-10), Alim (11-12), Fazil (1-2), Kamil (1-2), departments (Al-Quran, Al-Hadith, Al-Fiqh, Arabic), and bilingual Bangla/Arabic subjects (`القرآن المجيد والتجويد`, `الحديث الشريف`, etc.).
- **`college.template.json`**: HSC (Class 11-12), Degree Pass (Years 1-3), Honours (Years 1-4), subject streams, practical/theory credit hours.
- **`polytechnic.template.json`**: 4-Year Diploma in Engineering (Semesters 1-8), BTEB technical departments (Computer Science, Civil, Electrical, Mechanical, Electronics), and engineering subjects.

### Guarantees

1. **Previewable**: `GET /academic-structure/templates/preview/:institutionType` returns the complete curriculum schema without mutating the database.
2. **Idempotent**: `POST /academic-structure/templates/apply` checks existing codes and names within the tenant. Re-applying a template never creates duplicate entities.
3. **Audited**: Applying a template emits an immutable append-only audit record `ACADEMIC_TEMPLATE_APPLIED`.
4. **Editable**: After onboarding, tenants can modify, extend, or soft delete any template-generated entity.

---

## 4. Closed Academic Year Mutation Locking

When an academic year reaches its conclusion and transitions to `status = 'CLOSED'`:

- **Structure is locked**: Normal operations cannot add terms, modify dates, alter sections, or change the year's configuration.
- **Administrative Override Guard**: Any mutation to a closed year or its child structures requires the caller to hold the explicit `academic.manage` permission (e.g. `PRINCIPAL`, `OWNER`, `SUPER_ADMIN`).
- **Audit Mandate**: Authorized changes to a closed academic year require a justification reason and trigger an audit event `ACADEMIC_CLOSED_YEAR_MODIFIED`, preserving full historical accountability.
- **Unauthorized Block**: Mutation attempts by roles without `academic.manage` (e.g. `TEACHER`) throw a 403 `ForbiddenException`.

---

## 5. Permissions & RBAC

The shared permission registry (`packages/shared/src/constants/index.ts` and `seed.ts`) defines:

- **`academic.read`**: View academic sessions, terms, levels, sections, subjects, and curriculum mappings. Permitted roles: `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`, `TEACHER`, `CLASS_TEACHER`, `ACCOUNTANT`, `LIBRARIAN`, `STUDENT`, `GUARDIAN`.
- **`academic.manage`**: Create, edit, close academic years, configure levels, sections, subjects, and assign teachers. Permitted roles: `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `ADMIN`, and users granted the permission in database role mappings.

Routes are protected by `AcademicPermissionGuard` with `@RequireAcademicPermission('read' | 'manage')`.

---

## 6. Public API (`AcademicStructurePublicApi`)

To preserve modular monolith architectural boundaries, external modules (e.g. future `students`, `attendance`, `examinations`, `fees`) never query academic tables directly. Instead, they inject `AcademicStructurePublicApi`:

- `getActiveAcademicYear(tenantId: string)`
- `getAcademicYearById(tenantId: string, id: string)`
- `listSections(tenantId: string, levelId?: string, academicYearId?: string)`
- `listLevels(tenantId: string)`
- `listLevelSubjects(tenantId: string, levelId: string)`
- `isTeacherAssignedToSectionSubject(tenantId: string, sectionId: string, subjectId: string, teacherId: string)`

---

## 7. Verification & Tests

The module is verified in `src/modules/academic-structure/tests/academic-structure.spec.ts`:

1. **Cross-Tenant Isolation**: Tenant B receives 404 `NotFoundException` when attempting to access or mutate Tenant A's academic years, levels, or subjects; lists return empty across tenant boundaries.
2. **Single Active Year**: Activating a second academic year throws `ConflictException` (409). Updating a planned year to active while another active year exists is blocked.
3. **Template Idempotency**: Applying the `SCHOOL` template twice yields identical row counts with zero duplicate records created.
4. **Closed Year Lock**: Mutation of a closed academic year without `academic.manage` throws 403 `ForbiddenException`; authorized mutation logs `ACADEMIC_CLOSED_YEAR_MODIFIED` with reason.
5. **Unique Code Validation**: Duplicate level or subject codes within the same tenant throw `ConflictException`.
6. **Bangla & Arabic Support**: Multilingual strings with Unicode normalization (NFC) are preserved and returned intact.
7. **Teacher 403 Denial**: Teachers lacking `academic.manage` receive 403 `ForbiddenException` when attempting mutation routes.
8. **Referential Integrity on Soft Delete**: Deleting a level with active sections or a subject with active assignments throws `ConflictException`.
