# Madrasa & Hostel Management Module

## 1. Overview

The Madrasa & Residential (Hostel) module provides academic, spiritual, and boarding management for Bangladeshi Alia and Qawmi madrasas. It stores sensitive student records, memorization evaluations, residential allocations, visitor logs, and physical outpass movements of minor students.

The module is strictly gated behind the `MADRASA` feature flag:

- Tenants without the `MADRASA` feature flag receive `403 Forbidden` (`Madrasa module is not enabled for this institution`).
- All data operations are executed inside `TenantDbService` with PostgreSQL Row-Level Security (RLS) forced across all 15 tenant-owned tables.
- Cross-tenant references are prevented by composite foreign keys `(tenant_id, id)`.

---

## 2. Subsystems & Key Capabilities

### 2.1 Bilingual Arabic & Bangla Support (RTL-Safe)

- **Diacritics & Tashkeel Preservation:** Arabic texts (student names, surah names, ustad remarks, bismillah, hadith titles) preserve Arabic Harakat / Tashkeel (`\u064B-\u0652`, `\u0670` - Fathah, Dammah, Kasrah, Sukun, Shaddah, Tanween, Dagger Alif).
- **Unicode NFC Normalization:** Text is canonicalized using Unicode NFC without stripping combining marks.
- **RTL-Safe Directionality Wrapping:** In mixed strings (Arabic text with Western digits or Bangla text), Unicode Right-to-Left Isolate (`\u2067` RLI) and Pop Directional Isolate (`\u2069` PDI) markers are applied to prevent reversed numbers and broken punctuation.
- **Search-Specific Index Folding:** Fuzzy search queries normalize alefs and strip harakat _only for the search index_, keeping stored and rendered text intact with full diacritics.

### 2.2 Academic Structure & Madrasa Grading

- **Levels & Curriculum:** Integrates with the `academic-structure` madrasa template covering:
  - _Ibtedayee_ (Class 1 to 5)
  - _Dakhil_ (Class 6 to 10)
  - _Alim_ (1st & 2nd Year)
  - _Fazil_ (Degree level)
  - _Kamil_ (Masters level)
- **Subject Groups:** General (_Am_), Science (_Muzawwad_), and Mujawwid.
- **Configurable Grading Scales:** Board-standard and internal evaluation scales (e.g. Mumtaz, Jayyid Jiddan, Jayyid, Maqbul, Rasib) configured via the `grading` engine without hardcoded if-else logic.

### 2.3 Hijri Calendar Integration

- **Canonical vs Display:** All dates are stored as Gregorian UTC in PostgreSQL `TIMESTAMPTZ` or `DATE`.
- **Tabular Hijri Converter:** Converts Gregorian dates into Islamic Hijri dates (year, month, day, month name in Arabic and Bangla) via `I18nService.gregorianToHijri`.
- **Exam & Fee Display:** Supports displaying exam schedules, fee receipts, and sanads with both Hijri and Gregorian dates.

### 2.4 Hifz & Nazera Progress Tracking (`MadrasaHifzService`)

- **Halaqa Management:** Class group management (Hifz, Nazera, Kitab) with designated Ustad assignment.
- **Daily Progress Logging:** Records daily evaluation across the classical threefold Hifz curriculum:
  - **Sabaq (New Lesson):** Para number (1–30), Surah, Ayah range, lines/pages count, and quality rating.
  - **Sabqi (Recent Revision):** Revision of the last 7 days / recent paras with quarter/half para breakdown.
  - **Manzil (Old Revision):** Revision of previously mastered paras.
  - **Qualitative Scale:** `MUMTAZ` (ممتاز), `JAYYID_JIDDAN` (جيد جداً), `JAYYID` (جيد), `MAQBUL` (مقبول), `DAIF` (ضعيف).
- **Security Scope:**
  - Ustads can only record daily logs for halaqat assigned to them.
  - Guardians can only view records for their linked children (verified via `GuardiansPublicService`).
- **Progress Dashboards:**
  - Student dashboard: Current para, total paras memorized, daily streak, average rating, and recent logs.
  - Halaqa dashboard: Total students, today's completion rate, and students needing attention.
- **Milestones & Sanad Certificate Hook:**
  - Milestones for Quarter Quran (7.5 paras), Half Quran (15 paras), Nazera Completion, and Full Khatam-ul-Quran (30 paras).
  - On Khatam, triggers integration with `CertificatesService` to issue an official Sanad-e-Hifz certificate with sequential verification number and QR code.

### 2.5 Hostel & Residential Management (`HostelService`)

- **Facility Hierarchy:** Buildings (with gender segregation) -> Rooms (dormitory, shared, single) -> Beds.
- **Bed Allocation & Double-Allocation Prevention:**
  - Allocates beds to students.
  - **Database Constraint Level:** Partial unique index `hostel_bed_allocations_active_unique` on `(tenant_id, bed_id) WHERE status = 'ACTIVE' AND vacated_at IS NULL` guarantees double-allocation is impossible even under high concurrency.
  - Transfer history records previous and new bed, approval user ID, and reason.
- **Hostel Fee Link:** Links rooms to fee plans via `FeeStructurePublicApi`.
- **Meal Plans & Attendance:** Daily tracking of breakfast, lunch, dinner, and Ramadan special meals (Sehri & Iftar).
- **Guardian Visitor Log (Append-Only):**
  - Logs visitor name, relationship, encrypted phone, masked ID, entry and exit times.
  - **Append-Only Enforcement:** Record updates and deletions are strictly blocked (`ForbiddenException`).
- **Outpass & Leave Workflow (Guardian Confirmation Gate):**
  - Student/staff submits outpass request.
  - **Mandatory Guardian Confirmation:** Warden/staff cannot approve an outpass unless the child's guardian has confirmed it (`guardianConfirmed === true`). Unconfirmed approval attempts fail with `400 Bad Request`.
  - Gatekeeper logs actual gate check-out and check-in times.
- **Night Curfew Bed Check:** Nightly bed attendance (`PRESENT`, `ABSENT_UNEXCUSED`, `ON_LEAVE`, `HOSPITAL_SICKBAY`).
- **Hostel Disciplinary Incidents:** Incident logging with reference link to `DisciplineService` incident ID.

### 2.6 Madrasa-Specific Fee Structures

- Configured via `fee-structure` module:
  - Orphan / Yatim 100% waiver
  - Zakat / Lillah charity student plans
  - Hifz sponsorship scholarships

---

## 3. Permissions Matrix

| Permission               | Description                                                       | Permitted Roles                                                 |
| ------------------------ | ----------------------------------------------------------------- | --------------------------------------------------------------- |
| `madrasa.hifz.write`     | Create halaqat, record sabaq/sabqi/manzil, record milestones      | `TEACHER`, `USTAD`, `ADMIN`, `PRINCIPAL`                        |
| `madrasa.hifz.read`      | View hifz records, dashboards, milestones, and sanad              | `TEACHER`, `USTAD`, `GUARDIAN`, `STUDENT`, `ADMIN`, `PRINCIPAL` |
| `hostel.manage`          | Configure buildings, rooms, beds, allocations, and meal plans     | `WARDEN`, `ADMIN`, `PRINCIPAL`                                  |
| `hostel.read`            | View hostel rooms, beds, meal attendance, and visitor logs        | `WARDEN`, `STAFF`, `TEACHER`, `GUARDIAN`, `STUDENT`, `ADMIN`    |
| `hostel.outpass.approve` | Approve student outpass requests (requires guardian confirmation) | `WARDEN`, `ADMIN`, `PRINCIPAL`                                  |
| `hostel.visitor.log`     | Record visitor entry and exit                                     | `WARDEN`, `STAFF`, `GATEKEEPER`, `ADMIN`, `PRINCIPAL`           |

---

## 4. Database Schema (Prisma Models 103–117)

15 tenant-owned tables with forced RLS and composite foreign keys:

1. `madrasa_halaqat`
2. `madrasa_halaqa_students`
3. `madrasa_hifz_records`
4. `madrasa_hifz_milestones`
5. `hostel_buildings`
6. `hostel_rooms`
7. `hostel_beds`
8. `hostel_bed_allocations` (with `hostel_bed_allocations_active_unique` partial unique index)
9. `hostel_allocation_histories`
10. `hostel_meal_plans`
11. `hostel_meal_attendances`
12. `hostel_visitor_logs` (append-only)
13. `hostel_outpass_requests`
14. `hostel_night_attendances`
15. `hostel_incidents`
