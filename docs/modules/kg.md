# Kindergarten & Early Childhood Education (KG) Module

## 1. Overview

The Kindergarten (KG) module provides early childhood education management tailored for Bangladeshi preschools, kindergartens, and primary feeder sections. Because this module directly manages records, media, and physical safety of vulnerable minors (ages 2–6), security, privacy, and physical pickup safeguarding are paramount.

The KG module is strictly gated behind the `kg` feature flag:

- Inactive tenants receive `403 Forbidden` (`Feature kg is disabled for this tenant`).
- All data access is wrapped inside `TenantDb` with PostgreSQL Row-Level Security (RLS) forced on all 13 tenant-owned KG tables.
- Cross-tenant references are prevented by composite foreign keys `(tenant_id, id)`.

---

## 2. Architecture & Subsystems

```
                                      +-------------------------+
                                      |     Feature Flag        |
                                      |     'KG' Enabled        |
                                      +------------+------------+
                                                   |
      +------------------------+-------------------+--------------------+------------------------+
      |                        |                                        |                        |
+-----v---------------+  +-----v----------------+                 +-----v---------------+  +-----v----------------+
|    Daily Diary      |  | Milestone Assessment |                 |    Photo Sharing    |  | Pickup Authorization |
| - Meals, Nap, Mood  |  | - Skill-based        |                 | - High-sensitivity  |  | - Single-use OTP/QR  |
| - Edit lock window  |  | - Zero numeric GPA   |                 | - Explicit consent  |  | - Court-order blocks |
| - Guardian-scoped   |  | - Bilingual PDF      |                 | - EXIF stripping    |  | - SMS verification   |
| - Audit on update   |  | - Domains & Skills   |                 | - Signed URLs only  |  | - Staff photo match  |
+---------------------+  +----------------------+                 +---------------------+  +----------------------+
```

### 2.1 Daily Diary (`KgDiaryService`)

- **Teacher Entry Workflow:** Teachers write daily logs per student or broadcast across their assigned section (meals, nap duration, mood rating, toilet events, activities, teacher notes, required items for tomorrow).
- **Section Assignment Verification:** Teachers can only create or edit entries for sections assigned to them via `AcademicStructurePublicService`.
- **Edit Lock Window:** Diary entries are editable by the author within a tenant-configurable window (`lockWindowMinutes`, default 120 minutes / 2 hours). Once locked, any edit attempt throws `ForbiddenException`.
- **Audit Logging:** Every modification or deletion is recorded in the append-only `AuditLog`.
- **Guardian Privacy:** Guardians can only query and view diary entries belonging to their verified children (verified via `GuardiansPublicService`).

### 2.2 Milestone Assessment (`KgMilestoneService`)

- **Developmental Domains:** Configurable domains (e.g., _Language & Literacy_, _Numeracy_, _Gross & Fine Motor Skills_, _Social-Emotional_, _Creative Arts_).
- **Skill Ratings:** Evaluated on qualitative developmental levels (`EMERGING`, `DEVELOPING`, `ACHIEVED`), eliminating high-pressure numeric marks or competitive GPA rankings.
- **Bilingual Progress Report:** Generates an official developmental progress report in Bangla/English using `PdfService`, styled with tenant branding and developmental milestone matrices.

### 2.3 Photo Sharing & Media Safety (`KgMediaService`)

- **Explicit Per-Child Media Consent:** Every child must have an active `KgMediaConsent` record (`consentGranted: true`). If consent is missing or revoked (`consentGranted: false`), the API strictly prevents tagging that child in albums.
- **Dynamic Guardian Privacy:** Guardians only see photos in which their child is explicitly tagged AND has active consent. If a guardian revokes consent later, that photo immediately becomes invisible to that guardian.
- **Metadata Sanitization:** All incoming JPEG/PNG buffers pass through `KgMediaSanitizer` to strip sensitive EXIF metadata, GPS coordinates, and camera serial numbers before storage.
- **Signed Short-Lived URLs:** Media items are stored in tenant-scoped private directories. Public URLs are completely prohibited. Access is granted solely through HMAC-SHA256 signed URLs expiring in 15 minutes (`SIGNED_URL_TTL_SECONDS = 900`).
- **Access Logging:** Every view request (`/api/v1/kg/media/:id/view`) records a `KgMediaAccessLog` entry tracking `tenantId`, `mediaId`, `viewerUserId`, `viewerRole`, and client IP.
- **Right-to-be-Forgotten Deletion:** Deleting a media item purges the database record, tags, access logs, and storage assets permanently.

### 2.4 Physical Pickup Authorization (`KgPickupService`)

- **Authorized Pickup List:** Guardians register trusted individuals (name, relation, phone, national ID last 4 digits, photo). Phone numbers are encrypted at the application level via AES-256-GCM.
- **Court-Order / Restraining Block List:** Individuals flagged as `isBlocked: true` (e.g., legal custody restrictions or safety threats) are blocked across all operations:
  - Generating OTP or QR codes for blocked individuals throws `ForbiddenException`.
  - Any verification attempt with a blocked individual's name/ID immediately rejects the release, records an alert log with `BLOCKED_REFUSED`, and dispatches an emergency SMS alert to the school principal and primary guardian.
- **Single-Use OTP / QR Tokens:**
  - 6-digit cryptographic OTP or signed QR token bound to a specific child and authorized adult.
  - Short-lived TTL (10 minutes).
  - Atomically marked as `isUsed: true` upon release; replay attempts throw `BadRequestException`.
- **Staff Verification & SMS Alerts:** When a child is released, the system logs the gatekeeper user ID, release timestamp, and method, and dispatches an SMS notification to the child's registered guardian.

---

## 3. Permissions Matrix

| Permission         | Description                                                           | Permitted Roles                               |
| ------------------ | --------------------------------------------------------------------- | --------------------------------------------- |
| `kg.diary.write`   | Create and edit daily diary entries within lock window                | `TEACHER`, `ADMIN`, `SUPER_ADMIN`             |
| `kg.diary.read`    | View daily diary entries (scoped to assigned sections / own children) | `TEACHER`, `GUARDIAN`, `ADMIN`, `SUPER_ADMIN` |
| `kg.assess`        | Define assessment domains, skills, and record student evaluations     | `TEACHER`, `ADMIN`, `SUPER_ADMIN`             |
| `kg.media.upload`  | Create albums and upload sanitized classroom media                    | `TEACHER`, `ADMIN`, `SUPER_ADMIN`             |
| `kg.media.read`    | View classroom albums and request signed media URLs                   | `TEACHER`, `GUARDIAN`, `ADMIN`, `SUPER_ADMIN` |
| `kg.pickup.manage` | Add/update authorized pickup list and generate pickup OTP/QR          | `GUARDIAN`, `ADMIN`, `SUPER_ADMIN`            |
| `kg.pickup.verify` | Gatekeeper verification of pickup OTP/QR or photo match               | `STAFF`, `TEACHER`, `ADMIN`, `SUPER_ADMIN`    |

---

## 4. Database Schema (Prisma)

13 tenant-owned tables with forced RLS and composite foreign keys:

1. `kg_diary_templates`
2. `kg_daily_diary_entries`
3. `kg_assessment_domains`
4. `kg_assessment_skills`
5. `kg_student_milestones`
6. `kg_media_consents`
7. `kg_class_albums`
8. `kg_media_items`
9. `kg_media_tags`
10. `kg_media_access_logs`
11. `kg_authorized_pickups`
12. `kg_pickup_otp_tokens`
13. `kg_pickup_logs`

---

## 5. Security & Verification Checklist

- [x] Multi-tenant isolation verified via PostgreSQL RLS `USING (tenant_id = current_setting('app.tenant_id', true)::uuid)`.
- [x] No raw PrismaClient usage; all operations encapsulated in `TenantDbService.run(tenantId, ...)`.
- [x] Teacher section boundary enforced via `AcademicStructurePublicService.isTeacherAssignedToSection`.
- [x] Guardian child ownership enforced via `GuardiansPublicService.getGuardiansForStudent`.
- [x] EXIF/GPS stripped from all photo uploads.
- [x] Zero public S3/CDN URLs; HMAC-SHA256 signed tokens with 15-minute expiration.
- [x] Media view access logged with user identity and client IP.
- [x] Court-order blocked individuals blocked with SMS alert to principal.
- [x] Single-use pickup tokens invalidated immediately upon redemption.
