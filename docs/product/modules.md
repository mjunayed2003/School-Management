# Smart Campus Management Platform: Module Architecture & Functional Catalog

## 1. Architectural Overview & Conventions

The **Smart Campus Management Platform** is engineered as a clean **Modular Monolith**. Each module encapsulated below functions as an autonomous domain boundary containing its dedicated service interface, DTOs, data access layer, domain events, and policy enforcers.

### Core System Invariants (per AGENTS.md)

1. **Multi-Tenancy & Isolation:** Every tenant-owned database table enforces `tenant_id UUID NOT NULL` backed by PostgreSQL Row-Level Security (RLS) policies. Direct cross-module database table joins are strictly forbidden; modules interact exclusively via typed service interfaces and asynchronous Redis/domain events.
2. **Financial Integrity:** All monetary figures (fees, salaries, balance sheets, expenses) are persisted as 64-bit integer minor currency units (Poisha, where 100 Poisha = 1 BDT).
3. **Temporal Precision:** All temporal data is stored in Coordinated Universal Time (UTC) and converted to `Asia/Dhaka` (UTC+6) in presentation and reporting layers.
4. **Data Privacy & Cryptography:** Passwords utilize Argon2id hashing. High-sensitivity fields (Birth Registration Numbers, National Identity numbers, guardian contact numbers, medical histories) are encrypted at rest at the application layer with AES-256-GCM and key rotation support.
5. **Localization:** Unicode Bangla is supported natively across data models, sorting, PDF generators, and SMS dispatchers; Arabic script support is provided for madrasa workflows.
6. **Feature Flags & Licensing:** Every module can be dynamically enabled, restricted, or disabled per tenant plan tier (Basic, Standard, Premium) enforced via server-side interceptors.

---

## 2. Comprehensive Module Catalog

---

### Module 01: Platform Core

- **Purpose:** Serves as the central multi-tenant foundation of the SaaS ecosystem. Manages tenant lifecycle (provisioning, suspension, archiving), global configuration, database connection pooling, tenant metadata resolution via subdomains/custom domains, system-wide health checks, and the immutable append-only audit log.
- **Main Entities:**
  - `Tenant`: `id`, `name`, `subdomain`, `custom_domain`, `institution_type` (kg, school, madrasa, college, polytechnic), `status` (active, suspended, trial), `plan_tier` (basic, standard, premium), `created_at`.
  - `TenantConfig`: `tenant_id`, `timezone`, `locale`, `date_format`, `currency_unit`, `academic_calendar_type`, `versioned_settings_json`.
  - `FeatureFlag`: `tenant_id`, `module_key`, `is_enabled`, `quota_limits_json`.
  - `AuditLog`: `id`, `tenant_id`, `actor_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `old_value_encrypted`, `new_value_encrypted`, `ip_address`, `user_agent`, `created_at`.
- **Key Workflows:**
  1. _Tenant Provisioning:_ Super Admin triggers creation -> Database sets up tenant row, scaffolds RLS policies, seeds default chart of accounts, and applies default configuration template based on `institution_type`.
  2. _Tenant Context Resolution:_ Incoming HTTP request evaluates Host header / JWT -> Resolves `tenant_id` -> Enforces PostgreSQL RLS session context (`SET LOCAL app.current_tenant_id`).
  3. _Audit Interception:_ Any write or mutate operation on sensitive entities emits an audit record persisted to the append-only log table.
- **Roles Who Use It:** Super Admin (manage tenants, global configs, inspect audit logs); System Automations (provisioning workers).
- **Institution Types It Applies To:** All (KG, School, Madrasa, College, Polytechnic).
- **Dependencies on Other Modules:** None (Foundational bedrock for all other modules).
- **Plan Tier:** Universal (Enforced across Basic, Standard, and Premium).

---

### Module 02: Auth and RBAC (Authentication & Role-Based Access Control)

- **Purpose:** Manages identity verification, cryptographic password security, session lifecycle, token issuance, multi-factor authentication (MFA/TOTP), and fine-grained, deny-by-default role and permission enforcement.
- **Main Entities:**
  - `User`: `id`, `tenant_id`, `email`, `phone_encrypted`, `password_hash` (Argon2id), `status` (active, locked, pending_reset), `totp_secret_encrypted`, `totp_enabled`, `last_login_at`.
  - `Role`: `id`, `tenant_id`, `name` (e.g., SuperAdmin, Principal, Accountant, Teacher, Guardian, Student), `is_system_role`, `description`.
  - `Permission`: `id`, `module`, `action` (create, read, update, delete, moderate, export), `description`.
  - `UserRole`: `user_id`, `role_id`, `tenant_id`, `assigned_at`.
  - `Session`: `id`, `user_id`, `tenant_id`, `refresh_token_hash`, `user_agent`, `ip_address`, `expires_at`, `revoked_at`.
- **Key Workflows:**
  1. _Authentication & Token Rotation:_ User inputs credentials -> Verified via Argon2id -> If user is Admin/Accountant, enforce mandatory TOTP 2FA challenge -> Issue short-lived JWT access token (15 mins) and rotating refresh token (7 days).
  2. _Reuse Detection & Lockout:_ Stale or reused refresh token triggers immediate invalidation of all active user sessions and account lockout alert.
  3. _Permission Evaluation:_ NestJS Guard inspects JWT claims and tenant RLS context against route `@RequirePermissions()` metadata before controller execution.
- **Roles Who Use It:** All users (Super Admin, Principal, Teacher, Accountant, Guardian, Student, Staff) for login, credential resets, and session tracking.
- **Institution Types It Applies To:** All (KG, School, Madrasa, College, Polytechnic).
- **Dependencies on Other Modules:** Depends on Platform Core (for `tenant_id` and RLS).
- **Plan Tier:** Universal (Basic, Standard, Premium). Mandatory TOTP for privileged roles across all tiers.

---

### Module 03: Academic Structure

- **Purpose:** Configures and versions the foundational pedagogical hierarchy and academic calendar of an institution, including academic years, semesters/terms, shifts, grades/classes, sections, streams, and subject definitions.
- **Main Entities:**
  - `AcademicYear`: `id`, `tenant_id`, `name` (e.g., "2027"), `start_date`, `end_date`, `is_active`.
  - `Shift`: `id`, `tenant_id`, `name` (Morning, Day, Evening), `start_time`, `end_time`.
  - `ClassLevel`: `id`, `tenant_id`, `name` (Playgroup, Class 1-10, HSC 1st Year, 4th Semester), `numeric_rank`, `stream_type` (General, Science, Humanities, Business Studies, Engineering Technology).
  - `Section`: `id`, `tenant_id`, `class_level_id`, `shift_id`, `name` (Section A, Padma, Magnolia), `room_id`, `capacity`, `class_teacher_id`.
  - `Subject`: `id`, `tenant_id`, `code`, `name_en`, `name_bn`, `name_ar`, `subject_type` (compulsory, elective, 4th_subject, practical), `theory_marks`, `practical_marks`, `total_credit`.
  - `ClassSubjectAllocation`: `id`, `tenant_id`, `class_level_id`, `subject_id`, `is_mandatory`.
- **Key Workflows:**
  1. _Session Bootstrap:_ Administrator defines a new Academic Year, establishes term schedules, clones class structures from previous years, and marks the session active.
  2. _Curriculum Mapping:_ Assigning mandatory and elective subjects to class levels with specific theory, MCQ, and practical mark weightings.
  3. _Section Creation & Teacher Attachment:_ Class sections are bound to physical classrooms, shifts, and designated homeroom Class Teachers.
- **Roles Who Use It:** Principal, Academic Coordinator, Super Admin.
- **Institution Types It Applies To:**
  - _KG:_ Simple class levels (Playgroup, Nursery) with flexible activity rooms.
  - _School:_ Classes 1 to 10 with Class Teachers and NCTB subject sets.
  - _Madrasa:_ Ibtedai, Dakhil, Alim with Arabic/Theological subjects and Hifz tracks.
  - _College:_ Intermediate streams (Science, Arts, Commerce) with optional 4th-subject rules.
  - _Polytechnic:_ 8-semester structures categorized by engineering departments (Civil, Computer, Electrical).
- **Dependencies on Other Modules:** Depends on Platform Core, Auth & RBAC.
- **Plan Tier:** Universal (Basic, Standard, Premium).

---

### Module 04: Admissions

- **Purpose:** Handles the student acquisition funnel from public inquiry and digital/counter application submission through document scrutiny, entrance examinations, scoring, interview panels, merit ranking, quota allocation, and admission fee collection.
- **Main Entities:**
  - `AdmissionCampaign`: `id`, `tenant_id`, `academic_year_id`, `title`, `start_date`, `end_date`, `application_fee_poisha`, `is_open`.
  - `ApplicationForm`: `id`, `tenant_id`, `campaign_id`, `application_number`, `applicant_first_name`, `applicant_last_name`, `birth_registration_number_encrypted`, `date_of_birth`, `gender`, `applied_class_id`, `applied_stream`, `guardian_name`, `guardian_phone_encrypted`, `guardian_nid_encrypted`, `previous_school_details`, `status` (submitted, scrutinized, test_scheduled, selected, rejected, enrolled).
  - `ApplicationDocument`: `id`, `tenant_id`, `application_id`, `document_type` (birth_certificate, previous_transcript, photo), `file_storage_key`, `is_verified`.
  - `EntranceExamScore`: `id`, `tenant_id`, `application_id`, `written_score`, `viva_score`, `total_score`, `merit_rank`, `quota_applied` (general, freedom_fighter, sibling, local).
- **Key Workflows:**
  1. _Public Application Submission:_ Guardian fills form on online portal, uploads encrypted documents, pays application fee via integrated MFS (bKash/Nagad) -> Generates PDF Admit Card with QR code.
  2. _Scrutiny & Merit Listing:_ Admissions officer validates documents, marks candidates -> System calculates composite score, applies institutional quotas, and generates official public merit list.
  3. _Enrollment Finalization:_ Selected applicant pays admission fee -> System triggers `ApplicantAdmittedEvent`, passing student data to the Student Information module.
- **Roles Who Use It:** Admissions Officer, Principal, Examiner, Prospective Guardian, Student Applicant.
- **Institution Types It Applies To:** All. (Colleges often ingest board centralized admission lists; polytechnics process BTEB centralized lists or run direct private intakes).
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC, Academic Structure, Fees & Finance (application payments), Communication (SMS confirmations).
- **Plan Tier:** Basic (Manual counter intake); Standard & Premium (Public online portal, automated merit ranker, MFS checkout, online scrutiny).

---

### Module 05: Student Information

- **Purpose:** Serves as the authoritative master registry of all enrolled students, their biological/guardian profiles, encrypted national identity records, residential addresses, emergency contacts, sibling linkages, and historical academic background.
- **Main Entities:**
  - `Student`: `id`, `tenant_id`, `user_id`, `student_id_number` (unique institutional ID), `admission_number`, `admission_date`, `first_name_en`, `last_name_en`, `full_name_bn`, `birth_registration_number_encrypted`, `dob`, `gender`, `blood_group`, `religion`, `photo_storage_key`, `status` (active, suspended, expelled, transferred, graduated).
  - `StudentEnrollment`: `id`, `tenant_id`, `student_id`, `academic_year_id`, `class_level_id`, `section_id`, `roll_number`, `stream`, `is_active`.
  - `Guardian`: `id`, `tenant_id`, `user_id`, `full_name_en`, `full_name_bn`, `nid_number_encrypted`, `phone_encrypted`, `email`, `relationship` (father, mother, legal_guardian), `occupation`, `monthly_income_poisha`.
  - `StudentGuardianMap`: `student_id`, `guardian_id`, `tenant_id`, `is_primary_contact`, `is_authorized_pickup`.
  - `StudentAddress`: `id`, `tenant_id`, `student_id`, `address_type` (present, permanent), `division`, `district`, `upazila`, `union_ward`, `street_address`.
- **Key Workflows:**
  1. _Student Ingestion:_ Triggered by `ApplicantAdmittedEvent` or manual entry -> Assigns unique Student ID, establishes encrypted guardian records, creates enrolled class mapping.
  2. _Profile Maintenance:_ Guardian or administrator updates demographic details, phone numbers, or emergency contacts -> Encrypted at rest, old values preserved in audit log.
  3. _Sibling Linking:_ Links siblings under a single guardian profile to enable consolidated fee billing and family portal views.
- **Roles Who Use It:** Principal, Class Teacher, Admissions Clerk, Guardian, Student.
- **Institution Types It Applies To:** All (KG, School, Madrasa, College, Polytechnic).
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC, Academic Structure.
- **Plan Tier:** Universal (Basic, Standard, Premium).

---

### Module 06: Student Lifecycle (Promotion, Certificates, ID Cards, Alumni)

- **Purpose:** Governs the longitudinal student journey from yearly promotion or retention across academic sessions to identity card generation, automated clearance verification, Transfer Certificate (TC) issuance, and alumni archival.
- **Main Entities:**
  - `PromotionBatch`: `id`, `tenant_id`, `from_year_id`, `to_year_id`, `from_class_id`, `to_class_id`, `execution_date`, `promoted_by_user_id`.
  - `PromotionRecord`: `id`, `tenant_id`, `student_id`, `from_section_id`, `to_section_id`, `previous_roll`, `new_roll`, `result_status` (promoted, retained, promoted_on_probation).
  - `CertificateRequest`: `id`, `tenant_id`, `student_id`, `type` (transfer_certificate, testimonial, character_certificate, study_certificate), `status` (pending_clearance, approved, issued, rejected), `serial_number`, `verification_hash`.
  - `DepartmentalClearance`: `id`, `tenant_id`, `certificate_request_id`, `department` (library, finance, hostel, laboratory), `is_cleared`, `cleared_by_user_id`, `cleared_at`, `notes`.
  - `AlumniProfile`: `id`, `tenant_id`, `student_id`, `passing_year`, `graduation_class_level`, `final_cgpa`, `current_profession`, `contact_phone_encrypted`.
  - `IdCardTemplate`: `id`, `tenant_id`, `name`, `layout_json`, `barcode_type` (QR, Code128), `background_image_key`.
- **Key Workflows:**
  1. _Annual Promotion Execution:_ Final exam grades ingested -> Rules engine assesses passing thresholds -> Qualifying students promoted to next grade; rolls recalculated based on merit rank or manual overrides.
  2. _Transfer Certificate (TC) Clearance:_ Student requests TC -> System triggers clearance tasks to Library (unreturned books), Accounts (fee arrears), Hostel (room keys) -> Upon unanimous clearance, Principal approves -> Watermarked PDF certificate with verification QR code issued.
  3. _Alumni Transition:_ Graduating cohorts archived to Alumni directory; active user seats released while preserving academic transcripts permanently.
- **Roles Who Use It:** Principal, Class Teacher, Exam Controller, Accountant, Librarian, Outgoing Student.
- **Institution Types It Applies To:** All. (Colleges/Polytechnics focus heavily on character testimonials and final degree clearances; schools manage mid-cycle TCs).
- **Dependencies on Other Modules:** Platform Core, Student Information, Exams & Results, Fees & Finance, Library.
- **Plan Tier:** Basic (Manual promotion and single-template TC); Standard & Premium (Bulk promotion engine, custom ID card designer with QR codes, multi-department clearance, alumni directory).

---

### Module 07: Student Welfare (Discipline, Health, Counseling)

- **Purpose:** Tracks pastoral care, psychological counseling case notes, behavioral incidents, disciplinary actions, physical health metrics, vaccination records, chronic illnesses, and medical emergency logs.
- **Main Entities:**
  - `DisciplinaryIncident`: `id`, `tenant_id`, `student_id`, `incident_date`, `severity` (minor, moderate, severe), `category` (bullying, vandalism, absenteeism, academic_dishonesty), `description`, `reported_by_staff_id`, `status` (investigating, hearing_scheduled, resolved, appealed).
  - `DisciplinaryAction`: `id`, `tenant_id`, `incident_id`, `action_type` (verbal_warning, written_reprimand, detention, suspension, expulsion), `action_start_date`, `action_end_date`, `approved_by_principal_id`.
  - `HealthProfile`: `id`, `tenant_id`, `student_id`, `blood_group`, `height_cm`, `weight_kg`, `allergies_encrypted`, `chronic_conditions_encrypted`, `emergency_medication_encrypted`, `physician_name`, `physician_phone_encrypted`.
  - `CounselingSession`: `id`, `tenant_id`, `student_id`, `counselor_id`, `session_date`, `referral_source`, `case_notes_encrypted`, `confidentiality_level`, `next_appointment_date`.
- **Key Workflows:**
  1. _Incident Reporting & Investigation:_ Teacher logs behavioral infraction -> Student welfare committee reviews incident, hears student testimony, and assigns corrective action (e.g., 3-day suspension) -> Guardian receives official encrypted notice.
  2. _Counseling Case Management:_ Counselor logs private psychological session notes; notes are encrypted at application level and strictly walled off from general teachers.
  3. _Annual Health Screening:_ School nurse/medical team records pupil BMI, vision checks, and vaccination records -> Generates student health summary for guardians.
- **Roles Who Use It:** Principal, School Counselor, Welfare Officer, School Nurse, Class Teacher (incident logging).
- **Institution Types It Applies To:** General Schools, Madrasas (residential monitoring), Colleges. High pastoral value in residential hostels.
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC, Student Information, Communication (guardian alerts).
- **Plan Tier:** Standard and Premium only.

---

### Module 08: Attendance

- **Purpose:** Records, computes, and reports student and faculty attendance across daily shifts, individual timetable periods, or residential roll calls. Identifies patterns of truancy and triggers rapid automated SMS alerts.
- **Main Entities:**
  - `DailyAttendance`: `id`, `tenant_id`, `student_id`, `academic_year_id`, `date`, `status` (present, late, absent, half_day, excused_leave), `check_in_time`, `check_out_time`, `source` (manual_web, manual_pwa, rfid_tap, biometric_scan), `recorded_by_user_id`.
  - `PeriodAttendance`: `id`, `tenant_id`, `student_id`, `timetable_period_id`, `date`, `status` (present, absent, late), `subject_id`, `marked_by_teacher_id`.
  - `StudentLeaveApplication`: `id`, `tenant_id`, `student_id`, `start_date`, `end_date`, `reason`, `attachment_storage_key`, `status` (pending, approved, rejected), `actioned_by_user_id`.
  - `StaffAttendance`: `id`, `tenant_id`, `staff_id`, `date`, `status`, `check_in_time`, `check_out_time`, `overtime_minutes`.
- **Key Workflows:**
  1. _PWA Rapid Roll-Call:_ Class Teacher opens Attendance grid on mobile device -> Taps absentees (bulk mark present by default) -> Taps "Submit" -> Emits `StudentAbsenteeEvent`.
  2. _Biometric Ingestion:_ Device Integration forwards punch logs -> System maps punch timestamp to student/shift -> Computes late or present status.
  3. _Automated Truancy Notification:_ Ingestion of `StudentAbsenteeEvent` queues SMS via Communication module to guardian's phone within 15 minutes of shift start.
- **Roles Who Use It:** Class Teacher, Subject Teacher, Principal, Guardian (viewing history & submitting leave), Device Automations.
- **Institution Types It Applies To:**
  - _KG:_ Simple daily in/out with guardian escort verification.
  - _School:_ Daily morning roll-call + optional subject-period checks.
  - _Madrasa:_ Daily roll-call + residential evening/prayer checks.
  - _College & Polytechnic:_ Mandatory period-by-period lecture and lab attendance to determine board exam eligibility (e.g., minimum 75% attendance rule).
- **Dependencies on Other Modules:** Platform Core, Academic Structure, Student Information, Device Integration, Communication.
- **Plan Tier:** Basic (Manual web/PWA roll-call); Standard & Premium (Automated SMS alerts, period-wise attendance, biometric hardware sync, leave workflow).

---

### Module 09: Timetable

- **Purpose:** Schedules, optimizes, and coordinates master institutional timetables, allocating classes, sections, subjects, teachers, and physical spaces (classrooms, computer labs, workshops) without conflicts or double-booking.
- **Main Entities:**
  - `TimeSlot`: `id`, `tenant_id`, `shift_id`, `name` (Period 1, Assembly, Lunch Break), `start_time`, `end_time`, `is_break`.
  - `ClassRoutine`: `id`, `tenant_id`, `academic_year_id`, `class_level_id`, `section_id`, `day_of_week` (Saturday through Thursday in Bangladesh), `time_slot_id`, `subject_id`, `teacher_id`, `room_id`.
  - `TeacherSubstitution`: `id`, `tenant_id`, `date`, `time_slot_id`, `original_teacher_id`, `substitute_teacher_id`, `reason`, `status` (assigned, acknowledged, completed).
  - `Room`: `id`, `tenant_id`, `building_id`, `room_number`, `room_type` (general_classroom, science_lab, computer_lab, engineering_workshop, library), `capacity`.
- **Key Workflows:**
  1. _Master Routine Construction:_ Administrator builds weekly schedule using visual drag-and-drop matrix -> Engine runs conflict checks ensuring no teacher or room is allocated concurrently.
  2. _Morning Absence Substitution:_ Teacher applies for emergency medical leave -> System identifies their 4 scheduled periods today -> Academic coordinator assigns substitute teachers from free faculty lists with one-click app notification.
  3. _Student/Teacher Routine View:_ Dynamic timetable rendered on student/teacher dashboards showing active period countdown and room locations.
- **Roles Who Use It:** Academic Coordinator, Principal, Teachers, Students.
- **Institution Types It Applies To:** All. (Polytechnics feature multi-hour workshop/lab blocks; Colleges feature high-capacity lecture halls with rotation schedules).
- **Dependencies on Other Modules:** Platform Core, Academic Structure, HR (teacher availability).
- **Plan Tier:** Basic (Manual routine viewer); Standard & Premium (Conflict-detection engine, room resource management, daily teacher substitution manager).

---

### Module 10: Exams and Results

- **Purpose:** Manages the entire examination and grading lifecycle: exam term scheduling, admit card issuance, marks entry, moderation, GPA and grade point conversion according to national/board standards, tabulations, and report card publishing.
- **Main Entities:**
  - `ExamTerm`: `id`, `tenant_id`, `academic_year_id`, `title` (First Term, Half-Yearly, Pre-Test, Final), `start_date`, `end_date`, `is_published`.
  - `ExamSchedule`: `id`, `tenant_id`, `exam_term_id`, `class_level_id`, `subject_id`, `exam_date`, `start_time`, `end_time`, `room_id`, `max_theory_marks`, `max_mcq_marks`, `max_practical_marks`, `max_ca_marks`.
  - `GradingScheme`: `id`, `tenant_id`, `name` (e.g., "Bangladesh National GPA 5.0", "BTEB GPA 4.0"), `is_default`.
  - `GradingScaleDetail`: `id`, `grading_scheme_id`, `letter_grade` (A+, A, A-, B, C, D, F), `grade_point` (5.0, 4.0, 3.5...), `min_percentage`, `max_percentage`, `remarks`.
  - `StudentMarkEntry`: `id`, `tenant_id`, `exam_schedule_id`, `student_id`, `theory_marks`, `mcq_marks`, `practical_marks`, `ca_marks`, `total_marks`, `is_absent`, `evaluated_by_teacher_id`, `is_locked`.
  - `ExamResultSummary`: `id`, `tenant_id`, `exam_term_id`, `student_id`, `total_obtained_marks`, `cgpa`, `final_letter_grade`, `section_rank`, `class_rank`, `has_failed`, `failing_subjects_count`, `class_teacher_remarks`.
- **Key Workflows:**
  1. _Routine & Admit Card Publishing:_ Exam schedule finalized -> System issues digital Admit Cards with roll numbers, seat plans, and verification barcodes; blocked if fee clearance policy is enforced.
  2. _Mark Entry & Moderation:_ Subject teachers enter Theory/MCQ/Practical scores -> System validates boundary values -> Teacher locks marks -> Department head approves.
  3. _Tabulation & GPA Computation:_ Automated calculation engine processes 4th-subject bonus rules (points above 2.0 added to total GP in Bangladesh SSC/HSC), checks individual component passing criteria (must pass theory and practical independently), calculates CGPA, and ranks students.
  4. _Report Card Distribution:_ Generates bilingual (Bangla-English) PDF academic transcripts with security watermark and publishes results to Guardian PWA.
- **Roles Who Use It:** Exam Controller, Principal, Subject Teachers, Class Teachers, Guardians, Students.
- **Institution Types It Applies To:**
  - _KG:_ Descriptive milestone ratings and qualitative rubrics.
  - _School:_ NCTB GPA 5.0 system with Continuous Assessment (CA) splits.
  - _Madrasa:_ BMEB GPA 5.0 or Qawmi grading tiers (_Mumtaz_, _Jayyid Jiddan_, _Jayyid_, _Maqbul_, _Rasib_).
  - _College:_ GPA 5.0 with complex 4th-subject logic and practical splits.
  - _Polytechnic:_ BTEB GPA 4.0 with Theory Continuous (TC), Theory Final (TF), Practical Continuous (PC), and Practical Final (PF) components.
- **Dependencies on Other Modules:** Platform Core, Academic Structure, Student Information, Fees & Finance (admit card clearance).
- **Plan Tier:** Basic (Standard marks entry and basic PDF); Standard & Premium (Automated board grading rules, 4th-subject calculation, custom transcript templates, bulk tabulation sheets).

---

### Module 11: Syllabus and Lesson Plans

- **Purpose:** Enables structured academic curriculum delivery by tracking syllabus coverage, weekly teaching schemes, unit-wise learning objectives, and teacher lesson logs to prevent academic bottlenecks.
- **Main Entities:**
  - `SyllabusUnit`: `id`, `tenant_id`, `academic_year_id`, `class_level_id`, `subject_id`, `term_id`, `unit_number`, `title`, `description`, `total_planned_hours`.
  - `LessonPlan`: `id`, `tenant_id`, `syllabus_unit_id`, `teacher_id`, `planned_date`, `learning_objectives`, `pedagogical_activities`, `materials_required`, `status` (draft, submitted, approved_by_coordinator).
  - `DailyLessonLog`: `id`, `tenant_id`, `lesson_plan_id`, `section_id`, `actual_date_delivered`, `topics_covered`, `completion_percentage`, `homework_assigned`, `teacher_reflection`, `student_engagement_rating`.
- **Key Workflows:**
  1. _Curriculum Ingestion:_ Academic Coordinator defines syllabus units and expected weekly pacing for each subject at the start of the academic year.
  2. _Lesson Submission & Review:_ Teacher drafts weekly lesson plans; Coordinator reviews and approves.
  3. _Daily Execution Logging:_ Following each lecture, Teacher logs completion percentage; dashboard alerts Principal if actual syllabus pacing falls 15% behind the schedule before terminal exams.
- **Roles Who Use It:** Academic Coordinator, Principal, Teachers.
- **Institution Types It Applies To:** All (Essential in high-stakes secondary schools, madrasas, and polytechnics).
- **Dependencies on Other Modules:** Platform Core, Academic Structure, Auth & RBAC.
- **Plan Tier:** Standard and Premium only.

---

### Module 12: Homework

- **Purpose:** Manages digital assignment distribution, homework instruction, multimedia file attachments, student digital homework submission, teacher grading, and qualitative feedback.
- **Main Entities:**
  - `HomeworkAssignment`: `id`, `tenant_id`, `class_level_id`, `section_id`, `subject_id`, `teacher_id`, `title`, `description`, `due_date`, `max_score`, `attachment_file_key`.
  - `HomeworkSubmission`: `id`, `tenant_id`, `assignment_id`, `student_id`, `submission_date`, `submission_text`, `attachment_file_keys_json`, `is_late`, `status` (submitted, evaluated, returned).
  - `HomeworkEvaluation`: `id`, `tenant_id`, `submission_id`, `evaluated_by_teacher_id`, `score_awarded`, `feedback_comments`, `evaluated_at`.
- **Key Workflows:**
  1. _Homework Assignment:_ Subject Teacher publishes homework with assignment PDF or instructions -> Emits `HomeworkCreatedEvent` -> Push notification and SMS dispatched to students and guardians.
  2. _Student Submission:_ Student/Guardian photographs notebook pages or uploads PDF worksheet via PWA before deadline.
  3. _Teacher Review:_ Teacher annotates submission, assigns score, inputs constructive feedback -> Student reviews feedback on portal.
- **Roles Who Use It:** Teachers, Students, Guardians.
- **Institution Types It Applies To:** All (KG uses it for guardian activity guidance; Schools/Colleges use it for daily exercises).
- **Dependencies on Other Modules:** Platform Core, Academic Structure, Student Information, Communication.
- **Plan Tier:** Standard and Premium only.

---

### Module 13: Fees and Finance

- **Purpose:** Handles student billing, fee structure templates, fee heads (tuition, admissions, transport, hostel, lab, exams), scholarship discounts, fine calculations, invoice generation, and multi-channel collection (counter cash, bank deposit, bKash, Nagad).
- **Main Entities:**
  - `FeeHead`: `id`, `tenant_id`, `name` (Tuition, Annual Session Fee, Lab Fee, Sports Fee), `code`, `is_recurring`, `account_head_id`.
  - `FeeStructure`: `id`, `tenant_id`, `academic_year_id`, `class_level_id`, `name`, `total_amount_poisha`.
  - `FeeStructureItem`: `id`, `fee_structure_id`, `fee_head_id`, `amount_poisha`.
  - `StudentFeeInvoice`: `id`, `tenant_id`, `invoice_number`, `student_id`, `academic_year_id`, `month`, `due_date`, `subtotal_poisha`, `discount_poisha`, `fine_poisha`, `total_payable_poisha`, `paid_amount_poisha`, `status` (unpaid, partially_paid, paid, overdue, waived).
  - `FeePaymentTransaction`: `id`, `tenant_id`, `invoice_id`, `receipt_number`, `payment_date`, `amount_paid_poisha`, `payment_method` (cash, bkash, nagad, rocket, bank_transfer), `gateway_transaction_id`, `collected_by_user_id`, `is_reconciled`.
  - `FeeWaiverScholarship`: `id`, `tenant_id`, `student_id`, `fee_head_id`, `waiver_percentage`, `fixed_discount_poisha`, `approved_by_user_id`, `reason`.
- **Key Workflows:**
  1. _Batch Monthly Billing:_ Cron executes on 1st of month -> Invoices generated for all enrolled students incorporating base class fees, individual transport route fees, hostel dues, and approved scholarships.
  2. _Omnichannel Payment Collection:_
     - _Online:_ Guardian pays via bKash gateway -> Webhook verifies signature -> Invoice marked `PAID` -> Emits `FeeCollectedEvent`.
     - _Counter:_ Cashier collects cash -> Prints bilingual thermal receipt -> Emits `FeeCollectedEvent`.
  3. _Defaulter Tracking & Late Fines:_ Automated rules apply late fees after the 15th of the month; dispatches automated SMS fee reminder alerts to guardians.
- **Roles Who Use It:** Accountant, Cashier, Principal, Guardian, Student.
- **Institution Types It Applies To:** All (Madrasas also integrate Waqf/charity fee waivers; Colleges charge stream-based lab fees; Polytechnics charge semester and workshop consumables fees).
- **Dependencies on Other Modules:** Platform Core, Academic Structure, Student Information, Communication, Full Accounting.
- **Plan Tier:** Basic (Cash counter collection, manual receipt printing); Standard & Premium (Automated monthly billing, online bKash/Nagad checkout, automated overdue fines, scholarship rules).

---

### Module 14: Full Accounting

- **Purpose:** Provides enterprise-grade double-entry accrual bookkeeping conforming to international financial reporting standards (IFRS) and Bangladeshi accounting practices. Manages chart of accounts, journal vouchers, cash/bank books, trial balances, profit/loss statements, balance sheets, and audit reports.
- **Main Entities:**
  - `AccountHead`: `id`, `tenant_id`, `account_code`, `name`, `type` (asset, liability, equity, revenue, expense), `parent_id`, `is_reconciled`.
  - `FinancialYear`: `id`, `tenant_id`, `name` (e.g., "FY 2026-2027"), `start_date`, `end_date`, `is_closed`.
  - `JournalVoucher`: `id`, `tenant_id`, `voucher_number`, `financial_year_id`, `voucher_date`, `voucher_type` (receipt, payment, journal, contra), `narration`, `status` (draft, posted, rejected), `created_by_user_id`, `approved_by_user_id`.
  - `JournalVoucherItem`: `id`, `voucher_id`, `account_head_id`, `debit_poisha`, `credit_poisha`, `particulars`.
  - `BankReconciliation`: `id`, `tenant_id`, `account_head_id`, `statement_date`, `closing_balance_poisha`, `reconciled_by_user_id`.
- **Key Workflows:**
  1. _Automated Revenue Posting:_ Fees & Finance module emits `FeeCollectedEvent` -> Accounting module creates and posts a balanced journal voucher debiting Cash/Bank and crediting Tuition Fee Revenue.
  2. _Expense Disbursement:_ Accountant drafts payment voucher for campus utility bill or vendor invoice -> Bursar reviews and signs off -> Ledger updated.
  3. _Financial Closing & Statement Generation:_ End-of-period closing locks journals -> Generates real-time Trial Balance, Income Statement, and Balance Sheet.
- **Roles Who Use It:** Chief Accountant, Bursar, Principal, Auditor, School Owner / Chairman.
- **Institution Types It Applies To:** Standard Schools, Madrasas (with separate Waqf/Lillah funds), Colleges, Polytechnics.
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC, Fees & Finance, Payroll, Inventory, Assets.
- **Plan Tier:** Standard and Premium only.

---

### Module 15: Payroll

- **Purpose:** Automates monthly faculty and operational staff compensation, calculating basic salary, allowances (house rent, medical, conveyance), deductions (unpaid leave, Provident Fund, tax), salary advances, and bank salary advice statements.
- **Main Entities:**
  - `SalaryStructure`: `id`, `tenant_id`, `name`, `basic_salary_poisha`, `house_rent_allowance_poisha`, `medical_allowance_poisha`, `conveyance_allowance_poisha`, `special_allowance_poisha`.
  - `EmployeeSalaryProfile`: `id`, `tenant_id`, `employee_id`, `salary_structure_id`, `bank_name`, `bank_account_number_encrypted`, `provident_fund_opt_in`, `tax_deduction_fixed_poisha`.
  - `PayrollRun`: `id`, `tenant_id`, `financial_year_id`, `month`, `year`, `total_gross_poisha`, `total_deductions_poisha`, `total_net_payable_poisha`, `status` (draft, approved, disbursed), `processed_by_user_id`.
  - `Payslip`: `id`, `payroll_run_id`, `employee_id`, `gross_salary_poisha`, `leave_unpaid_deduction_poisha`, `provident_fund_deduction_poisha`, `tax_deduction_poisha`, `net_salary_poisha`, `payment_status` (unpaid, paid).
- **Key Workflows:**
  1. _Monthly Payroll Compilation:_ Triggered at month-end -> Ingests employee unpaid leave days from HR module -> Computes gross earnings, statutory deductions, and net salary.
  2. _Approval & Journal Voucher Posting:_ Principal/Bursar approves payroll run -> Posts salary expense journal to Full Accounting module.
  3. _Disbursement & Payslip Delivery:_ System generates bank bulk-disbursement advice sheet (compatible with major Bangladeshi banks) and emails/publishes password-protected payslip PDFs to staff portals.
- **Roles Who Use It:** Accountant, HR Manager, Principal, All Employees (viewing payslips).
- **Institution Types It Applies To:** All with salaried staff (School, Madrasa, College, Polytechnic).
- **Dependencies on Other Modules:** Platform Core, HR, Full Accounting.
- **Plan Tier:** Standard and Premium only.

---

### Module 16: HR (Human Resources)

- **Purpose:** Manages full lifecycle staff administration: employee directory, employment contracts, service books, departmental allocations, leave entitlements, leave applications, daily staff attendance, and annual performance reviews.
- **Main Entities:**
  - `Employee`: `id`, `tenant_id`, `user_id`, `employee_code`, `first_name`, `last_name`, `designation` (Senior Teacher, Lecturer, Lab Assistant, Peon), `department` (Mathematics, Administration, Transport), `employment_type` (permanent, contractual, probationary, MPO_enlisted), `joining_date`, `nid_encrypted`, `phone_encrypted`, `service_book_summary`.
  - `LeaveType`: `id`, `tenant_id`, `name` (Casual Leave, Medical Leave, Maternity Leave), `days_allowed_per_year`, `is_paid`.
  - `EmployeeLeaveBalance`: `id`, `tenant_id`, `employee_id`, `leave_type_id`, `year`, `entitled_days`, `used_days`, `remaining_days`.
  - `StaffLeaveRequest`: `id`, `tenant_id`, `employee_id`, `leave_type_id`, `start_date`, `end_date`, `reason`, `status` (pending, approved, rejected), `actioned_by_user_id`.
  - `StaffAppraisal`: `id`, `tenant_id`, `employee_id`, `academic_year_id`, `evaluator_id`, `teaching_score`, `punctuality_score`, `administrative_score`, `final_rating`, `remarks`.
- **Key Workflows:**
  1. _Staff Onboarding:_ New employee created -> Role and system permissions mapped in Auth & RBAC -> Base salary profile created in Payroll.
  2. _Leave Lifecycle:_ Teacher submits medical leave via PWA -> Principal reviews -> Approval updates leave balance and forwards absence notice to Timetable module for substitution.
  3. _MPO & Government Service Tracking:_ Tracks MPO (Monthly Pay Order) index numbers and seniority tiers for state-aided teachers.
- **Roles Who Use It:** HR Manager, Principal, All Teachers and Administrative Staff.
- **Institution Types It Applies To:** All. (MPO tracking critical in government-aided Schools, Madrasas, and Colleges).
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC, Timetable, Payroll.
- **Plan Tier:** Basic (Staff directory); Standard & Premium (Leave management, service books, MPO index tracking, performance appraisals).

---

### Module 17: Library

- **Purpose:** Catalogs physical and digital book assets, manages book loans, returns, reservations, lost book compensation, overdue fine calculations, and inventory audits using barcode/RFID tags.
- **Main Entities:**
  - `BookTitle`: `id`, `tenant_id`, `isbn`, `title`, `author`, `edition`, `publisher`, `publication_year`, `language` (Bangla, English, Arabic), `ddc_code` (Dewey Decimal Classification), `category_id`.
  - `BookCopy`: `id`, `tenant_id`, `book_title_id`, `accession_number` (unique barcode/RFID), `shelf_location`, `status` (available, issued, reserved, lost, damaged).
  - `LibraryMember`: `id`, `tenant_id`, `user_id`, `member_type` (student, teacher), `max_books_allowed`, `membership_status` (active, suspended).
  - `BookCirculation`: `id`, `tenant_id`, `book_copy_id`, `member_id`, `issue_date`, `due_date`, `return_date`, `overdue_fine_poisha`, `fine_paid`, `issued_by_librarian_id`.
- **Key Workflows:**
  1. _Book Cataloging & Barcoding:_ Librarian inputs book metadata -> System assigns unique Accession Number -> Prints barcode label for book spine.
  2. _Rapid Circulation Check-out:_ Librarian scans student ID barcode -> Scans two book barcodes -> System registers 14-day loan and sets due date.
  3. _Overdue Return & Fine Assessment:_ Book returned 3 days late -> System computes overdue fine -> Automatically adds fine to student invoice in Fees & Finance.
- **Roles Who Use It:** Librarian, Students, Teachers.
- **Institution Types It Applies To:** Schools, Madrasas (Kitab collections), Colleges, Polytechnics.
- **Dependencies on Other Modules:** Platform Core, Student Information, HR, Fees & Finance.
- **Plan Tier:** Standard and Premium only.

---

### Module 18: Transport and GPS

- **Purpose:** Administers institutional vehicle fleets (buses, microbuses, vans), route and stop topologies, student passenger manifests, driver allocations, real-time IoT GPS vehicle tracking, and automated stop-arrival alerts.
- **Main Entities:**
  - `Vehicle`: `id`, `tenant_id`, `registration_number` (e.g., "Dhaka Metro-G-11-2233"), `vehicle_model`, `capacity`, `fitness_expiry_date`, `insurance_expiry_date`, `tracker_device_imei`.
  - `TransportRoute`: `id`, `tenant_id`, `route_name` (e.g., "Route 3: Uttara to Campus"), `start_location`, `end_location`, `monthly_fee_poisha`.
  - `RouteStop`: `id`, `route_name_id`, `stop_name`, `sequence_order`, `pickup_time`, `drop_time`, `latitude`, `longitude`.
  - `VehicleAssignment`: `id`, `tenant_id`, `vehicle_id`, `route_id`, `driver_id`, `helper_id`.
  - `StudentTransportEnrollment`: `id`, `tenant_id`, `student_id`, `route_id`, `route_stop_id`, `shift_id`, `is_active`.
  - `VehicleTelemetry`: `id`, `vehicle_id`, `latitude`, `longitude`, `speed_kmh`, `heading`, `recorded_at`.
- **Key Workflows:**
  1. _Route Planning & Manifest:_ Transport manager sets up bus routes and stops -> Assigns monthly transport fees to enrolled students -> Automatically billed via Fees & Finance.
  2. _Live Route Broadcasting:_ Driver mounts phone or starts IoT device -> Streams telemetry to Redis every 5 seconds -> System calculates dynamic ETA for subsequent stops.
  3. _Boarding Verification:_ Student scans RFID card when boarding -> Parent receives instant PWA push notification: _"Ward has boarded Bus #3 at Stop: Mirpur 10"_.
- **Roles Who Use It:** Transport Manager, Drivers, Guardians, Students.
- **Institution Types It Applies To:** Urban Day Schools, Intermediate Colleges, Private Polytechnic campuses.
- **Dependencies on Other Modules:** Platform Core, Student Information, Fees & Finance, Device Integration, Communication.
- **Plan Tier:** Premium only.

---

### Module 19: Hostel

- **Purpose:** Manages residential campus facilities: dormitory buildings, room partitions, bed inventory, student residential allotments, daily mess meal planning, guest lodging, gate passes, and curfew enforcement.
- **Main Entities:**
  - `HostelBuilding`: `id`, `tenant_id`, `name`, `gender` (male, female), `warden_id`, `total_floors`.
  - `HostelRoom`: `id`, `tenant_id`, `building_id`, `room_number`, `room_type` (single, double, dormitory), `capacity`, `monthly_rent_poisha`.
  - `HostelBed`: `id`, `tenant_id`, `room_id`, `bed_label`, `status` (occupied, available, maintenance).
  - `HostelAllotment`: `id`, `tenant_id`, `student_id`, `bed_id`, `allotment_date`, `vacating_date`, `monthly_rent_poisha`.
  - `HostelGatePass`: `id`, `tenant_id`, `student_id`, `leave_time`, `expected_return_time`, `actual_return_time`, `destination`, `guardian_consent_verified`, `status` (requested, approved, departed, returned, overdue).
  - `MessDietMenu`: `id`, `tenant_id`, `hostel_id`, `day_of_week`, `meal_type` (breakfast, lunch, dinner), `items_description`, `per_meal_cost_poisha`.
- **Key Workflows:**
  1. _Residential Allotment:_ Student applies for hostel room -> Warden assigns bed -> System links recurring hostel fee to monthly billing invoice.
  2. _Digital Gate Pass Approval:_ Resident submits weekend leave request -> Guardian receives automated verification prompt -> Warden approves -> Security guard at gate verifies pass on mobile terminal upon departure.
  3. _Mess Expense Apportionment:_ Monthly mess expenditures computed -> Apportioned across active residents and billed to their student accounts.
- **Roles Who Use It:** Hostel Warden, Security Guards, Resident Students, Guardians.
- **Institution Types It Applies To:** Madrasas (heavy residential/Hifz focus), Colleges with dormitories, Polytechnic institutes with student hostels.
- **Dependencies on Other Modules:** Platform Core, Student Information, Fees & Finance, Communication.
- **Plan Tier:** Premium only.

---

### Module 20: Canteen POS

- **Purpose:** Operates campus cafeterias and tuck shops: inventory stock deduction, touch-optimized point-of-sale checkout, meal token generation, and cashless student/staff RFID card wallet billing.
- **Main Entities:**
  - `CanteenItem`: `id`, `tenant_id`, `name`, `category` (snack, meal, beverage), `selling_price_poisha`, `cost_price_poisha`, `current_stock_quantity`, `is_available`.
  - `StudentWallet`: `id`, `tenant_id`, `student_id`, `current_balance_poisha`, `daily_spending_limit_poisha`, `is_locked`.
  - `CanteenOrder`: `id`, `tenant_id`, `order_number`, `customer_type` (student, staff, guest), `customer_id`, `total_amount_poisha`, `payment_method` (wallet_rfid, cash, bkash), `cashier_id`, `created_at`.
  - `CanteenOrderItem`: `id`, `order_id`, `canteen_item_id`, `quantity`, `unit_price_poisha`, `subtotal_poisha`.
- **Key Workflows:**
  1. _Wallet Top-up:_ Guardian deposits funds into child's campus canteen wallet via bKash on the mobile PWA; sets daily spending limit of 150 BDT.
  2. _Touch POS Checkout:_ Canteen staff taps items on touchscreen -> Student taps RFID ID card -> System verifies wallet balance and daily limit -> Deducts balance and prints meal token.
  3. _Inventory Depletion:_ Sale automatically decrements ingredient and retail item stock in the Inventory module.
- **Roles Who Use It:** Canteen Cashier, Canteen Manager, Students, Staff.
- **Institution Types It Applies To:** Large Urban Schools, Colleges, Residential Madrasas, Polytechnics.
- **Dependencies on Other Modules:** Platform Core, Student Information, Inventory, Full Accounting.
- **Plan Tier:** Premium only.

---

### Module 21: Inventory

- **Purpose:** Tracks administrative and academic stock supplies: stationery, examination paper reams, sports goods, science laboratory chemicals, and workshop raw materials. Manages store requisitions, vendor purchase orders, and stock consumption logs.
- **Main Entities:**
  - `InventoryItem`: `id`, `tenant_id`, `name`, `category_id`, `unit_of_measure` (pieces, reams, liters, kg), `minimum_alert_threshold`, `current_quantity`.
  - `InventorySupplier`: `id`, `tenant_id`, `name`, `contact_person`, `phone`, `email`, `address`.
  - `PurchaseOrder`: `id`, `tenant_id`, `po_number`, `supplier_id`, `order_date`, `total_cost_poisha`, `status` (draft, ordered, received, cancelled).
  - `StockConsumption`: `id`, `tenant_id`, `item_id`, `department_id`, `requisitioned_by_user_id`, `quantity_issued`, `purpose`, `issued_at`.
- **Key Workflows:**
  1. _Stock Requisition:_ Science teacher requests 10 liters of chemical reagent for laboratory -> Department Head approves -> Storekeeper issues stock, updating inventory levels.
  2. _Low-Stock Alerting:_ Exam paper inventory falls below 50 reams -> System alerts storekeeper and drafts automated purchase requisition.
  3. _Procurement Journaling:_ Upon receipt of goods from vendor, system emits goods receipt event, posting accounts payable to Full Accounting.
- **Roles Who Use It:** Storekeeper, Department Heads, Teachers, Accountant.
- **Institution Types It Applies To:** Standard Schools, Colleges, Polytechnics (heavy workshop consumables).
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC, Full Accounting.
- **Plan Tier:** Standard and Premium only.

---

### Module 22: Assets and Maintenance

- **Purpose:** Oversees fixed physical assets (campus buildings, computer labs, generators, projectors, workshop machinery), tracking depreciation schedules, room allocations, warranty contracts, maintenance work orders, and asset retirement.
- **Main Entities:**
  - `FixedAsset`: `id`, `tenant_id`, `asset_tag` (barcode), `name`, `category` (IT_hardware, machinery, furniture, vehicle), `purchase_date`, `purchase_cost_poisha`, `depreciation_method` (straight_line, declining_balance), `salvage_value_poisha`, `room_id`, `status` (active, under_repair, disposed).
  - `MaintenanceWorkOrder`: `id`, `tenant_id`, `asset_id`, `issue_description`, `priority` (low, urgent), `reported_by_user_id`, `assigned_technician`, `scheduled_date`, `completion_date`, `repair_cost_poisha`, `status` (open, in_progress, completed).
  - `DepreciationSchedule`: `id`, `tenant_id`, `asset_id`, `financial_year_id`, `depreciation_amount_poisha`, `accumulated_depreciation_poisha`, `book_value_poisha`.
- **Key Workflows:**
  1. _Asset Tagging:_ Campus acquires 20 desktop computers -> System generates asset tag barcodes, assigns them to Computer Lab 2, and records warranty expiration dates.
  2. _Breakdown & Repair Workflow:_ Teacher logs malfunctioning classroom air conditioner -> Maintenance manager assigns technician -> Repair finalized with parts cost logged -> Maintenance expense posted to Full Accounting.
  3. _Annual Depreciation Run:_ Financial year closing triggers automated depreciation calculation, posting journal vouchers to Full Accounting.
- **Roles Who Use It:** Estate Manager, Maintenance Technician, Accountant, Principal.
- **Institution Types It Applies To:** Colleges, Large Schools, Polytechnics (vital for workshop machine maintenance).
- **Dependencies on Other Modules:** Platform Core, Full Accounting.
- **Plan Tier:** Premium only.

---

### Module 23: Communication (Notices, Events, Messaging, Complaints)

- **Purpose:** Orchestrates multi-channel communications across SMS, email, mobile push notifications, public web notice boards, academic event calendars, and formal parent grievance/complaint ticketing.
- **Main Entities:**
  - `Notice`: `id`, `tenant_id`, `title`, `content_rich_text`, `publish_date`, `expiry_date`, `target_audience` (all, teachers, guardians, specific_classes), `attachment_storage_key`, `is_published`.
  - `SmsDispatchLog`: `id`, `tenant_id`, `recipient_phone_encrypted`, `message_text_unicode`, `sms_parts_count`, `cost_poisha`, `gateway_provider`, `status` (queued, sent, delivered, failed), `sent_at`.
  - `CalendarEvent`: `id`, `tenant_id`, `academic_year_id`, `title`, `event_type` (holiday, exam, sports, cultural), `start_date`, `end_date`, `is_holiday`.
  - `GuardianComplaint`: `id`, `tenant_id`, `guardian_id`, `category` (academic, transport, harassment, fee_dispute), `subject`, `description`, `assigned_to_user_id`, `status` (submitted, under_review, resolved, closed), `resolution_notes`.
- **Key Workflows:**
  1. _Emergency Weather Closure Broadcast:_ Principal drafts urgent notice -> Checks "Send SMS Broadcast" -> System renders Unicode Bangla text and dispatches bulk SMS to 1,500 guardians within 60 seconds via integrated telco aggregator routes.
  2. _Academic Calendar Sync:_ Administrator publishes national holidays and term exam dates -> Renders on student/guardian calendar feeds with push notification reminders.
  3. _Grievance Redressal:_ Guardian logs transport safety complaint -> Dispatched to Transport Manager -> Response tracked and audited until resolved.
- **Roles Who Use It:** Principal, Administrative Staff, Teachers, Guardians, Students.
- **Institution Types It Applies To:** All (KG, School, Madrasa, College, Polytechnic).
- **Dependencies on Other Modules:** Platform Core, Student Information, HR.
- **Plan Tier:** Basic (Web notices only); Standard & Premium (Unicode Bangla SMS gateway, push notifications, guardian complaint ticketing, event calendars).

---

### Module 24: Visitor Management

- **Purpose:** Fortifies physical campus safety by digitally registering campus visitors, scanning national identification (NID), issuing photo visitor badges, logging entry/exit timestamps, and requiring host staff approvals.
- **Main Entities:**
  - `Visitor`: `id`, `tenant_id`, `full_name`, `phone_encrypted`, `nid_encrypted`, `photo_storage_key`, `organization`, `is_blacklisted`.
  - `VisitorPass`: `id`, `tenant_id`, `visitor_id`, `pass_number`, `host_employee_id`, `purpose_of_visit`, `entry_time`, `exit_time`, `badge_barcode`, `status` (checked_in, checked_out, overstayed), `security_officer_id`.
- **Key Workflows:**
  1. _Gate Check-in:_ Visitor arrives at campus gate -> Security guard snaps photo with tablet, enters mobile number, and scans NID -> Host employee receives in-app approval prompt.
  2. _Badge Printing:_ Host approves visit -> Thermal badge printer generates temporary visitor pass with photo and barcode.
  3. _Exit Check-out:_ Visitor returns badge at gate -> Guard scans barcode -> System records checkout timestamp.
- **Roles Who Use It:** Security Guards, Receptionists, Host Staff, Principal.
- **Institution Types It Applies To:** High-security private schools, large college campuses, girls' campuses, polytechnics.
- **Dependencies on Other Modules:** Platform Core, HR (host lookup).
- **Plan Tier:** Premium only.

---

### Module 25: Device Integration (Biometric, RFID)

- **Purpose:** Ingests, normalizes, and routes raw telemetry and punch events from physical campus IoT hardware: optical fingerprint scanners, facial recognition terminals, RFID turnstiles, and handheld scanners.
- **Main Entities:**
  - `IotDevice`: `id`, `tenant_id`, `device_serial_number`, `device_model` (e.g., ZKTeco, Hikvision), `ip_address`, `location_label` (Main Gate, Staff Room, Girls' Wing), `device_type` (fingerprint, facial, rfid_reader, vehicle_gps), `last_heartbeat_at`, `status` (online, offline).
  - `RawPunchLog`: `id`, `tenant_id`, `device_id`, `card_rfid_or_user_pin`, `punch_timestamp`, `punch_state` (check_in, check_out), `is_processed`, `processed_at`.
- **Key Workflows:**
  1. _Hardware Sync Daemon:_ Local on-premise listener or push SDK streams raw punch logs from gate turnstiles to platform API.
  2. _Punch Ingestion & Deduplication:_ Ingestion pipeline checks for accidental double-taps within 60 seconds, resolves card ID to student or staff record, and emits `DevicePunchReceivedEvent`.
  3. _Module Routing:_ Attendance module consumes punch event to mark arrival; Canteen/Library consumes punch event for terminal check-ins.
- **Roles Who Use It:** System Automations, IT Network Administrator, Security Head.
- **Institution Types It Applies To:** Medium to Large Schools, Colleges, Polytechnics, Residential Madrasas.
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC.
- **Plan Tier:** Premium only.

---

### Module 26: LMS and Online Exams

- **Purpose:** Delivers remote and blended learning capabilities: course material hosting, lecture video embedding, interactive digital question banks, auto-graded timed online quizzes, and peer discussion boards.
- **Main Entities:**
  - `OnlineCourse`: `id`, `tenant_id`, `class_level_id`, `subject_id`, `title`, `description`, `instructor_id`, `is_published`.
  - `CourseLesson`: `id`, `online_course_id`, `title`, `content_text`, `video_url`, `attachment_file_key`, `sequence_order`.
  - `QuestionBank`: `id`, `tenant_id`, `subject_id`, `question_text`, `question_type` (mcq, true_false, short_answer), `options_json`, `correct_answer_json`, `marks`, `difficulty_level` (easy, medium, hard).
  - `OnlineQuiz`: `id`, `tenant_id`, `course_id`, `title`, `duration_minutes`, `start_time`, `end_time`, `passing_percentage`, `shuffle_questions`.
  - `QuizAttempt`: `id`, `online_quiz_id`, `student_id`, `start_time`, `submitted_time`, `score_obtained`, `passed`.
- **Key Workflows:**
  1. _Quiz Authoring:_ Teacher selects 25 questions from the Question Bank -> Configures a 30-minute timed quiz -> Sets availability window.
  2. _Student Examination:_ Student takes exam on web/PWA -> System randomizes question ordering and auto-submits upon timer expiration.
  3. _Instant Evaluation:_ System auto-grades MCQ answers, displays immediate score, and links grades to the academic gradebook.
- **Roles Who Use It:** Subject Teachers, Students.
- **Institution Types It Applies To:** Intermediate Colleges, Polytechnics, Tech-forward Secondary Schools.
- **Dependencies on Other Modules:** Platform Core, Academic Structure, Student Information.
- **Plan Tier:** Premium only.

---

### Module 27: AI Features

- **Purpose:** Employs privacy-first, on-tenant analytical and generative models to optimize administrative workflows: identifying students at risk of academic failure or dropping out, generating automated draft report card narrative remarks in Bangla, and optimizing complex master timetable arrangements.
- **Main Entities:**
  - `AiRiskAssessment`: `id`, `tenant_id`, `student_id`, `academic_year_id`, `risk_score` (0.0 to 1.0), `risk_factors_json` (e.g., consecutive absences, declining math scores, delayed fee payments), `recommended_interventions_json`, `assessed_at`.
  - `AiRemarkDraft`: `id`, `tenant_id`, `student_id`, `exam_term_id`, `generated_remark_bn`, `is_accepted_by_teacher`, `teacher_edited_remark`.
  - `TimetableOptimizationRun`: `id`, `tenant_id`, `constraints_json`, `fitness_score`, `generated_routine_matrix_json`, `created_at`.
- **Key Workflows:**
  1. _At-Risk Predictive Screening:_ AI engine scans quarterly attendance trends, fee arrears, and interim test scores -> Flags top 10% vulnerable students for proactive principal review.
  2. _Bangla Narrative Remark Generation:_ Class Teacher reviews student report card -> Clicks "Draft Remark" -> AI analyzes student strengths and areas of improvement, generating a natural, constructive Bangla evaluation sentence for teacher review and approval.
  3. _Smart Timetable Solver:_ Constraint satisfaction algorithm evaluates teacher availability and laboratory capacities to generate an optimal conflict-free schedule.
- **Roles Who Use It:** Principal, Class Teachers, Academic Coordinators.
- **Institution Types It Applies To:** Advanced Schools, Madrasas, Colleges, Polytechnics.
- **Dependencies on Other Modules:** Platform Core, Student Information, Attendance, Exams & Results, Fees & Finance.
- **Plan Tier:** Premium only.

---

### Module 28: Reporting and Government Reports

- **Purpose:** Compiles statutory compliance returns and administrative intelligence: aggregating demographic, infrastructure, academic, and financial datasets into standardized government formats (BANBEIS, EMIS, DSHE, BTEB) and executive institutional dashboards.
- **Main Entities:**
  - `ComplianceReportDefinition`: `id`, `agency` (BANBEIS, EMIS_DSHE, BMEB, BTEB), `report_name`, `template_schema_json`.
  - `GeneratedStatutoryReport`: `id`, `tenant_id`, `definition_id`, `reporting_year`, `generated_data_json`, `generated_by_user_id`, `exported_at`.
  - `ExecutiveKpiSnapshot`: `id`, `tenant_id`, `snapshot_date`, `total_enrolled_students`, `attendance_percentage_today`, `fees_collected_mtd_poisha`, `pending_fee_arrears_poisha`, `staff_present_count`.
- **Key Workflows:**
  1. _BANBEIS Annual Return Export:_ System aggregates student gender ratios, teacher qualifications, sanitation facility counts, and exam statistics -> Generates official BANBEIS Excel/XML submission file with one click.
  2. _Board Form-Fillup Ledger:_ Prepares the official candidate list, registration numbers, and photo rosters for SSC/HSC/Dakhil examination board portals.
  3. _Executive Dashboard:_ Owner and Principal view live visual metrics of daily attendance, fee recoveries, and syllabus completion.
- **Roles Who Use It:** Principal, Owner, Head Clerk, Government Education Inspectors.
- **Institution Types It Applies To:**
  - _School:_ BANBEIS & DSHE EMIS returns.
  - _Madrasa:_ Madrasah Board & BANBEIS returns.
  - _College:_ National University / Board annual enrollment profiles.
  - _Polytechnic:_ BTEB semester student returns and industrial placement summaries.
- **Dependencies on Other Modules:** Ingests data across Platform Core, Academic Structure, Student Information, Attendance, Exams, HR, Finance.
- **Plan Tier:** Basic (Standard institutional summaries); Standard & Premium (Automated BANBEIS, EMIS, BTEB regulatory exports, executive KPI dashboards).

---

### Module 29: Multi-branch

- **Purpose:** Delivers consolidated multi-campus governance for institutional trusts and school networks: enabling centralized administrative oversight, inter-branch student and teacher transfers, unified financial reporting, and cross-branch policy synchronization.
- **Main Entities:**
  - `Branch`: `id`, `tenant_id`, `name` (e.g., "Uttara Senior Branch", "Dhanmondi Junior Branch"), `branch_code`, `address`, `principal_in_charge_id`, `is_main_branch`.
  - `InterBranchTransfer`: `id`, `tenant_id`, `student_id`, `source_branch_id`, `target_branch_id`, `transfer_date`, `reason`, `status` (initiated, approved, completed).
  - `GroupConsolidatedReport`: `id`, `tenant_id`, `financial_year_id`, `report_type` (revenue_summary, enrollment_comparison), `data_json`.
- **Key Workflows:**
  1. _Branch Provisioning:_ Network Chairman creates a new branch location under the primary tenant -> Shares central course catalogues and grading policies while segregating daily student registers.
  2. _Inter-Branch Student Transfer:_ Student relocates across city -> With one click, student record, academic transcripts, and outstanding balance transfer to target branch without re-enrollment.
  3. _Consolidated Financial Audit:_ Board reviews combined revenue and operational expense reports across all 5 branches simultaneously.
- **Roles Who Use It:** Network Owner, Group Chairman, Central Finance Director, Branch Principals.
- **Institution Types It Applies To:** Educational Trusts, Multi-campus School Systems, College Groups.
- **Dependencies on Other Modules:** Platform Core, Academic Structure, Student Information, Full Accounting.
- **Plan Tier:** Premium only.

---

### Module 30: Website CMS

- **Purpose:** Equips each campus with a public, SEO-optimized, responsive institutional website: content management for news, photo galleries, faculty rosters, downloadable circulars, online admission forms, and dynamic notice board feeds.
- **Main Entities:**
  - `CmsPage`: `id`, `tenant_id`, `slug`, `title`, `content_json`, `is_published`, `meta_title`, `meta_description`.
  - `CmsNotice`: `id`, `tenant_id`, `title`, `attachment_file_key`, `publish_date`, `is_pinned`.
  - `CmsGalleryAlbum`: `id`, `tenant_id`, `title`, `cover_image_key`, `created_at`.
  - `CmsGalleryPhoto`: `id`, `album_id`, `image_storage_key`, `caption`.
- **Key Workflows:**
  1. _Public Notice Publication:_ Communication module emits public notice -> CMS automatically updates the public website's live notice board marquee.
  2. _Site Customization:_ Administrator customizes campus colors, uploads institutional crest, writes history, and embeds video tours using drag-and-drop web blocks.
  3. _Online Admission Funnel:_ Prospective parents discover institution via public website -> Direct link opens embedded Admissions application form.
- **Roles Who Use It:** Website Administrator, Public Relations Officer, Public Visitors, Parents.
- **Institution Types It Applies To:** All (Essential for public credibility and admissions marketing).
- **Dependencies on Other Modules:** Platform Core, Communication, Admissions.
- **Plan Tier:** Standard and Premium only.

---

### Module 31: Subscription Billing

- **Purpose:** Administers the multi-tenant SaaS commercial billing engine: managing tenant subscription tiers (Basic, Standard, Premium), automated recurring SaaS invoicing, usage quota tracking (SMS counts, active student seats, storage consumption), and payment gateway reconciliation.
- **Main Entities:**
  - `SubscriptionPlan`: `id`, `name` (Basic, Standard, Premium), `billing_interval` (monthly, annual), `price_per_student_poisha`, `base_price_poisha`, `included_sms_quota`, `storage_gb_limit`.
  - `TenantSubscription`: `id`, `tenant_id`, `plan_id`, `start_date`, `next_billing_date`, `status` (trialing, active, past_due, canceled).
  - `TenantSaaSInvoice`: `id`, `tenant_id`, `invoice_number`, `billing_period_start`, `billing_period_end`, `student_count_billed`, `base_amount_poisha`, `sms_overage_poisha`, `total_amount_poisha`, `status` (unpaid, paid).
  - `TenantUsageMetric`: `id`, `tenant_id`, `metric_key` (active_students, sms_consumed, storage_bytes), `metric_value`, `recorded_date`.
- **Key Workflows:**
  1. _Automated SaaS Invoicing:_ Monthly cycle evaluates active student count and SMS consumption -> Issues electronic SaaS invoice to institution owner.
  2. _Automated Payment Collection:_ Debits institution's saved payment method (bKash commercial auto-debit or bank transfer) -> Automatically reconciles invoice.
  3. _Quota Enforcement:_ If SMS quota is exhausted, system pauses bulk marketing messages while keeping critical attendance alerts functional, prompting tier upgrade.
- **Roles Who Use It:** Super Admin, Platform Billing System, Institution Owner.
- **Institution Types It Applies To:** All (Internal SaaS platform engine).
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC.
- **Plan Tier:** Platform Infrastructure (Universal).

---

### Module 32: Support Tickets

- **Purpose:** Facilitates responsive technical and functional customer service: allowing campus staff to submit help tickets, capture browser diagnostic logs, track issue resolution SLAs, and communicate with platform support engineers.
- **Main Entities:**
  - `SupportTicket`: `id`, `tenant_id`, `ticket_number`, `submitted_by_user_id`, `category` (bug, fee_reconciliation, grading_formula, hardware_integration, feature_request), `priority` (low, medium, high, critical), `subject`, `description`, `status` (open, investigating, waiting_on_tenant, resolved, closed), `sla_due_at`.
  - `SupportTicketMessage`: `id`, `ticket_id`, `sender_user_id`, `is_platform_staff`, `message_text`, `attachment_file_key`, `created_at`.
- **Key Workflows:**
  1. _Ticket Creation:_ Campus accountant experiences payment gateway mismatch -> Clicks "Help & Support" in app -> Submits ticket with automated screen capture and network logs attached.
  2. _Support Triage:_ Platform support team categorizes ticket, investigates error logs within tenant's audit trail, and replies with resolution steps.
  3. _SLA Escalation:_ High-priority tickets nearing SLA breach trigger automated escalation alerts to Super Admin.
- **Roles Who Use It:** All Campus Staff (Super Admin, Principal, Accountant, Teachers).
- **Institution Types It Applies To:** All.
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC.
- **Plan Tier:** Basic (Standard ticket support, 48-hour SLA); Standard (Priority support, 8-hour SLA); Premium (Dedicated phone, WhatsApp, and 1-hour critical SLA).

---

### Module 33: Data Migration

- **Purpose:** Accelerates customer onboarding by importing and sanitizing legacy institutional records (spreadsheets, older SQL exports, paper rosters) into the platform via schema mapping, validation engines, and idempotent rollback transactions.
- **Main Entities:**
  - `DataMigrationJob`: `id`, `tenant_id`, `job_type` (student_master, staff_master, historical_fees, previous_grades), `file_storage_key`, `total_rows`, `processed_rows`, `error_rows_count`, `status` (uploaded, validating, executing, completed, failed), `initiated_by_user_id`.
  - `DataMigrationError`: `id`, `job_id`, `row_number`, `raw_data_json`, `error_reason`, `field_name`.
- **Key Workflows:**
  1. _Template Download & Upload:_ School clerk downloads pre-formatted CSV template -> Uploads populated student roster file.
  2. _Validation & Dry-Run:_ Engine validates data types, flags duplicate phone numbers or invalid birth registration numbers, and renders interactive correction table.
  3. _Atomic Commit:_ Clean data is imported within a single database transaction, creating student profiles and enrollment records with zero partial corruption.
- **Roles Who Use It:** Super Admin, Institution Onboarding Specialist, Principal, Head Clerk.
- **Institution Types It Applies To:** All (Crucial during campus onboarding).
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC, Academic Structure, Student Information.
- **Plan Tier:** Basic (Standard self-serve CSV template import); Standard & Premium (Assisted onboarding, complex SQL extraction, historical exam and fee record migration).

---

### Module 34: Public API and Webhooks

- **Purpose:** Exposes secure, authenticated REST/GraphQL endpoints and outbound webhook dispatchers to enable integrations with external systems: third-party ERPs, corporate banks, government portals, custom mobile applications, and IoT device bridges.
- **Main Entities:**
  - `ApiKey`: `id`, `tenant_id`, `key_name`, `key_hash` (Argon2id), `scopes_json` (e.g., `["students.read", "attendance.write"]`), `ip_allowlist_json`, `last_used_at`, `expires_at`, `is_revoked`.
  - `WebhookEndpoint`: `id`, `tenant_id`, `target_url`, `signing_secret_encrypted`, `subscribed_events_json` (e.g., `["fee.paid", "student.admitted"]`), `is_active`.
  - `WebhookDeliveryLog`: `id`, `webhook_endpoint_id`, `event_type`, `payload_json`, `response_status_code`, `response_body`, `attempt_count`, `status` (delivered, retrying, dead_letter), `dispatched_at`.
- **Key Workflows:**
  1. _API Key Generation:_ External integration partner generates API key with granular scopes (e.g., read-only access to fee collection for external accounting audit).
  2. _Outbound Webhook Dispatch:_ Student pays fees -> `fee.paid` event triggered -> System signs JSON payload with HMAC-SHA256 and dispatches HTTP POST to external subscriber with automatic exponential-backoff retries.
  3. _Rate Limiting & Throttling:_ Token bucket algorithm throttles runaway external API calls to safeguard tenant database performance.
- **Roles Who Use It:** External Developers, Super Admin, Bank IT Engineers.
- **Institution Types It Applies To:** Elite Schools, Universities/Colleges, Large Polytechnic Networks.
- **Dependencies on Other Modules:** Platform Core, Auth & RBAC.
- **Plan Tier:** Premium only.

---

## 3. Explicit Architecture & Operational Assumptions

1. **Transactional Boundaries & Modular Decoupling:** In strict accordance with `AGENTS.md`, modules must never join tables belonging to another domain. All cross-module coordination occurs either synchronously via typed NestJS service interfaces or asynchronously via domain events distributed through Redis pub/sub and bullmq queues.
2. **Strict RLS Contextualization:** Every service request and background queue worker executing database operations must establish an authenticated PostgreSQL session setting `app.current_tenant_id` to guarantee tenant isolation at the database engine level.
3. **Bangla & Arabic Linguistic Priority:** Collation rules for sorting student names, mark sheets, and class lists must prioritize Unicode Bangla (UCA collation) rather than standard ASCII sorting. Madrasa curriculum models must support Arabic character encodings without truncation.
4. **Resilient Offline Fallback:** Because Bangladeshi mobile telecommunication networks can suffer transient disruptions, frontline operational modules (PWA Attendance, Driver GPS, Canteen POS) must support local offline state caching with idempotent batch synchronization upon reconnect.
5. **Security Baseline for Privileged Operations:** Two-Factor Authentication (TOTP) is mandatory for Super Admin, Principal, and Accountant accounts across all three plan tiers. Any attempt to modify published academic grades or reconciled financial journals requires dual-authorization and generates an immutable audit log record.
