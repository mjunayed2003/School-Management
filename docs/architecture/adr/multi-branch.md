# ADR 0007: Two-Tier Multi-Tenancy Architecture (Organization Tenant Boundary & Branch Scoping)

## 1. Status
**Accepted** (2026-11-21)

## 2. Context & Problem Statement
The Smart Campus Management Platform is a multi-tenant SaaS serving Bangladeshi educational institutions (KG, school, madrasa, college, and polytechnic). Many educational organizations operate multiple campuses or branches (e.g., Main Boys Campus, Girls Campus, Dhanmondi Branch, Uttara Branch) under a single institutional identity, legal entity, and umbrella management.

### Key Requirements & Constraints:
1. **Outer Boundary Integrity**: Tenant isolation must remain the non-negotiable outer boundary. Cross-tenant leakage must remain mathematically impossible through PostgreSQL Row-Level Security (RLS) and composite foreign keys `(tenant_id, id)`.
2. **Branch Scoping**: Branch scoping is an additional layer *inside* the tenant. A branch administrator or staff member assigned to Branch A must never view, insert, update, or delete data belonging to Branch B unless explicitly granted organization-wide or multi-branch permissions.
3. **Seamless Single-Campus Support**: Every tenant has at least one default branch (`code: MAIN`). Single-campus tenants must experience zero breaking changes and identical performance without configuration overhead.
4. **Shared Organizational Governance**: Academic structures (curricula, grading policies, academic years, fee heads, chart of accounts, branding, user identities) are governed at the organization level, while operational execution (sections, student enrollments, attendance, invoices, physical facilities, devices, assets) belongs to specific branches.
5. **Cross-Branch Workflows**:
   - Students can be formally transferred between branches with full historical retention and fee dues carryover.
   - Teachers can be shared across branches with explicit per-branch teaching load assignments.
   - Organization owners and principals can view consolidated real-time analytics across all branches via an audited organization-scope query path without weakening branch RLS.

---

## 3. Decision & Two-Tier Multi-Tenancy Architecture

We adopt a **Two-Tier Multi-Tenancy Model**:
1. **Tier 1 (Outer Tenant Boundary)**: Enforced via PostgreSQL Row-Level Security on `tenant_id = current_setting("app.tenant_id", true)::uuid`. Every query runs through `TenantDbService` in a transaction that sets `app.tenant_id`.
2. **Tier 2 (Inner Branch Boundary)**: Enforced via supplementary PostgreSQL RLS policies on branch-scoped tables:
   ```sql
   CREATE POLICY "<table>_branch_isolation_policy" ON "<table>"
     FOR ALL
     USING (
       "tenant_id" = NULLIF(current_setting("app.tenant_id", true), "")::uuid
       AND (
         NULLIF(current_setting("app.is_org_wide", true), "")::boolean = true
         OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting("app.branch_ids", true), ""), ","))
       )
     )
     WITH CHECK (
       "tenant_id" = NULLIF(current_setting("app.tenant_id", true), "")::uuid
       AND (
         NULLIF(current_setting("app.is_org_wide", true), "")::boolean = true
         OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting("app.branch_ids", true), ""), ","))
       )
     );
   ```

### Transaction Session Variables:
- `app.tenant_id` (UUID): Authenticated tenant ID from verified JWT (mandatory).
- `app.user_id` (UUID): Authenticated user ID (for audit logs).
- `app.branch_ids` (Text, comma-separated UUIDs): The allowed branch IDs for the active user session.
- `app.is_org_wide` (Boolean): Set to `"true"` for organization-wide roles (Tenant Owner, Principal, Super Admin) or default single-tenant contexts. Set to `"false"` when operating under branch-scoped constraints.
- If `app.branch_ids` is unset/empty and `app.is_org_wide` is not `"true"`, `string_to_array` evaluates to NULL, and the query returns **0 rows**, ensuring secure deny-by-default behavior.

---

## 4. Comprehensive Table Classification (All 289 Existing Models)

Every table in the database schema is explicitly categorized into one of three tiers:
1. **Platform Master Tables (6)**: Cross-tenant administrative tables managed only by platform super-admins.
2. **Organization-Wide Tables (62)**: Shared institutional policies, curriculum templates, financial chart of accounts, branding, and user authentication masters.
3. **Branch-Scoped Tables (221)**: Campus-specific operations, student enrollments, sections, attendance, fees, physical assets, devices, and inventory.

### Platform-Level Tables (Non-Tenant-Owned, No RLS)

| # | Model | Table Name | Scope | Description |
|---|---|---|---|---|
| 1 | `Tenant` | `tenants` | Platform | Platform master entity |
| 2 | `Permission` | `permissions` | Platform | Platform master entity |
| 3 | `FeatureFlag` | `feature_flags` | Platform | Platform master entity |
| 4 | `SuperAdmin` | `super_admins` | Platform | Platform master entity |
| 5 | `SuperAdminSession` | `super_admin_sessions` | Platform | Platform master entity |
| 6 | `ImpersonationSession` | `impersonation_sessions` | Platform | Platform master entity |

### Organization-Wide Tables (Tenant-Scoped, Shared Across All Branches)

| # | Model | Table Name | Scope | Description |
|---|---|---|---|---|
| 1 | `Role` | `roles` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 2 | `RolePermission` | `role_permissions` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 3 | `User` | `users` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 4 | `AuditLog` | `audit_logs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 5 | `Invitation` | `invitations` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 6 | `RefreshToken` | `refresh_tokens` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 7 | `PasswordResetToken` | `password_reset_tokens` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 8 | `LoginAttempt` | `login_attempts` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 9 | `TwoFactorRecoveryCode` | `two_factor_recovery_codes` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 10 | `AcademicYear` | `academic_years` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 11 | `Term` | `terms` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 12 | `Level` | `levels` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 13 | `Shift` | `shifts` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 14 | `Department` | `departments` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 15 | `SubjectGroup` | `subject_groups` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 16 | `Subject` | `subjects` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 17 | `LevelSubject` | `level_subjects` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 18 | `GradeScale` | `grade_scales` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 19 | `GradeScaleRow` | `grade_scale_rows` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 20 | `GradingPolicy` | `grading_policies` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 21 | `FeeHead` | `fee_heads` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 22 | `StudentCategory` | `student_categories` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 23 | `FeePlan` | `fee_plans` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 24 | `FeePlanItem` | `fee_plan_items` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 25 | `InstallmentSchedule` | `installment_schedules` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 26 | `DiscountRule` | `discount_rules` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 27 | `LateFineRule` | `late_fine_rules` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 28 | `TenantBranding` | `tenant_brandings` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 29 | `Guardian` | `guardians` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 30 | `SmsWallet` | `sms_wallets` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 31 | `SmsWalletLedger` | `sms_wallet_ledger` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 32 | `NotificationTemplate` | `notification_templates` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 33 | `NotificationLog` | `notification_logs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 34 | `NotificationOptOut` | `notification_opt_outs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 35 | `AttendanceHoliday` | `attendance_holidays` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 36 | `StaffLeaveType` | `staff_leave_types` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 37 | `PromotionRule` | `promotion_rules` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 38 | `WelfareRetentionPolicy` | `welfare_retention_policies` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 39 | `MessagingConfig` | `messaging_configs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 40 | `AcademicProgram` | `academic_programs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 41 | `Curriculum` | `curriculums` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 42 | `CurriculumCourse` | `curriculum_courses` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 43 | `CoursePrerequisite` | `course_prerequisites` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 44 | `SubjectCombination` | `subject_combinations` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 45 | `SalaryStructure` | `salary_structures` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 46 | `LibraryCategory` | `library_categories` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 47 | `LibraryFineRule` | `library_fine_rules` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 48 | `TransportConfig` | `transport_configs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 49 | `CanteenMenuItem` | `canteen_menu_items` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 50 | `InventorySupplier` | `inventory_suppliers` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 51 | `CmsCustomDomain` | `cms_custom_domains` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 52 | `HrLeaveTypeConfig` | `hr_leave_type_configs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 53 | `RecruitmentConfig` | `recruitment_configs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 54 | `AccountChart` | `account_charts` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 55 | `AccountingPeriod` | `accounting_periods` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 56 | `PeriodReopenLog` | `period_reopen_logs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 57 | `PostingRuleConfig` | `posting_rule_configs` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 58 | `PostingFailureReview` | `posting_failure_reviews` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 59 | `AssetCategory` | `asset_categories` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 60 | `AiTenantSetting` | `ai_tenant_settings` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 61 | `AiUsage` | `ai_usage` | Organization | Master governance, curriculum, chart of accounts, or user identity |
| 62 | `AiDraft` | `ai_drafts` | Organization | Master governance, curriculum, chart of accounts, or user identity |

### Branch-Scoped Tables (Tenant-Scoped AND Branch-Scoped via RLS)

| # | Model | Table Name | Scope | Description |
|---|---|---|---|---|
| 1 | `UserRole` | `user_roles` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 2 | `Section` | `sections` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 3 | `SectionSubjectTeacher` | `section_subject_teachers` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 4 | `Teacher` | `teachers` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 5 | `Student` | `students` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 6 | `StudentGuardian` | `student_guardians` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 7 | `StudentEnrollment` | `student_enrollments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 8 | `ImportBatch` | `import_batches` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 9 | `AdmissionCycle` | `admission_cycles` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 10 | `AdmissionApplication` | `admission_applications` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 11 | `AdmissionDocument` | `admission_documents` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 12 | `AdmissionWorkflowLog` | `admission_workflow_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 13 | `AdmissionMeritList` | `admission_merit_lists` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 14 | `AttendanceSetting` | `attendance_settings` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 15 | `StudentAttendanceRecord` | `student_attendance_records` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 16 | `StaffAttendanceRecord` | `staff_attendance_records` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 17 | `StaffLeaveBalance` | `staff_leave_balances` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 18 | `StaffLeaveRequest` | `staff_leave_requests` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 19 | `QrAttendanceScan` | `qr_attendance_scans` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 20 | `ReceiptCounter` | `receipt_counters` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 21 | `Invoice` | `invoices` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 22 | `InvoiceLine` | `invoice_lines` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 23 | `Payment` | `payments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 24 | `PaymentAllocation` | `payment_allocations` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 25 | `StudentLedgerEntry` | `student_ledger_entries` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 26 | `AdjustmentRequest` | `adjustment_requests` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 27 | `CashBookClosing` | `cash_book_closings` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 28 | `Exam` | `exams` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 29 | `ExamSchedule` | `exam_schedules` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 30 | `ExamMarksSubmission` | `exam_marks_submissions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 31 | `ExamMark` | `exam_marks` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 32 | `ExamResult` | `exam_results` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 33 | `ExamResultAmendment` | `exam_result_amendments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 34 | `PromotionBatch` | `promotion_batches` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 35 | `PromotionStudentAction` | `promotion_student_actions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 36 | `CertificateCounter` | `certificate_counters` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 37 | `CertificateTemplate` | `certificate_templates` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 38 | `CertificateRecord` | `certificate_records` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 39 | `IdCardRecord` | `id_card_records` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 40 | `DisciplineIncident` | `discipline_incidents` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 41 | `StudentHealthRecord` | `student_health_records` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 42 | `HealthUpdateRequest` | `health_update_requests` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 43 | `CounselingSession` | `counseling_sessions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 44 | `CounselingBreakGlass` | `counseling_break_glass_accesses` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 45 | `WelfareAccessLog` | `welfare_access_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 46 | `KgDiaryTemplate` | `kg_diary_templates` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 47 | `KgDailyDiaryEntry` | `kg_daily_diary_entries` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 48 | `KgAssessmentDomain` | `kg_assessment_domains` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 49 | `KgAssessmentSkill` | `kg_assessment_skills` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 50 | `KgStudentMilestone` | `kg_student_milestones` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 51 | `KgMediaConsent` | `kg_media_consents` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 52 | `KgClassAlbum` | `kg_class_albums` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 53 | `KgMediaItem` | `kg_media_items` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 54 | `KgMediaTag` | `kg_media_tags` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 55 | `KgMediaAccessLog` | `kg_media_access_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 56 | `KgAuthorizedPickup` | `kg_authorized_pickups` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 57 | `KgPickupOtpToken` | `kg_pickup_otp_tokens` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 58 | `KgPickupLog` | `kg_pickup_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 59 | `MadrasaHalaqa` | `madrasa_halaqat` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 60 | `MadrasaHalaqaStudent` | `madrasa_halaqa_students` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 61 | `MadrasaHifzRecord` | `madrasa_hifz_records` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 62 | `MadrasaHifzMilestone` | `madrasa_hifz_milestones` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 63 | `HostelBuilding` | `hostel_buildings` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 64 | `HostelRoom` | `hostel_rooms` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 65 | `HostelBed` | `hostel_beds` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 66 | `HostelBedAllocation` | `hostel_bed_allocations` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 67 | `HostelAllocationHistory` | `hostel_allocation_histories` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 68 | `HostelMealPlan` | `hostel_meal_plans` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 69 | `HostelMealAttendance` | `hostel_meal_attendances` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 70 | `HostelVisitorLog` | `hostel_visitor_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 71 | `HostelOutpassRequest` | `hostel_outpass_requests` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 72 | `HostelNightAttendance` | `hostel_night_attendances` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 73 | `HostelIncident` | `hostel_incidents` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 74 | `Notice` | `notices` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 75 | `NoticeAttachment` | `notice_attachments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 76 | `NoticeVersion` | `notice_versions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 77 | `NoticeReadReceipt` | `notice_read_receipts` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 78 | `CalendarEvent` | `calendar_events` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 79 | `EventRsvp` | `event_rsvps` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 80 | `EventCalendarFeedToken` | `event_calendar_feed_tokens` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 81 | `Conversation` | `conversations` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 82 | `ConversationMessage` | `conversation_messages` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 83 | `MessageAttachment` | `message_attachments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 84 | `MessageReport` | `message_reports` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 85 | `UserBlock` | `user_blocks` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 86 | `Complaint` | `complaints` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 87 | `ComplaintAttachment` | `complaint_attachments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 88 | `ComplaintNote` | `complaint_notes` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 89 | `VisitorLog` | `visitor_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 90 | `VisitorBlacklist` | `visitor_blacklists` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 91 | `CourseOffering` | `course_offerings` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 92 | `RegistrationWindow` | `registration_windows` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 93 | `StudentCourseRegistration` | `student_course_registrations` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 94 | `RegistrationAuditLog` | `registration_audit_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 95 | `StudentSemesterResult` | `student_semester_results` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 96 | `StudentCourseGrade` | `student_course_grades` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 97 | `SemesterResultAmendment` | `semester_result_amendments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 98 | `AcademicTranscript` | `academic_transcripts` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 99 | `TranscriptSequence` | `transcript_sequences` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 100 | `StudentSubjectChoice` | `student_subject_choices` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 101 | `BoardRegistration` | `board_registrations` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 102 | `FormFillupWindow` | `form_fillup_windows` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 103 | `ExamFormFillup` | `exam_form_fillups` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 104 | `AdmitCard` | `admit_cards` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 105 | `AdmitCardReissueLog` | `admit_card_reissue_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 106 | `FormFillupExportLog` | `form_fillup_export_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 107 | `AdmitCardSequence` | `admit_card_sequences` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 108 | `TimetableRoom` | `timetable_rooms` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 109 | `TimetableShift` | `timetable_shifts` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 110 | `TimetablePeriod` | `timetable_periods` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 111 | `TeacherAvailability` | `teacher_availabilities` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 112 | `TeachingLoad` | `teaching_loads` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 113 | `Timetable` | `timetables` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 114 | `TimetableSlot` | `timetable_slots` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 115 | `SubstituteTeacherAssignment` | `substitute_teacher_assignments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 116 | `TimetableAuditLog` | `timetable_audit_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 117 | `Device` | `devices` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 118 | `DeviceNonce` | `device_nonces` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 119 | `DevicePersonMapping` | `device_person_mappings` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 120 | `DeviceCardEnrollment` | `device_card_enrollments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 121 | `DeviceAttendanceEvent` | `device_attendance_events` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 122 | `DeviceEventAnomaly` | `device_event_anomalies` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 123 | `EmployeeSalaryAssignment` | `employee_salary_assignments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 124 | `EmployeeLoan` | `employee_loans` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 125 | `EmployeeLoanRepayment` | `employee_loan_repayments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 126 | `PayrollRun` | `payroll_runs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 127 | `PayrollRunItem` | `payroll_run_items` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 128 | `SalaryViewLog` | `salary_view_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 129 | `LibraryBook` | `library_books` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 130 | `LibraryCopy` | `library_copies` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 131 | `LibraryMember` | `library_members` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 132 | `LibraryIssue` | `library_issues` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 133 | `LibraryReservation` | `library_reservations` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 134 | `TransportRoute` | `transport_routes` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 135 | `TransportStop` | `transport_stops` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 136 | `TransportVehicle` | `transport_vehicles` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 137 | `TransportStaff` | `transport_staff` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 138 | `TransportStudentAssignment` | `transport_student_assignments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 139 | `TransportTrip` | `transport_trips` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 140 | `TransportAttendance` | `transport_attendances` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 141 | `TransportTracker` | `transport_trackers` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 142 | `TransportTrackerNonce` | `transport_tracker_nonces` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 143 | `TransportLocationTrail` | `transport_location_trails` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 144 | `TransportAlert` | `transport_alerts` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 145 | `CanteenWallet` | `canteen_wallets` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 146 | `CanteenWalletLedger` | `canteen_wallet_ledger` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 147 | `CanteenSale` | `canteen_sales` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 148 | `CanteenSaleItem` | `canteen_sale_items` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 149 | `CanteenDailyRegister` | `canteen_daily_registers` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 150 | `InventoryStore` | `inventory_stores` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 151 | `InventoryItem` | `inventory_items` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 152 | `InventoryStoreStock` | `inventory_store_stocks` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 153 | `InventoryPurchaseRequest` | `inventory_purchase_requests` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 154 | `InventoryPurchaseRequestItem` | `inventory_purchase_request_items` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 155 | `InventoryStockTransaction` | `inventory_stock_transactions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 156 | `CmsPage` | `cms_pages` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 157 | `CmsPageVersion` | `cms_page_versions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 158 | `CmsNews` | `cms_news` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 159 | `CmsGalleryAlbum` | `cms_gallery_albums` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 160 | `CmsGalleryItem` | `cms_gallery_items` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 161 | `CmsStaffProfile` | `cms_staff_profiles` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 162 | `CmsAdmissionInfo` | `cms_admission_info` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 163 | `CmsContactInfo` | `cms_contact_info` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 164 | `HrStaffProfile` | `hr_staff_profiles` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 165 | `HrServiceRecord` | `hr_service_records` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 166 | `HrDocument` | `hr_documents` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 167 | `HrDocumentAccessLog` | `hr_document_access_logs` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 168 | `HrLeaveBalanceRecord` | `hr_leave_balance_records` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 169 | `HrLeaveApplication` | `hr_leave_applications` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 170 | `HrLeaveApprovalChain` | `hr_leave_approval_chains` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 171 | `HrPerformanceCycle` | `hr_performance_cycles` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 172 | `HrPerformanceReview` | `hr_performance_reviews` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 173 | `RecruitmentJobPost` | `recruitment_job_posts` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 174 | `RecruitmentApplicant` | `recruitment_applicants` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 175 | `RecruitmentInterviewNote` | `recruitment_interview_notes` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 176 | `RecruitmentOfferLetter` | `recruitment_offer_letters` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 177 | `VoucherCounter` | `voucher_counters` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 178 | `JournalEntry` | `journal_entries` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 179 | `JournalEntryLine` | `journal_entry_lines` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 180 | `VoucherAttachment` | `voucher_attachments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 181 | `DepartmentBudget` | `department_budgets` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 182 | `BankAccountStatement` | `bank_account_statements` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 183 | `BankStatementLine` | `bank_statement_lines` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 184 | `ScholarshipScheme` | `scholarship_schemes` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 185 | `ScholarshipApplication` | `scholarship_applications` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 186 | `ScholarshipDisbursement` | `scholarship_disbursements` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 187 | `DonationFund` | `donation_funds` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 188 | `Donor` | `donors` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 189 | `DonationReceipt` | `donation_receipts` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 190 | `Asset` | `assets` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 191 | `AssetDocument` | `asset_documents` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 192 | `AssetAssignmentHistory` | `asset_assignment_histories` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 193 | `AssetVerificationSession` | `asset_verification_sessions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 194 | `AssetVerificationRecord` | `asset_verification_records` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 195 | `AssetDepreciationEntry` | `asset_depreciation_entries` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 196 | `AssetDisposalRequest` | `asset_disposal_requests` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 197 | `AssetMaintenanceRequest` | `asset_maintenance_requests` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 198 | `AssetPreventiveSchedule` | `asset_preventive_schedules` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 199 | `FacilityRoomBooking` | `facility_room_bookings` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 200 | `LmsCourse` | `lms_courses` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 201 | `LmsModule` | `lms_modules` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 202 | `LmsLesson` | `lms_lessons` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 203 | `LmsLessonAttachment` | `lms_lesson_attachments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 204 | `LmsLessonProgress` | `lms_lesson_progresses` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 205 | `LmsAssignment` | `lms_assignments` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 206 | `LmsSubmission` | `lms_submissions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 207 | `LmsLiveSession` | `lms_live_sessions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 208 | `LmsLiveSessionAttendance` | `lms_live_session_attendances` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 209 | `LmsDiscussionQuestion` | `lms_discussion_questions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 210 | `LmsDiscussionReply` | `lms_discussion_replies` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 211 | `LmsDiscussionReport` | `lms_discussion_reports` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 212 | `QuestionBankItem` | `question_bank_items` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 213 | `QuestionAnswerKey` | `question_answer_keys` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 214 | `OnlineExam` | `online_exams` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 215 | `OnlineExamQuestionRule` | `online_exam_question_rules` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 216 | `OnlineExamQuestion` | `online_exam_questions` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 217 | `OnlineExamAttempt` | `online_exam_attempts` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 218 | `OnlineExamAnswer` | `online_exam_answers` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 219 | `OnlineExamCheatingSignal` | `online_exam_cheating_signals` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 220 | `OnlineExamQuestionStat` | `online_exam_question_stats` | Branch | Campus operational data, students, sections, fees, staff, physical assets |
| 221 | `RiskSnapshot` | `risk_snapshots` | Branch | Campus operational data, students, sections, fees, staff, physical assets |


---

## 5. Branch Data Model & Schema Details

### The `branches` Table
```prisma
model Branch {
  id         String       @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId   String       @map("tenant_id") @db.Uuid
  nameBn     String       @map("name_bn") @db.VarChar(255)
  nameEn     String       @map("name_en") @db.VarChar(255)
  code       String       @map("code") @db.VarChar(50)
  address    Json?        @db.JsonB
  status     BranchStatus @default(ACTIVE)
  isDefault  Boolean      @default(false) @map("is_default")
  headUserId String?      @map("head_user_id") @db.Uuid
  createdAt  DateTime     @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt  DateTime     @updatedAt @map("updated_at") @db.Timestamptz(6)
  deletedAt  DateTime?    @map("deleted_at") @db.Timestamptz(6)

  tenant     Tenant       @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  headUser   User?        @relation("BranchHead", fields: [tenantId, headUserId], references: [tenantId, id], onDelete: SetNull)

  @@unique([tenantId, id])
  @@unique([tenantId, code])
  @@index([tenantId, status])
  @@map("branches")
}
```

---

## 6. Migration and Backfill Strategy

To ensure zero downtime and support large existing production databases without lock escalation:
1. **Step 1: Create `branches` Table**: Deploy migration with RLS enabled and forced on `tenant_id`.
2. **Step 2: Seed Default Branches**: For every existing tenant, insert a default branch:
   ```sql
   INSERT INTO "branches" ("id", "tenant_id", "name_bn", "name_en", "code", "is_default", "status")
   SELECT gen_random_uuid(), "id", 'প্রধান শাখা, 'Main Campus, 'MAIN, true, 'ACTIVE'
   FROM "tenants"
   ON CONFLICT ("tenant_id", "code") DO NOTHING;
   ```
3. **Step 3: Add Nullable `branch_id`**: Add column `branch_id UUID NULL` to branch-scoped tables.
4. **Step 4: Batch Backfill**: Backfill existing rows with their tenant's default branch ID:
   ```sql
   UPDATE "students" s
   SET "branch_id" = b."id"
   FROM "branches" b
   WHERE b."tenant_id" = s."tenant_id" AND b."is_default" = true
   AND s."branch_id" IS NULL;
   ```
5. **Step 5: Enforce Foreign Key & NOT NULL**:
   - Add composite foreign key: `FOREIGN KEY ("tenant_id", "branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE CASCADE`.
   - Alter column `branch_id` to `SET NOT NULL`.
6. **Step 6: Composite Indexes**: Create indexes starting with `("tenant_id", "branch_id", ...)` for index-only scans and optimal RLS performance.
7. **Step 7: Reversible Down Migration**: Provide reverse steps (drop policies, drop constraints, drop column, drop table) tested against realistic data volume.

---

## 7. Cross-Branch Operations

### 7.1 Cross-Branch Student Transfers
- Cross-branch transfers are managed by `BranchTransferService`.
- All transfers create an immutable audit record in `student_transfers`:
  - `from_branch_id`, `to_branch_id`, `student_id`, `reason`, `transferred_by`, `transferred_at`.
- Fee balance policy:
  - Any unpaid invoices in the origin branch can be closed or transferred as opening ledger entries in the destination branch.
- History: Previous academic years, attendance records, and exam results remain linked to the historical branch where they were earned.

### 7.2 Shared Teachers Across Multiple Branches
- Teachers maintain a primary branch in `teachers` and multi-branch teaching schedules via `teacher_branch_assignments`.
- When a teacher logs in, their allowed branch set includes all assigned campuses, allowing them to record attendance and enter exam marks only for their assigned sections.

### 7.3 Consolidated Organization Owner Dashboard
- Organization owners, governing bodies, and principals can query consolidated totals (total student body, total fee collection, overall attendance) across all branches.
- Implemented via `OrgDashboardService` using an audited organization-scope transaction (`isOrgWide: true`).
- Audit requirement: Every organization-level aggregation logs an audit trail event with reason `ORG_CONSOLIDATED_METRICS_QUERY`.

---

## 8. Consequences & Tradeoffs

### Positive:
- **Zero Leakage**: Strict database-level isolation between campuses prevents unauthorized staff from viewing data of other branches.
- **Single-Campus Compatibility**: Default branch backfill ensures existing tenants and tests run without any modifications.
- **Enterprise Scalability**: Supports institutional networks of 10+ campuses with centralized financial control and decentralized campus operations.

### Tradeoffs & Mitigation:
- **Index Overhead**: Adding `branch_id` to composite indexes adds minor storage overhead, mitigated by composite indexes that simultaneously satisfy foreign key validation and RLS predicates.
- **Session Configuration Complexity**: All database queries must configure `app.branch_ids` in addition to `app.tenant_id`. This is fully encapsulated within `TenantDbService`, eliminating developer error.
