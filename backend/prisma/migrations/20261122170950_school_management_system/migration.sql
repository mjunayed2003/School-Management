/*
  Warnings:

  - A unique constraint covering the columns `[form_fillup_id]` on the table `admit_cards` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[tracking_code]` on the table `complaints` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[question_id]` on the table `question_answer_keys` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "academic_programs" DROP CONSTRAINT "fk_academic_programs_department";

-- DropForeignKey
ALTER TABLE "academic_programs" DROP CONSTRAINT "fk_academic_programs_tenant";

-- DropForeignKey
ALTER TABLE "academic_transcripts" DROP CONSTRAINT "fk_academic_transcripts_curriculum";

-- DropForeignKey
ALTER TABLE "academic_transcripts" DROP CONSTRAINT "fk_academic_transcripts_tenant";

-- DropForeignKey
ALTER TABLE "academic_years" DROP CONSTRAINT "academic_years_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "admit_card_reissue_logs" DROP CONSTRAINT "fk_admit_card_reissue_logs_card";

-- DropForeignKey
ALTER TABLE "admit_card_reissue_logs" DROP CONSTRAINT "fk_admit_card_reissue_logs_tenant";

-- DropForeignKey
ALTER TABLE "admit_card_sequences" DROP CONSTRAINT "fk_admit_card_sequences_tenant";

-- DropForeignKey
ALTER TABLE "admit_cards" DROP CONSTRAINT "fk_admit_cards_form_fillup";

-- DropForeignKey
ALTER TABLE "admit_cards" DROP CONSTRAINT "fk_admit_cards_tenant";

-- DropForeignKey
ALTER TABLE "asset_assignment_histories" DROP CONSTRAINT "fk_asset_assignment_histories_asset";

-- DropForeignKey
ALTER TABLE "asset_assignment_histories" DROP CONSTRAINT "fk_asset_assignment_histories_tenant";

-- DropForeignKey
ALTER TABLE "asset_categories" DROP CONSTRAINT "fk_asset_categories_tenant";

-- DropForeignKey
ALTER TABLE "asset_depreciation_entries" DROP CONSTRAINT "fk_asset_depreciation_entries_asset";

-- DropForeignKey
ALTER TABLE "asset_depreciation_entries" DROP CONSTRAINT "fk_asset_depreciation_entries_journal";

-- DropForeignKey
ALTER TABLE "asset_depreciation_entries" DROP CONSTRAINT "fk_asset_depreciation_entries_tenant";

-- DropForeignKey
ALTER TABLE "asset_disposal_requests" DROP CONSTRAINT "fk_asset_disposal_requests_asset";

-- DropForeignKey
ALTER TABLE "asset_disposal_requests" DROP CONSTRAINT "fk_asset_disposal_requests_journal";

-- DropForeignKey
ALTER TABLE "asset_disposal_requests" DROP CONSTRAINT "fk_asset_disposal_requests_tenant";

-- DropForeignKey
ALTER TABLE "asset_documents" DROP CONSTRAINT "fk_asset_documents_asset";

-- DropForeignKey
ALTER TABLE "asset_documents" DROP CONSTRAINT "fk_asset_documents_tenant";

-- DropForeignKey
ALTER TABLE "asset_maintenance_requests" DROP CONSTRAINT "fk_asset_maintenance_requests_asset";

-- DropForeignKey
ALTER TABLE "asset_maintenance_requests" DROP CONSTRAINT "fk_asset_maintenance_requests_tenant";

-- DropForeignKey
ALTER TABLE "asset_preventive_schedules" DROP CONSTRAINT "fk_asset_preventive_schedules_asset";

-- DropForeignKey
ALTER TABLE "asset_preventive_schedules" DROP CONSTRAINT "fk_asset_preventive_schedules_category";

-- DropForeignKey
ALTER TABLE "asset_preventive_schedules" DROP CONSTRAINT "fk_asset_preventive_schedules_tenant";

-- DropForeignKey
ALTER TABLE "asset_verification_records" DROP CONSTRAINT "fk_asset_verification_records_asset";

-- DropForeignKey
ALTER TABLE "asset_verification_records" DROP CONSTRAINT "fk_asset_verification_records_session";

-- DropForeignKey
ALTER TABLE "asset_verification_records" DROP CONSTRAINT "fk_asset_verification_records_tenant";

-- DropForeignKey
ALTER TABLE "asset_verification_sessions" DROP CONSTRAINT "fk_asset_verification_sessions_tenant";

-- DropForeignKey
ALTER TABLE "assets" DROP CONSTRAINT "fk_assets_category";

-- DropForeignKey
ALTER TABLE "assets" DROP CONSTRAINT "fk_assets_room";

-- DropForeignKey
ALTER TABLE "assets" DROP CONSTRAINT "fk_assets_tenant";

-- DropForeignKey
ALTER TABLE "audit_logs" DROP CONSTRAINT "audit_logs_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "board_registrations" DROP CONSTRAINT "fk_board_registrations_tenant";

-- DropForeignKey
ALTER TABLE "branches" DROP CONSTRAINT "branches_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "branches" DROP CONSTRAINT "branches_tenant_id_head_user_id_fkey";

-- DropForeignKey
ALTER TABLE "calendar_events" DROP CONSTRAINT "fk_calendar_events_tenant";

-- DropForeignKey
ALTER TABLE "complaint_attachments" DROP CONSTRAINT "fk_complaint_attachments_complaint";

-- DropForeignKey
ALTER TABLE "complaint_notes" DROP CONSTRAINT "fk_complaint_notes_complaint";

-- DropForeignKey
ALTER TABLE "complaints" DROP CONSTRAINT "fk_complaints_tenant";

-- DropForeignKey
ALTER TABLE "conversation_messages" DROP CONSTRAINT "fk_conversation_messages_conversation";

-- DropForeignKey
ALTER TABLE "conversations" DROP CONSTRAINT "fk_conversations_tenant";

-- DropForeignKey
ALTER TABLE "counseling_break_glass_accesses" DROP CONSTRAINT "counseling_break_glass_accesses_principal_fkey";

-- DropForeignKey
ALTER TABLE "counseling_break_glass_accesses" DROP CONSTRAINT "counseling_break_glass_accesses_student_fkey";

-- DropForeignKey
ALTER TABLE "counseling_break_glass_accesses" DROP CONSTRAINT "counseling_break_glass_accesses_tenant_fkey";

-- DropForeignKey
ALTER TABLE "counseling_sessions" DROP CONSTRAINT "counseling_sessions_counselor_fkey";

-- DropForeignKey
ALTER TABLE "counseling_sessions" DROP CONSTRAINT "counseling_sessions_student_fkey";

-- DropForeignKey
ALTER TABLE "counseling_sessions" DROP CONSTRAINT "counseling_sessions_tenant_fkey";

-- DropForeignKey
ALTER TABLE "course_offerings" DROP CONSTRAINT "fk_course_offerings_course";

-- DropForeignKey
ALTER TABLE "course_offerings" DROP CONSTRAINT "fk_course_offerings_tenant";

-- DropForeignKey
ALTER TABLE "course_prerequisites" DROP CONSTRAINT "fk_course_prerequisites_course";

-- DropForeignKey
ALTER TABLE "course_prerequisites" DROP CONSTRAINT "fk_course_prerequisites_tenant";

-- DropForeignKey
ALTER TABLE "curriculum_courses" DROP CONSTRAINT "fk_curriculum_courses_curriculum";

-- DropForeignKey
ALTER TABLE "curriculum_courses" DROP CONSTRAINT "fk_curriculum_courses_tenant";

-- DropForeignKey
ALTER TABLE "curriculums" DROP CONSTRAINT "fk_curriculums_program";

-- DropForeignKey
ALTER TABLE "curriculums" DROP CONSTRAINT "fk_curriculums_tenant";

-- DropForeignKey
ALTER TABLE "departments" DROP CONSTRAINT "departments_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "device_attendance_events" DROP CONSTRAINT "fk_device_attendance_events_device";

-- DropForeignKey
ALTER TABLE "device_attendance_events" DROP CONSTRAINT "fk_device_attendance_events_tenant";

-- DropForeignKey
ALTER TABLE "device_card_enrollments" DROP CONSTRAINT "fk_device_card_enrollments_student";

-- DropForeignKey
ALTER TABLE "device_card_enrollments" DROP CONSTRAINT "fk_device_card_enrollments_teacher";

-- DropForeignKey
ALTER TABLE "device_card_enrollments" DROP CONSTRAINT "fk_device_card_enrollments_tenant";

-- DropForeignKey
ALTER TABLE "device_event_anomalies" DROP CONSTRAINT "fk_device_event_anomalies_device";

-- DropForeignKey
ALTER TABLE "device_event_anomalies" DROP CONSTRAINT "fk_device_event_anomalies_tenant";

-- DropForeignKey
ALTER TABLE "device_nonces" DROP CONSTRAINT "fk_device_nonces_device";

-- DropForeignKey
ALTER TABLE "device_nonces" DROP CONSTRAINT "fk_device_nonces_tenant";

-- DropForeignKey
ALTER TABLE "device_person_mappings" DROP CONSTRAINT "fk_device_person_mappings_device";

-- DropForeignKey
ALTER TABLE "device_person_mappings" DROP CONSTRAINT "fk_device_person_mappings_student";

-- DropForeignKey
ALTER TABLE "device_person_mappings" DROP CONSTRAINT "fk_device_person_mappings_teacher";

-- DropForeignKey
ALTER TABLE "device_person_mappings" DROP CONSTRAINT "fk_device_person_mappings_tenant";

-- DropForeignKey
ALTER TABLE "devices" DROP CONSTRAINT "fk_devices_tenant";

-- DropForeignKey
ALTER TABLE "discipline_incidents" DROP CONSTRAINT "discipline_incidents_academic_year_fkey";

-- DropForeignKey
ALTER TABLE "discipline_incidents" DROP CONSTRAINT "discipline_incidents_reported_by_fkey";

-- DropForeignKey
ALTER TABLE "discipline_incidents" DROP CONSTRAINT "discipline_incidents_student_fkey";

-- DropForeignKey
ALTER TABLE "discipline_incidents" DROP CONSTRAINT "discipline_incidents_tenant_fkey";

-- DropForeignKey
ALTER TABLE "discount_rules" DROP CONSTRAINT "discount_rules_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "discount_rules" DROP CONSTRAINT "discount_rules_tenant_plan_fkey";

-- DropForeignKey
ALTER TABLE "discount_rules" DROP CONSTRAINT "discount_rules_tenant_student_cat_fkey";

-- DropForeignKey
ALTER TABLE "event_calendar_feed_tokens" DROP CONSTRAINT "fk_event_calendar_feed_tokens_tenant";

-- DropForeignKey
ALTER TABLE "event_rsvps" DROP CONSTRAINT "fk_event_rsvps_event";

-- DropForeignKey
ALTER TABLE "exam_form_fillups" DROP CONSTRAINT "fk_exam_form_fillups_choice";

-- DropForeignKey
ALTER TABLE "exam_form_fillups" DROP CONSTRAINT "fk_exam_form_fillups_combination";

-- DropForeignKey
ALTER TABLE "exam_form_fillups" DROP CONSTRAINT "fk_exam_form_fillups_tenant";

-- DropForeignKey
ALTER TABLE "exam_form_fillups" DROP CONSTRAINT "fk_exam_form_fillups_window";

-- DropForeignKey
ALTER TABLE "facility_room_bookings" DROP CONSTRAINT "fk_facility_room_bookings_room";

-- DropForeignKey
ALTER TABLE "facility_room_bookings" DROP CONSTRAINT "fk_facility_room_bookings_tenant";

-- DropForeignKey
ALTER TABLE "feature_flags" DROP CONSTRAINT "feature_flags_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_heads" DROP CONSTRAINT "fee_heads_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_plan_items" DROP CONSTRAINT "fee_plan_items_tenant_head_fkey";

-- DropForeignKey
ALTER TABLE "fee_plan_items" DROP CONSTRAINT "fee_plan_items_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_plan_items" DROP CONSTRAINT "fee_plan_items_tenant_level_fkey";

-- DropForeignKey
ALTER TABLE "fee_plan_items" DROP CONSTRAINT "fee_plan_items_tenant_plan_fkey";

-- DropForeignKey
ALTER TABLE "fee_plan_items" DROP CONSTRAINT "fee_plan_items_tenant_shift_fkey";

-- DropForeignKey
ALTER TABLE "fee_plan_items" DROP CONSTRAINT "fee_plan_items_tenant_student_cat_fkey";

-- DropForeignKey
ALTER TABLE "fee_plan_items" DROP CONSTRAINT "fee_plan_items_tenant_subject_grp_fkey";

-- DropForeignKey
ALTER TABLE "fee_plans" DROP CONSTRAINT "fee_plans_tenant_academic_year_fkey";

-- DropForeignKey
ALTER TABLE "fee_plans" DROP CONSTRAINT "fee_plans_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "form_fillup_export_logs" DROP CONSTRAINT "fk_form_fillup_export_logs_tenant";

-- DropForeignKey
ALTER TABLE "form_fillup_windows" DROP CONSTRAINT "fk_form_fillup_windows_tenant";

-- DropForeignKey
ALTER TABLE "grade_scale_rows" DROP CONSTRAINT "grade_scale_rows_scale_fkey";

-- DropForeignKey
ALTER TABLE "grade_scale_rows" DROP CONSTRAINT "grade_scale_rows_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "grade_scales" DROP CONSTRAINT "grade_scales_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "grading_policies" DROP CONSTRAINT "grading_policies_scale_fkey";

-- DropForeignKey
ALTER TABLE "grading_policies" DROP CONSTRAINT "grading_policies_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "guardians" DROP CONSTRAINT "guardians_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "guardians" DROP CONSTRAINT "guardians_tenant_id_user_id_fkey";

-- DropForeignKey
ALTER TABLE "health_update_requests" DROP CONSTRAINT "health_update_requests_requested_by_fkey";

-- DropForeignKey
ALTER TABLE "health_update_requests" DROP CONSTRAINT "health_update_requests_reviewed_by_fkey";

-- DropForeignKey
ALTER TABLE "health_update_requests" DROP CONSTRAINT "health_update_requests_student_fkey";

-- DropForeignKey
ALTER TABLE "health_update_requests" DROP CONSTRAINT "health_update_requests_tenant_fkey";

-- DropForeignKey
ALTER TABLE "hostel_allocation_histories" DROP CONSTRAINT "hostel_allocation_histories_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "hostel_bed_allocations" DROP CONSTRAINT "hostel_bed_allocations_tenant_bed_fkey";

-- DropForeignKey
ALTER TABLE "hostel_bed_allocations" DROP CONSTRAINT "hostel_bed_allocations_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "hostel_beds" DROP CONSTRAINT "hostel_beds_tenant_room_fkey";

-- DropForeignKey
ALTER TABLE "hostel_buildings" DROP CONSTRAINT "hostel_buildings_tenant_fkey";

-- DropForeignKey
ALTER TABLE "hostel_incidents" DROP CONSTRAINT "hostel_incidents_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "hostel_meal_attendances" DROP CONSTRAINT "hostel_meal_attendances_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "hostel_meal_plans" DROP CONSTRAINT "hostel_meal_plans_tenant_fkey";

-- DropForeignKey
ALTER TABLE "hostel_night_attendances" DROP CONSTRAINT "hostel_night_attendances_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "hostel_outpass_requests" DROP CONSTRAINT "hostel_outpass_requests_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "hostel_rooms" DROP CONSTRAINT "hostel_rooms_tenant_building_fkey";

-- DropForeignKey
ALTER TABLE "hostel_visitor_logs" DROP CONSTRAINT "hostel_visitor_logs_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "installment_schedules" DROP CONSTRAINT "installment_schedules_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "installment_schedules" DROP CONSTRAINT "installment_schedules_tenant_plan_fkey";

-- DropForeignKey
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_tenant_id_invited_by_fkey";

-- DropForeignKey
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_tenant_id_role_id_fkey";

-- DropForeignKey
ALTER TABLE "kg_assessment_domains" DROP CONSTRAINT "fk_kg_assessment_domains_tenant";

-- DropForeignKey
ALTER TABLE "kg_assessment_skills" DROP CONSTRAINT "fk_kg_assessment_skills_domain";

-- DropForeignKey
ALTER TABLE "kg_assessment_skills" DROP CONSTRAINT "fk_kg_assessment_skills_tenant";

-- DropForeignKey
ALTER TABLE "kg_authorized_pickups" DROP CONSTRAINT "fk_kg_authorized_pickups_student";

-- DropForeignKey
ALTER TABLE "kg_authorized_pickups" DROP CONSTRAINT "fk_kg_authorized_pickups_tenant";

-- DropForeignKey
ALTER TABLE "kg_class_albums" DROP CONSTRAINT "fk_kg_class_albums_section";

-- DropForeignKey
ALTER TABLE "kg_class_albums" DROP CONSTRAINT "fk_kg_class_albums_tenant";

-- DropForeignKey
ALTER TABLE "kg_daily_diary_entries" DROP CONSTRAINT "fk_kg_daily_diary_entries_section";

-- DropForeignKey
ALTER TABLE "kg_daily_diary_entries" DROP CONSTRAINT "fk_kg_daily_diary_entries_tenant";

-- DropForeignKey
ALTER TABLE "kg_diary_templates" DROP CONSTRAINT "fk_kg_diary_templates_tenant";

-- DropForeignKey
ALTER TABLE "kg_media_access_logs" DROP CONSTRAINT "fk_kg_media_access_logs_media_item";

-- DropForeignKey
ALTER TABLE "kg_media_access_logs" DROP CONSTRAINT "fk_kg_media_access_logs_tenant";

-- DropForeignKey
ALTER TABLE "kg_media_consents" DROP CONSTRAINT "fk_kg_media_consents_student";

-- DropForeignKey
ALTER TABLE "kg_media_consents" DROP CONSTRAINT "fk_kg_media_consents_tenant";

-- DropForeignKey
ALTER TABLE "kg_media_items" DROP CONSTRAINT "fk_kg_media_items_album";

-- DropForeignKey
ALTER TABLE "kg_media_items" DROP CONSTRAINT "fk_kg_media_items_section";

-- DropForeignKey
ALTER TABLE "kg_media_items" DROP CONSTRAINT "fk_kg_media_items_tenant";

-- DropForeignKey
ALTER TABLE "kg_media_tags" DROP CONSTRAINT "fk_kg_media_tags_media_item";

-- DropForeignKey
ALTER TABLE "kg_media_tags" DROP CONSTRAINT "fk_kg_media_tags_student";

-- DropForeignKey
ALTER TABLE "kg_media_tags" DROP CONSTRAINT "fk_kg_media_tags_tenant";

-- DropForeignKey
ALTER TABLE "kg_pickup_logs" DROP CONSTRAINT "fk_kg_pickup_logs_student";

-- DropForeignKey
ALTER TABLE "kg_pickup_logs" DROP CONSTRAINT "fk_kg_pickup_logs_tenant";

-- DropForeignKey
ALTER TABLE "kg_pickup_otp_tokens" DROP CONSTRAINT "fk_kg_pickup_otp_tokens_student";

-- DropForeignKey
ALTER TABLE "kg_pickup_otp_tokens" DROP CONSTRAINT "fk_kg_pickup_otp_tokens_tenant";

-- DropForeignKey
ALTER TABLE "kg_student_milestones" DROP CONSTRAINT "fk_kg_student_milestones_skill";

-- DropForeignKey
ALTER TABLE "kg_student_milestones" DROP CONSTRAINT "fk_kg_student_milestones_student";

-- DropForeignKey
ALTER TABLE "kg_student_milestones" DROP CONSTRAINT "fk_kg_student_milestones_tenant";

-- DropForeignKey
ALTER TABLE "late_fine_rules" DROP CONSTRAINT "late_fine_rules_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "late_fine_rules" DROP CONSTRAINT "late_fine_rules_tenant_plan_fkey";

-- DropForeignKey
ALTER TABLE "level_subjects" DROP CONSTRAINT "level_subjects_group_fkey";

-- DropForeignKey
ALTER TABLE "level_subjects" DROP CONSTRAINT "level_subjects_level_fkey";

-- DropForeignKey
ALTER TABLE "level_subjects" DROP CONSTRAINT "level_subjects_subject_fkey";

-- DropForeignKey
ALTER TABLE "level_subjects" DROP CONSTRAINT "level_subjects_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "levels" DROP CONSTRAINT "levels_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "login_attempts" DROP CONSTRAINT "login_attempts_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "madrasa_halaqa_students" DROP CONSTRAINT "madrasa_halaqa_students_tenant_halaqa_fkey";

-- DropForeignKey
ALTER TABLE "madrasa_halaqa_students" DROP CONSTRAINT "madrasa_halaqa_students_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "madrasa_halaqat" DROP CONSTRAINT "madrasa_halaqat_tenant_fkey";

-- DropForeignKey
ALTER TABLE "madrasa_hifz_milestones" DROP CONSTRAINT "madrasa_hifz_milestones_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "madrasa_hifz_records" DROP CONSTRAINT "madrasa_hifz_records_tenant_halaqa_fkey";

-- DropForeignKey
ALTER TABLE "madrasa_hifz_records" DROP CONSTRAINT "madrasa_hifz_records_tenant_student_fkey";

-- DropForeignKey
ALTER TABLE "message_attachments" DROP CONSTRAINT "fk_message_attachments_message";

-- DropForeignKey
ALTER TABLE "message_reports" DROP CONSTRAINT "fk_message_reports_conversation";

-- DropForeignKey
ALTER TABLE "message_reports" DROP CONSTRAINT "fk_message_reports_message";

-- DropForeignKey
ALTER TABLE "messaging_configs" DROP CONSTRAINT "fk_messaging_configs_tenant";

-- DropForeignKey
ALTER TABLE "notice_attachments" DROP CONSTRAINT "fk_notice_attachments_notice";

-- DropForeignKey
ALTER TABLE "notice_read_receipts" DROP CONSTRAINT "fk_notice_read_receipts_notice";

-- DropForeignKey
ALTER TABLE "notice_versions" DROP CONSTRAINT "fk_notice_versions_notice";

-- DropForeignKey
ALTER TABLE "notices" DROP CONSTRAINT "fk_notices_tenant";

-- DropForeignKey
ALTER TABLE "password_reset_tokens" DROP CONSTRAINT "password_reset_tokens_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "password_reset_tokens" DROP CONSTRAINT "password_reset_tokens_tenant_id_user_id_fkey";

-- DropForeignKey
ALTER TABLE "platform_invoices" DROP CONSTRAINT "platform_invoices_tenant_subscription_fkey";

-- DropForeignKey
ALTER TABLE "refresh_tokens" DROP CONSTRAINT "refresh_tokens_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "refresh_tokens" DROP CONSTRAINT "refresh_tokens_tenant_id_user_id_fkey";

-- DropForeignKey
ALTER TABLE "registration_audit_logs" DROP CONSTRAINT "fk_registration_audit_logs_tenant";

-- DropForeignKey
ALTER TABLE "registration_windows" DROP CONSTRAINT "fk_registration_windows_tenant";

-- DropForeignKey
ALTER TABLE "role_permissions" DROP CONSTRAINT "role_permissions_permission_id_fkey";

-- DropForeignKey
ALTER TABLE "role_permissions" DROP CONSTRAINT "role_permissions_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "role_permissions" DROP CONSTRAINT "role_permissions_tenant_id_role_id_fkey";

-- DropForeignKey
ALTER TABLE "roles" DROP CONSTRAINT "roles_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "section_subject_teachers" DROP CONSTRAINT "section_subject_teachers_section_fkey";

-- DropForeignKey
ALTER TABLE "section_subject_teachers" DROP CONSTRAINT "section_subject_teachers_subject_fkey";

-- DropForeignKey
ALTER TABLE "section_subject_teachers" DROP CONSTRAINT "section_subject_teachers_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "section_subject_teachers" DROP CONSTRAINT "section_subject_teachers_tenant_id_teacher_id_fkey";

-- DropForeignKey
ALTER TABLE "sections" DROP CONSTRAINT "sections_academic_year_fkey";

-- DropForeignKey
ALTER TABLE "sections" DROP CONSTRAINT "sections_level_fkey";

-- DropForeignKey
ALTER TABLE "sections" DROP CONSTRAINT "sections_shift_fkey";

-- DropForeignKey
ALTER TABLE "sections" DROP CONSTRAINT "sections_tenant_id_branch_id_fkey";

-- DropForeignKey
ALTER TABLE "sections" DROP CONSTRAINT "sections_tenant_id_class_teacher_id_fkey";

-- DropForeignKey
ALTER TABLE "sections" DROP CONSTRAINT "sections_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "semester_result_amendments" DROP CONSTRAINT "fk_result_amendments_grade";

-- DropForeignKey
ALTER TABLE "semester_result_amendments" DROP CONSTRAINT "fk_result_amendments_result";

-- DropForeignKey
ALTER TABLE "semester_result_amendments" DROP CONSTRAINT "fk_result_amendments_tenant";

-- DropForeignKey
ALTER TABLE "shifts" DROP CONSTRAINT "shifts_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "student_categories" DROP CONSTRAINT "student_categories_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "student_course_grades" DROP CONSTRAINT "fk_student_course_grades_course";

-- DropForeignKey
ALTER TABLE "student_course_grades" DROP CONSTRAINT "fk_student_course_grades_result";

-- DropForeignKey
ALTER TABLE "student_course_grades" DROP CONSTRAINT "fk_student_course_grades_tenant";

-- DropForeignKey
ALTER TABLE "student_course_registrations" DROP CONSTRAINT "fk_student_course_reg_course";

-- DropForeignKey
ALTER TABLE "student_course_registrations" DROP CONSTRAINT "fk_student_course_reg_offering";

-- DropForeignKey
ALTER TABLE "student_course_registrations" DROP CONSTRAINT "fk_student_course_reg_tenant";

-- DropForeignKey
ALTER TABLE "student_course_registrations" DROP CONSTRAINT "fk_student_course_reg_window";

-- DropForeignKey
ALTER TABLE "student_enrollments" DROP CONSTRAINT "student_enrollments_tenant_id_academic_year_id_fkey";

-- DropForeignKey
ALTER TABLE "student_enrollments" DROP CONSTRAINT "student_enrollments_tenant_id_branch_id_fkey";

-- DropForeignKey
ALTER TABLE "student_enrollments" DROP CONSTRAINT "student_enrollments_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "student_enrollments" DROP CONSTRAINT "student_enrollments_tenant_id_level_id_fkey";

-- DropForeignKey
ALTER TABLE "student_enrollments" DROP CONSTRAINT "student_enrollments_tenant_id_section_id_fkey";

-- DropForeignKey
ALTER TABLE "student_enrollments" DROP CONSTRAINT "student_enrollments_tenant_id_student_id_fkey";

-- DropForeignKey
ALTER TABLE "student_guardians" DROP CONSTRAINT "student_guardians_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "student_guardians" DROP CONSTRAINT "student_guardians_tenant_id_guardian_id_fkey";

-- DropForeignKey
ALTER TABLE "student_guardians" DROP CONSTRAINT "student_guardians_tenant_id_student_id_fkey";

-- DropForeignKey
ALTER TABLE "student_health_records" DROP CONSTRAINT "student_health_records_student_fkey";

-- DropForeignKey
ALTER TABLE "student_health_records" DROP CONSTRAINT "student_health_records_tenant_fkey";

-- DropForeignKey
ALTER TABLE "student_semester_results" DROP CONSTRAINT "fk_student_sem_results_curriculum";

-- DropForeignKey
ALTER TABLE "student_semester_results" DROP CONSTRAINT "fk_student_sem_results_tenant";

-- DropForeignKey
ALTER TABLE "student_subject_choices" DROP CONSTRAINT "fk_student_subject_choices_combination";

-- DropForeignKey
ALTER TABLE "student_subject_choices" DROP CONSTRAINT "fk_student_subject_choices_tenant";

-- DropForeignKey
ALTER TABLE "student_transfers" DROP CONSTRAINT "student_transfers_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "student_transfers" DROP CONSTRAINT "student_transfers_tenant_id_from_branch_id_fkey";

-- DropForeignKey
ALTER TABLE "student_transfers" DROP CONSTRAINT "student_transfers_tenant_id_student_id_fkey";

-- DropForeignKey
ALTER TABLE "student_transfers" DROP CONSTRAINT "student_transfers_tenant_id_to_branch_id_fkey";

-- DropForeignKey
ALTER TABLE "student_transfers" DROP CONSTRAINT "student_transfers_tenant_id_transferred_by_id_fkey";

-- DropForeignKey
ALTER TABLE "students" DROP CONSTRAINT "students_tenant_id_branch_id_fkey";

-- DropForeignKey
ALTER TABLE "students" DROP CONSTRAINT "students_tenant_id_category_id_fkey";

-- DropForeignKey
ALTER TABLE "students" DROP CONSTRAINT "students_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "students" DROP CONSTRAINT "students_tenant_id_user_id_fkey";

-- DropForeignKey
ALTER TABLE "subject_combinations" DROP CONSTRAINT "fk_subject_combinations_tenant";

-- DropForeignKey
ALTER TABLE "subject_groups" DROP CONSTRAINT "subject_groups_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "subjects" DROP CONSTRAINT "subjects_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "substitute_teacher_assignments" DROP CONSTRAINT "fk_substitute_assignments_period";

-- DropForeignKey
ALTER TABLE "substitute_teacher_assignments" DROP CONSTRAINT "fk_substitute_assignments_slot";

-- DropForeignKey
ALTER TABLE "substitute_teacher_assignments" DROP CONSTRAINT "fk_substitute_assignments_tenant";

-- DropForeignKey
ALTER TABLE "super_admin_sessions" DROP CONSTRAINT "super_admin_sessions_super_admin_id_fkey";

-- DropForeignKey
ALTER TABLE "teacher_availabilities" DROP CONSTRAINT "fk_teacher_availabilities_tenant";

-- DropForeignKey
ALTER TABLE "teacher_branch_assignments" DROP CONSTRAINT "teacher_branch_assignments_tenant_id_branch_id_fkey";

-- DropForeignKey
ALTER TABLE "teacher_branch_assignments" DROP CONSTRAINT "teacher_branch_assignments_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "teacher_branch_assignments" DROP CONSTRAINT "teacher_branch_assignments_tenant_id_teacher_id_fkey";

-- DropForeignKey
ALTER TABLE "teachers" DROP CONSTRAINT "teachers_tenant_id_branch_id_fkey";

-- DropForeignKey
ALTER TABLE "teachers" DROP CONSTRAINT "teachers_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "teachers" DROP CONSTRAINT "teachers_tenant_id_user_id_fkey";

-- DropForeignKey
ALTER TABLE "teaching_loads" DROP CONSTRAINT "fk_teaching_loads_tenant";

-- DropForeignKey
ALTER TABLE "tenant_brandings" DROP CONSTRAINT "tenant_brandings_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "terms" DROP CONSTRAINT "terms_academic_year_fkey";

-- DropForeignKey
ALTER TABLE "terms" DROP CONSTRAINT "terms_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "timetable_audit_logs" DROP CONSTRAINT "fk_timetable_audit_logs_tenant";

-- DropForeignKey
ALTER TABLE "timetable_audit_logs" DROP CONSTRAINT "fk_timetable_audit_logs_timetable";

-- DropForeignKey
ALTER TABLE "timetable_periods" DROP CONSTRAINT "fk_timetable_periods_shift";

-- DropForeignKey
ALTER TABLE "timetable_periods" DROP CONSTRAINT "fk_timetable_periods_tenant";

-- DropForeignKey
ALTER TABLE "timetable_rooms" DROP CONSTRAINT "fk_timetable_rooms_tenant";

-- DropForeignKey
ALTER TABLE "timetable_shifts" DROP CONSTRAINT "fk_timetable_shifts_tenant";

-- DropForeignKey
ALTER TABLE "timetable_slots" DROP CONSTRAINT "fk_timetable_slots_period";

-- DropForeignKey
ALTER TABLE "timetable_slots" DROP CONSTRAINT "fk_timetable_slots_room";

-- DropForeignKey
ALTER TABLE "timetable_slots" DROP CONSTRAINT "fk_timetable_slots_tenant";

-- DropForeignKey
ALTER TABLE "timetable_slots" DROP CONSTRAINT "fk_timetable_slots_timetable";

-- DropForeignKey
ALTER TABLE "timetables" DROP CONSTRAINT "fk_timetables_shift";

-- DropForeignKey
ALTER TABLE "timetables" DROP CONSTRAINT "fk_timetables_tenant";

-- DropForeignKey
ALTER TABLE "transcript_sequences" DROP CONSTRAINT "fk_transcript_sequences_tenant";

-- DropForeignKey
ALTER TABLE "two_factor_recovery_codes" DROP CONSTRAINT "two_factor_recovery_codes_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "two_factor_recovery_codes" DROP CONSTRAINT "two_factor_recovery_codes_tenant_id_user_id_fkey";

-- DropForeignKey
ALTER TABLE "user_blocks" DROP CONSTRAINT "fk_user_blocks_tenant";

-- DropForeignKey
ALTER TABLE "user_roles" DROP CONSTRAINT "user_roles_tenant_id_branch_id_fkey";

-- DropForeignKey
ALTER TABLE "user_roles" DROP CONSTRAINT "user_roles_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "user_roles" DROP CONSTRAINT "user_roles_tenant_id_role_id_fkey";

-- DropForeignKey
ALTER TABLE "user_roles" DROP CONSTRAINT "user_roles_tenant_id_user_id_fkey";

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "visitor_blacklists" DROP CONSTRAINT "fk_visitor_blacklists_tenant";

-- DropForeignKey
ALTER TABLE "visitor_logs" DROP CONSTRAINT "fk_visitor_logs_tenant";

-- DropForeignKey
ALTER TABLE "welfare_access_logs" DROP CONSTRAINT "welfare_access_logs_student_fkey";

-- DropForeignKey
ALTER TABLE "welfare_access_logs" DROP CONSTRAINT "welfare_access_logs_tenant_fkey";

-- DropForeignKey
ALTER TABLE "welfare_access_logs" DROP CONSTRAINT "welfare_access_logs_user_fkey";

-- DropForeignKey
ALTER TABLE "welfare_retention_policies" DROP CONSTRAINT "welfare_retention_policies_tenant_fkey";

-- DropIndex
DROP INDEX "academic_programs_tenant_type_idx";

-- DropIndex
DROP INDEX "admission_applications_tenant_id_idx";

-- DropIndex
DROP INDEX "admission_cycles_tenant_id_idx";

-- DropIndex
DROP INDEX "admission_documents_tenant_id_idx";

-- DropIndex
DROP INDEX "admission_merit_lists_tenant_id_idx";

-- DropIndex
DROP INDEX "admission_workflow_logs_tenant_id_idx";

-- DropIndex
DROP INDEX "curriculums_tenant_prog_idx";

-- DropIndex
DROP INDEX "exam_marks_tenant_id_idx";

-- DropIndex
DROP INDEX "exam_marks_submissions_tenant_id_idx";

-- DropIndex
DROP INDEX "exam_result_amendments_tenant_id_idx";

-- DropIndex
DROP INDEX "exam_results_tenant_id_idx";

-- DropIndex
DROP INDEX "exam_schedules_tenant_id_idx";

-- DropIndex
DROP INDEX "exams_tenant_id_idx";

-- DropIndex
DROP INDEX "import_batches_tenant_id_idx";

-- DropIndex
DROP INDEX "level_subjects_tenant_id_level_id_idx";

-- DropIndex
DROP INDEX "levels_tenant_id_order_index_idx";

-- DropIndex
DROP INDEX "section_subject_teachers_tenant_id_section_id_idx";

-- DropIndex
DROP INDEX "section_subject_teachers_tenant_id_teacher_id_idx";

-- DropIndex
DROP INDEX "sections_tenant_id_academic_year_id_idx";

-- DropIndex
DROP INDEX "sections_tenant_id_level_id_idx";

-- DropIndex
DROP INDEX "subjects_tenant_id_code_idx";

-- DropIndex
DROP INDEX "teachers_tenant_id_branch_id_idx";

-- DropIndex
DROP INDEX "terms_tenant_id_academic_year_id_idx";

-- AlterTable
ALTER TABLE "academic_programs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_transcripts" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_years" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "account_charts" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "accounting_periods" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "adjustment_requests" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "admission_applications" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "admission_cycles" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "admission_documents" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "admission_merit_lists" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "admit_cards" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "api_keys" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "asset_assignment_histories" RENAME CONSTRAINT "pk_asset_assignment_histories" TO "asset_assignment_histories_pkey";

-- AlterTable
ALTER TABLE "asset_categories" ALTER COLUMN "updated_at" DROP DEFAULT;
ALTER TABLE "asset_categories" RENAME CONSTRAINT "pk_asset_categories" TO "asset_categories_pkey";

-- AlterTable
ALTER TABLE "asset_depreciation_entries" RENAME CONSTRAINT "pk_asset_depreciation_entries" TO "asset_depreciation_entries_pkey";

-- AlterTable
ALTER TABLE "asset_disposal_requests" ALTER COLUMN "updated_at" DROP DEFAULT;
ALTER TABLE "asset_disposal_requests" RENAME CONSTRAINT "pk_asset_disposal_requests" TO "asset_disposal_requests_pkey";

-- AlterTable
ALTER TABLE "asset_documents" RENAME CONSTRAINT "pk_asset_documents" TO "asset_documents_pkey";

-- AlterTable
ALTER TABLE "asset_maintenance_requests" ALTER COLUMN "updated_at" DROP DEFAULT;
ALTER TABLE "asset_maintenance_requests" RENAME CONSTRAINT "pk_asset_maintenance_requests" TO "asset_maintenance_requests_pkey";

-- AlterTable
ALTER TABLE "asset_preventive_schedules" ALTER COLUMN "updated_at" DROP DEFAULT;
ALTER TABLE "asset_preventive_schedules" RENAME CONSTRAINT "pk_asset_preventive_schedules" TO "asset_preventive_schedules_pkey";

-- AlterTable
ALTER TABLE "asset_verification_records" RENAME CONSTRAINT "pk_asset_verification_records" TO "asset_verification_records_pkey";

-- AlterTable
ALTER TABLE "asset_verification_sessions" ALTER COLUMN "updated_at" DROP DEFAULT;
ALTER TABLE "asset_verification_sessions" RENAME CONSTRAINT "pk_asset_verification_sessions" TO "asset_verification_sessions_pkey";

-- AlterTable
ALTER TABLE "assets" ALTER COLUMN "updated_at" DROP DEFAULT;
ALTER TABLE "assets" RENAME CONSTRAINT "pk_assets" TO "assets_pkey";

-- AlterTable
ALTER TABLE "attendance_holidays" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "attendance_settings" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "board_registrations" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "branches" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "calendar_events" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "canteen_daily_registers" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "canteen_menu_items" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "canteen_sales" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "canteen_wallets" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "certificate_counters" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "certificate_records" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "certificate_templates" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "cms_admission_info" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "cms_contact_info" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "cms_custom_domains" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "cms_gallery_albums" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "cms_gallery_items" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "cms_news" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "cms_pages" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "cms_staff_profiles" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "complaints" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "conversation_messages" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "conversations" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "course_offerings" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "course_prerequisites" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "curriculum_courses" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "curriculums" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "department_budgets" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "departments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "device_card_enrollments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "device_event_anomalies" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "device_person_mappings" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "devices" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "discount_rules" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "donation_funds" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "donation_receipts" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "donors" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "exam_form_fillups" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "exam_marks" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "exam_marks_submissions" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "exam_result_amendments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "exam_results" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "exam_schedules" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "exams" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "facility_room_bookings" ALTER COLUMN "updated_at" DROP DEFAULT;
ALTER TABLE "facility_room_bookings" RENAME CONSTRAINT "pk_facility_room_bookings" TO "facility_room_bookings_pkey";

-- AlterTable
ALTER TABLE "feature_flags" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "fee_heads" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "fee_plan_items" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "fee_plans" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "form_fillup_windows" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "grade_scale_rows" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "grade_scales" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "grading_policies" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "guardians" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hostel_bed_allocations" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hostel_beds" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hostel_buildings" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hostel_meal_plans" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hostel_outpass_requests" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hostel_rooms" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hr_documents" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hr_leave_applications" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hr_leave_balance_records" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hr_leave_type_configs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hr_performance_cycles" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hr_performance_reviews" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hr_staff_profiles" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "id_card_records" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "import_batches" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "installment_schedules" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "inventory_items" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "inventory_purchase_requests" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "inventory_store_stocks" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "inventory_stores" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "inventory_suppliers" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "invitations" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "invoice_lines" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "invoices" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "journal_entries" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "kg_assessment_domains" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "kg_assessment_skills" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "kg_authorized_pickups" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "kg_class_albums" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "kg_daily_diary_entries" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "kg_diary_templates" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "kg_media_consents" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "kg_media_items" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "kg_student_milestones" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "late_fine_rules" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "legacy_migration_batches" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "level_subjects" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "levels" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "library_copies" ALTER COLUMN "acquired_at" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "lms_assignments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_courses" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_discussion_questions" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_discussion_replies" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_discussion_reports" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_lesson_attachments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_lesson_progresses" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_lessons" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_live_session_attendances" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_live_sessions" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_modules" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "lms_submissions" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "login_attempts" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "madrasa_halaqat" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "madrasa_hifz_records" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "messaging_configs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "notices" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "notification_logs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "notification_templates" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "online_exam_attempts" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "online_exam_question_stats" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "online_exams" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "payments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "platform_invoice_sequences" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "platform_invoices" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "platform_payments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "platform_refund_requests" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "posting_rule_configs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "promotion_batches" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "promotion_rules" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "promotion_student_actions" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "question_answer_keys" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "question_bank_items" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "receipt_counters" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "recruitment_applicants" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "recruitment_configs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "recruitment_interview_notes" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "recruitment_job_posts" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "recruitment_offer_letters" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "registration_windows" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "roles" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "scholarship_applications" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "scholarship_schemes" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "section_subject_teachers" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "sections" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "semester_result_amendments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "shifts" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "sms_wallets" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "staff_attendance_records" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "staff_leave_balances" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "staff_leave_requests" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "staff_leave_types" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "student_attendance_records" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "student_categories" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "student_course_grades" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "student_course_registrations" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "student_enrollments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "student_guardians" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "student_semester_results" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "student_subject_choices" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "students" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subject_combinations" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subject_groups" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subjects" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subscription_plan_versions" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subscription_plans" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "substitute_teacher_assignments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "super_admins" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "support_canned_replies" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "support_ticket_messages" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "support_tickets" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "teacher_availabilities" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "teachers" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "teaching_loads" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "tenant_brandings" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "tenant_offboarding_records" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "tenant_onboarding_checklists" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "tenant_subscriptions" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "tenants" ALTER COLUMN "name" SET DEFAULT '',
ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "terms" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "timetable_periods" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "timetable_rooms" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "timetable_shifts" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "timetable_slots" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "timetables" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "transport_configs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "transport_routes" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "transport_staff" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "transport_stops" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "transport_student_assignments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "transport_trackers" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "transport_trips" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "transport_vehicles" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "visitor_blacklists" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "visitor_logs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "voucher_counters" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "webhook_deliveries" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "webhook_endpoints" ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "admit_cards_form_fillup_id_key" ON "admit_cards"("form_fillup_id");

-- CreateIndex
CREATE UNIQUE INDEX "complaints_tracking_code_key" ON "complaints"("tracking_code");

-- CreateIndex
CREATE INDEX "platform_payments_idempotency_key_idx" ON "platform_payments"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "question_answer_keys_question_id_key" ON "question_answer_keys"("question_id");

-- RenameForeignKey
ALTER TABLE "adjustment_requests" RENAME CONSTRAINT "adjustment_requests_invoice_fkey" TO "adjustment_requests_tenant_id_invoice_id_fkey";

-- RenameForeignKey
ALTER TABLE "adjustment_requests" RENAME CONSTRAINT "adjustment_requests_student_fkey" TO "adjustment_requests_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "admission_applications" RENAME CONSTRAINT "admission_applications_cycle_fkey" TO "admission_applications_tenant_id_cycle_id_fkey";

-- RenameForeignKey
ALTER TABLE "admission_cycles" RENAME CONSTRAINT "admission_cycles_academic_year_fkey" TO "admission_cycles_tenant_id_academic_year_id_fkey";

-- RenameForeignKey
ALTER TABLE "admission_cycles" RENAME CONSTRAINT "admission_cycles_level_fkey" TO "admission_cycles_tenant_id_level_id_fkey";

-- RenameForeignKey
ALTER TABLE "admission_documents" RENAME CONSTRAINT "admission_documents_application_fkey" TO "admission_documents_tenant_id_application_id_fkey";

-- RenameForeignKey
ALTER TABLE "admission_merit_lists" RENAME CONSTRAINT "admission_merit_lists_cycle_fkey" TO "admission_merit_lists_tenant_id_cycle_id_fkey";

-- RenameForeignKey
ALTER TABLE "admission_workflow_logs" RENAME CONSTRAINT "admission_workflow_logs_application_fkey" TO "admission_workflow_logs_tenant_id_application_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_counters" RENAME CONSTRAINT "certificate_counters_tenant_fkey" TO "certificate_counters_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_records" RENAME CONSTRAINT "certificate_records_academic_year_fkey" TO "certificate_records_tenant_id_academic_year_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_records" RENAME CONSTRAINT "certificate_records_approved_by_fkey" TO "certificate_records_tenant_id_approved_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_records" RENAME CONSTRAINT "certificate_records_issued_by_fkey" TO "certificate_records_tenant_id_issued_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_records" RENAME CONSTRAINT "certificate_records_requested_by_fkey" TO "certificate_records_tenant_id_requested_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_records" RENAME CONSTRAINT "certificate_records_reviewed_by_fkey" TO "certificate_records_tenant_id_reviewed_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_records" RENAME CONSTRAINT "certificate_records_revoked_by_fkey" TO "certificate_records_tenant_id_revoked_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_records" RENAME CONSTRAINT "certificate_records_student_fkey" TO "certificate_records_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_records" RENAME CONSTRAINT "certificate_records_tenant_fkey" TO "certificate_records_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "certificate_templates" RENAME CONSTRAINT "certificate_templates_tenant_fkey" TO "certificate_templates_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "employee_loan_repayments" RENAME CONSTRAINT "employee_loan_repayments_loan_fkey" TO "employee_loan_repayments_tenant_id_loan_id_fkey";

-- RenameForeignKey
ALTER TABLE "employee_loan_repayments" RENAME CONSTRAINT "employee_loan_repayments_payroll_run_item_fkey" TO "employee_loan_repayments_tenant_id_payroll_run_item_id_fkey";

-- RenameForeignKey
ALTER TABLE "employee_loans" RENAME CONSTRAINT "employee_loans_teacher_fkey" TO "employee_loans_tenant_id_teacher_id_fkey";

-- RenameForeignKey
ALTER TABLE "employee_salary_assignments" RENAME CONSTRAINT "employee_salary_assignments_salary_structure_fkey" TO "employee_salary_assignments_tenant_id_salary_structure_id_fkey";

-- RenameForeignKey
ALTER TABLE "employee_salary_assignments" RENAME CONSTRAINT "employee_salary_assignments_teacher_fkey" TO "employee_salary_assignments_tenant_id_teacher_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks" RENAME CONSTRAINT "exam_marks_exam_fkey" TO "exam_marks_tenant_id_exam_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks" RENAME CONSTRAINT "exam_marks_exam_schedule_fkey" TO "exam_marks_tenant_id_exam_schedule_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks" RENAME CONSTRAINT "exam_marks_student_fkey" TO "exam_marks_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks" RENAME CONSTRAINT "exam_marks_subject_fkey" TO "exam_marks_tenant_id_subject_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks" RENAME CONSTRAINT "exam_marks_tenant_fkey" TO "exam_marks_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks_submissions" RENAME CONSTRAINT "exam_marks_submissions_exam_fkey" TO "exam_marks_submissions_tenant_id_exam_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks_submissions" RENAME CONSTRAINT "exam_marks_submissions_exam_schedule_fkey" TO "exam_marks_submissions_tenant_id_exam_schedule_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks_submissions" RENAME CONSTRAINT "exam_marks_submissions_section_fkey" TO "exam_marks_submissions_tenant_id_section_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks_submissions" RENAME CONSTRAINT "exam_marks_submissions_subject_fkey" TO "exam_marks_submissions_tenant_id_subject_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks_submissions" RENAME CONSTRAINT "exam_marks_submissions_teacher_fkey" TO "exam_marks_submissions_tenant_id_teacher_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_marks_submissions" RENAME CONSTRAINT "exam_marks_submissions_tenant_fkey" TO "exam_marks_submissions_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_result_amendments" RENAME CONSTRAINT "exam_result_amendments_exam_fkey" TO "exam_result_amendments_tenant_id_exam_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_result_amendments" RENAME CONSTRAINT "exam_result_amendments_exam_result_fkey" TO "exam_result_amendments_tenant_id_exam_result_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_result_amendments" RENAME CONSTRAINT "exam_result_amendments_student_fkey" TO "exam_result_amendments_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_result_amendments" RENAME CONSTRAINT "exam_result_amendments_tenant_fkey" TO "exam_result_amendments_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_results" RENAME CONSTRAINT "exam_results_exam_fkey" TO "exam_results_tenant_id_exam_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_results" RENAME CONSTRAINT "exam_results_grading_policy_fkey" TO "exam_results_tenant_id_grading_policy_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_results" RENAME CONSTRAINT "exam_results_student_fkey" TO "exam_results_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_results" RENAME CONSTRAINT "exam_results_tenant_fkey" TO "exam_results_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_schedules" RENAME CONSTRAINT "exam_schedules_exam_fkey" TO "exam_schedules_tenant_id_exam_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_schedules" RENAME CONSTRAINT "exam_schedules_level_fkey" TO "exam_schedules_tenant_id_level_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_schedules" RENAME CONSTRAINT "exam_schedules_section_fkey" TO "exam_schedules_tenant_id_section_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_schedules" RENAME CONSTRAINT "exam_schedules_subject_fkey" TO "exam_schedules_tenant_id_subject_id_fkey";

-- RenameForeignKey
ALTER TABLE "exam_schedules" RENAME CONSTRAINT "exam_schedules_tenant_fkey" TO "exam_schedules_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "exams" RENAME CONSTRAINT "exams_academic_year_fkey" TO "exams_tenant_id_academic_year_id_fkey";

-- RenameForeignKey
ALTER TABLE "exams" RENAME CONSTRAINT "exams_grading_policy_fkey" TO "exams_tenant_id_grading_policy_id_fkey";

-- RenameForeignKey
ALTER TABLE "exams" RENAME CONSTRAINT "exams_tenant_fkey" TO "exams_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "exams" RENAME CONSTRAINT "exams_term_fkey" TO "exams_tenant_id_term_id_fkey";

-- RenameForeignKey
ALTER TABLE "gov_report_templates" RENAME CONSTRAINT "gov_report_templates_tenant_user_fkey" TO "gov_report_templates_tenant_id_updated_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "id_card_records" RENAME CONSTRAINT "id_card_records_academic_year_fkey" TO "id_card_records_tenant_id_academic_year_id_fkey";

-- RenameForeignKey
ALTER TABLE "id_card_records" RENAME CONSTRAINT "id_card_records_deactivated_by_fkey" TO "id_card_records_tenant_id_deactivated_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "id_card_records" RENAME CONSTRAINT "id_card_records_generated_by_fkey" TO "id_card_records_tenant_id_generated_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "id_card_records" RENAME CONSTRAINT "id_card_records_section_fkey" TO "id_card_records_tenant_id_section_id_fkey";

-- RenameForeignKey
ALTER TABLE "id_card_records" RENAME CONSTRAINT "id_card_records_student_fkey" TO "id_card_records_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "id_card_records" RENAME CONSTRAINT "id_card_records_tenant_fkey" TO "id_card_records_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "id_card_records" RENAME CONSTRAINT "id_card_records_user_fkey" TO "id_card_records_tenant_id_user_id_fkey";

-- RenameForeignKey
ALTER TABLE "inventory_purchase_request_items" RENAME CONSTRAINT "inventory_purchase_request_items_tenant_id_purchase_request_id_" TO "inventory_purchase_request_items_tenant_id_purchase_reques_fkey";

-- RenameForeignKey
ALTER TABLE "invoice_lines" RENAME CONSTRAINT "invoice_lines_invoice_fkey" TO "invoice_lines_tenant_id_invoice_id_fkey";

-- RenameForeignKey
ALTER TABLE "invoices" RENAME CONSTRAINT "invoices_academic_year_fkey" TO "invoices_tenant_id_academic_year_id_fkey";

-- RenameForeignKey
ALTER TABLE "invoices" RENAME CONSTRAINT "invoices_fee_plan_fkey" TO "invoices_tenant_id_fee_plan_id_fkey";

-- RenameForeignKey
ALTER TABLE "invoices" RENAME CONSTRAINT "invoices_student_fkey" TO "invoices_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "library_books" RENAME CONSTRAINT "library_books_category_fkey" TO "library_books_tenant_id_category_id_fkey";

-- RenameForeignKey
ALTER TABLE "library_copies" RENAME CONSTRAINT "library_copies_book_fkey" TO "library_copies_tenant_id_book_id_fkey";

-- RenameForeignKey
ALTER TABLE "library_issues" RENAME CONSTRAINT "library_issues_book_fkey" TO "library_issues_tenant_id_book_id_fkey";

-- RenameForeignKey
ALTER TABLE "library_issues" RENAME CONSTRAINT "library_issues_copy_fkey" TO "library_issues_tenant_id_copy_id_fkey";

-- RenameForeignKey
ALTER TABLE "library_issues" RENAME CONSTRAINT "library_issues_member_fkey" TO "library_issues_tenant_id_member_id_fkey";

-- RenameForeignKey
ALTER TABLE "library_members" RENAME CONSTRAINT "library_members_student_fkey" TO "library_members_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "library_members" RENAME CONSTRAINT "library_members_teacher_fkey" TO "library_members_tenant_id_teacher_id_fkey";

-- RenameForeignKey
ALTER TABLE "library_reservations" RENAME CONSTRAINT "library_reservations_book_fkey" TO "library_reservations_tenant_id_book_id_fkey";

-- RenameForeignKey
ALTER TABLE "library_reservations" RENAME CONSTRAINT "library_reservations_member_fkey" TO "library_reservations_tenant_id_member_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_assignments" RENAME CONSTRAINT "lms_assignments_course_fkey" TO "lms_assignments_tenant_id_course_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_assignments" RENAME CONSTRAINT "lms_assignments_lesson_fkey" TO "lms_assignments_tenant_id_lesson_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_assignments" RENAME CONSTRAINT "lms_assignments_tenant_fkey" TO "lms_assignments_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_courses" RENAME CONSTRAINT "lms_courses_academic_year_fkey" TO "lms_courses_tenant_id_academic_year_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_courses" RENAME CONSTRAINT "lms_courses_level_fkey" TO "lms_courses_tenant_id_level_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_courses" RENAME CONSTRAINT "lms_courses_section_fkey" TO "lms_courses_tenant_id_section_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_courses" RENAME CONSTRAINT "lms_courses_subject_fkey" TO "lms_courses_tenant_id_subject_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_courses" RENAME CONSTRAINT "lms_courses_teacher_fkey" TO "lms_courses_tenant_id_teacher_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_courses" RENAME CONSTRAINT "lms_courses_tenant_fkey" TO "lms_courses_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_courses" RENAME CONSTRAINT "lms_courses_term_fkey" TO "lms_courses_tenant_id_term_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_discussion_questions" RENAME CONSTRAINT "lms_discussion_questions_course_fkey" TO "lms_discussion_questions_tenant_id_course_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_discussion_questions" RENAME CONSTRAINT "lms_discussion_questions_tenant_fkey" TO "lms_discussion_questions_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_discussion_replies" RENAME CONSTRAINT "lms_discussion_replies_question_fkey" TO "lms_discussion_replies_tenant_id_question_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_discussion_replies" RENAME CONSTRAINT "lms_discussion_replies_tenant_fkey" TO "lms_discussion_replies_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_discussion_reports" RENAME CONSTRAINT "lms_discussion_reports_question_fkey" TO "lms_discussion_reports_tenant_id_question_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_discussion_reports" RENAME CONSTRAINT "lms_discussion_reports_reply_fkey" TO "lms_discussion_reports_tenant_id_reply_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_discussion_reports" RENAME CONSTRAINT "lms_discussion_reports_tenant_fkey" TO "lms_discussion_reports_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_lesson_attachments" RENAME CONSTRAINT "lms_lesson_attachments_lesson_fkey" TO "lms_lesson_attachments_tenant_id_lesson_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_lesson_attachments" RENAME CONSTRAINT "lms_lesson_attachments_tenant_fkey" TO "lms_lesson_attachments_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_lesson_progresses" RENAME CONSTRAINT "lms_lesson_progresses_lesson_fkey" TO "lms_lesson_progresses_tenant_id_lesson_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_lesson_progresses" RENAME CONSTRAINT "lms_lesson_progresses_student_fkey" TO "lms_lesson_progresses_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_lesson_progresses" RENAME CONSTRAINT "lms_lesson_progresses_tenant_fkey" TO "lms_lesson_progresses_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_lessons" RENAME CONSTRAINT "lms_lessons_course_fkey" TO "lms_lessons_tenant_id_course_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_lessons" RENAME CONSTRAINT "lms_lessons_module_fkey" TO "lms_lessons_tenant_id_module_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_lessons" RENAME CONSTRAINT "lms_lessons_tenant_fkey" TO "lms_lessons_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_live_session_attendances" RENAME CONSTRAINT "lms_live_session_attendances_session_fkey" TO "lms_live_session_attendances_tenant_id_live_session_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_live_session_attendances" RENAME CONSTRAINT "lms_live_session_attendances_student_fkey" TO "lms_live_session_attendances_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_live_session_attendances" RENAME CONSTRAINT "lms_live_session_attendances_tenant_fkey" TO "lms_live_session_attendances_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_live_sessions" RENAME CONSTRAINT "lms_live_sessions_course_fkey" TO "lms_live_sessions_tenant_id_course_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_live_sessions" RENAME CONSTRAINT "lms_live_sessions_tenant_fkey" TO "lms_live_sessions_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_modules" RENAME CONSTRAINT "lms_modules_course_fkey" TO "lms_modules_tenant_id_course_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_modules" RENAME CONSTRAINT "lms_modules_tenant_fkey" TO "lms_modules_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_submissions" RENAME CONSTRAINT "lms_submissions_assignment_fkey" TO "lms_submissions_tenant_id_assignment_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_submissions" RENAME CONSTRAINT "lms_submissions_student_fkey" TO "lms_submissions_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "lms_submissions" RENAME CONSTRAINT "lms_submissions_tenant_fkey" TO "lms_submissions_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_answers" RENAME CONSTRAINT "online_exam_answers_attempt_fkey" TO "online_exam_answers_tenant_id_attempt_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_answers" RENAME CONSTRAINT "online_exam_answers_question_fkey" TO "online_exam_answers_tenant_id_question_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_answers" RENAME CONSTRAINT "online_exam_answers_tenant_fkey" TO "online_exam_answers_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_attempts" RENAME CONSTRAINT "online_exam_attempts_exam_fkey" TO "online_exam_attempts_tenant_id_exam_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_attempts" RENAME CONSTRAINT "online_exam_attempts_student_fkey" TO "online_exam_attempts_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_attempts" RENAME CONSTRAINT "online_exam_attempts_tenant_fkey" TO "online_exam_attempts_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_cheating_signals" RENAME CONSTRAINT "online_exam_cheating_signals_attempt_fkey" TO "online_exam_cheating_signals_tenant_id_attempt_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_cheating_signals" RENAME CONSTRAINT "online_exam_cheating_signals_tenant_fkey" TO "online_exam_cheating_signals_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_question_rules" RENAME CONSTRAINT "online_exam_question_rules_exam_fkey" TO "online_exam_question_rules_tenant_id_exam_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_question_rules" RENAME CONSTRAINT "online_exam_question_rules_tenant_fkey" TO "online_exam_question_rules_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_question_stats" RENAME CONSTRAINT "online_exam_question_stats_exam_fkey" TO "online_exam_question_stats_tenant_id_exam_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_question_stats" RENAME CONSTRAINT "online_exam_question_stats_question_fkey" TO "online_exam_question_stats_tenant_id_question_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_question_stats" RENAME CONSTRAINT "online_exam_question_stats_tenant_fkey" TO "online_exam_question_stats_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_questions" RENAME CONSTRAINT "online_exam_questions_exam_fkey" TO "online_exam_questions_tenant_id_exam_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_questions" RENAME CONSTRAINT "online_exam_questions_question_fkey" TO "online_exam_questions_tenant_id_question_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exam_questions" RENAME CONSTRAINT "online_exam_questions_tenant_fkey" TO "online_exam_questions_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exams" RENAME CONSTRAINT "online_exams_subject_fkey" TO "online_exams_tenant_id_subject_id_fkey";

-- RenameForeignKey
ALTER TABLE "online_exams" RENAME CONSTRAINT "online_exams_tenant_fkey" TO "online_exams_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "payment_allocations" RENAME CONSTRAINT "payment_allocations_invoice_line_fkey" TO "payment_allocations_tenant_id_invoice_line_id_fkey";

-- RenameForeignKey
ALTER TABLE "payment_allocations" RENAME CONSTRAINT "payment_allocations_payment_fkey" TO "payment_allocations_tenant_id_payment_id_fkey";

-- RenameForeignKey
ALTER TABLE "payments" RENAME CONSTRAINT "payments_invoice_fkey" TO "payments_tenant_id_invoice_id_fkey";

-- RenameForeignKey
ALTER TABLE "payments" RENAME CONSTRAINT "payments_student_fkey" TO "payments_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "payroll_run_items" RENAME CONSTRAINT "payroll_run_items_payroll_run_fkey" TO "payroll_run_items_tenant_id_payroll_run_id_fkey";

-- RenameForeignKey
ALTER TABLE "payroll_run_items" RENAME CONSTRAINT "payroll_run_items_teacher_fkey" TO "payroll_run_items_tenant_id_teacher_id_fkey";

-- RenameForeignKey
ALTER TABLE "platform_billing_ledger" RENAME CONSTRAINT "platform_billing_ledger_tenant_invoice_fkey" TO "platform_billing_ledger_tenant_id_invoice_id_fkey";

-- RenameForeignKey
ALTER TABLE "platform_billing_ledger" RENAME CONSTRAINT "platform_billing_ledger_tenant_payment_fkey" TO "platform_billing_ledger_tenant_id_payment_id_fkey";

-- RenameForeignKey
ALTER TABLE "platform_invoice_lines" RENAME CONSTRAINT "platform_invoice_lines_tenant_invoice_fkey" TO "platform_invoice_lines_tenant_id_invoice_id_fkey";

-- RenameForeignKey
ALTER TABLE "platform_payments" RENAME CONSTRAINT "platform_payments_tenant_invoice_fkey" TO "platform_payments_tenant_id_invoice_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_batches" RENAME CONSTRAINT "promotion_batches_committed_by_fkey" TO "promotion_batches_tenant_id_committed_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_batches" RENAME CONSTRAINT "promotion_batches_from_academic_year_fkey" TO "promotion_batches_tenant_id_from_academic_year_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_batches" RENAME CONSTRAINT "promotion_batches_from_level_fkey" TO "promotion_batches_tenant_id_from_level_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_batches" RENAME CONSTRAINT "promotion_batches_from_section_fkey" TO "promotion_batches_tenant_id_from_section_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_batches" RENAME CONSTRAINT "promotion_batches_rolled_back_by_fkey" TO "promotion_batches_tenant_id_rolled_back_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_batches" RENAME CONSTRAINT "promotion_batches_tenant_fkey" TO "promotion_batches_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_batches" RENAME CONSTRAINT "promotion_batches_to_academic_year_fkey" TO "promotion_batches_tenant_id_to_academic_year_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_rules" RENAME CONSTRAINT "promotion_rules_from_level_fkey" TO "promotion_rules_tenant_id_from_level_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_rules" RENAME CONSTRAINT "promotion_rules_tenant_fkey" TO "promotion_rules_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_rules" RENAME CONSTRAINT "promotion_rules_to_level_fkey" TO "promotion_rules_tenant_id_to_level_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_student_actions" RENAME CONSTRAINT "promotion_student_actions_batch_fkey" TO "promotion_student_actions_tenant_id_batch_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_student_actions" RENAME CONSTRAINT "promotion_student_actions_from_level_fkey" TO "promotion_student_actions_tenant_id_from_level_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_student_actions" RENAME CONSTRAINT "promotion_student_actions_from_section_fkey" TO "promotion_student_actions_tenant_id_from_section_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_student_actions" RENAME CONSTRAINT "promotion_student_actions_student_fkey" TO "promotion_student_actions_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_student_actions" RENAME CONSTRAINT "promotion_student_actions_target_level_fkey" TO "promotion_student_actions_tenant_id_target_level_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_student_actions" RENAME CONSTRAINT "promotion_student_actions_target_section_fkey" TO "promotion_student_actions_tenant_id_target_section_id_fkey";

-- RenameForeignKey
ALTER TABLE "promotion_student_actions" RENAME CONSTRAINT "promotion_student_actions_tenant_fkey" TO "promotion_student_actions_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "qr_attendance_scans" RENAME CONSTRAINT "qr_attendance_scans_section_fkey" TO "qr_attendance_scans_tenant_id_section_id_fkey";

-- RenameForeignKey
ALTER TABLE "qr_attendance_scans" RENAME CONSTRAINT "qr_attendance_scans_student_fkey" TO "qr_attendance_scans_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "question_answer_keys" RENAME CONSTRAINT "question_answer_keys_question_fkey" TO "question_answer_keys_tenant_id_question_id_fkey";

-- RenameForeignKey
ALTER TABLE "question_answer_keys" RENAME CONSTRAINT "question_answer_keys_tenant_fkey" TO "question_answer_keys_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "question_bank_items" RENAME CONSTRAINT "question_bank_items_subject_fkey" TO "question_bank_items_tenant_id_subject_id_fkey";

-- RenameForeignKey
ALTER TABLE "question_bank_items" RENAME CONSTRAINT "question_bank_items_tenant_fkey" TO "question_bank_items_tenant_id_fkey";

-- RenameForeignKey
ALTER TABLE "report_definitions" RENAME CONSTRAINT "report_definitions_tenant_branch_fkey" TO "report_definitions_tenant_id_branch_id_fkey";

-- RenameForeignKey
ALTER TABLE "report_definitions" RENAME CONSTRAINT "report_definitions_tenant_user_fkey" TO "report_definitions_tenant_id_created_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "report_exports" RENAME CONSTRAINT "report_exports_tenant_branch_fkey" TO "report_exports_tenant_id_branch_id_fkey";

-- RenameForeignKey
ALTER TABLE "report_exports" RENAME CONSTRAINT "report_exports_tenant_report_def_fkey" TO "report_exports_tenant_id_report_definition_id_fkey";

-- RenameForeignKey
ALTER TABLE "report_exports" RENAME CONSTRAINT "report_exports_tenant_user_fkey" TO "report_exports_tenant_id_created_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "scheduled_reports" RENAME CONSTRAINT "scheduled_reports_tenant_branch_fkey" TO "scheduled_reports_tenant_id_branch_id_fkey";

-- RenameForeignKey
ALTER TABLE "scheduled_reports" RENAME CONSTRAINT "scheduled_reports_tenant_report_def_fkey" TO "scheduled_reports_tenant_id_report_definition_id_fkey";

-- RenameForeignKey
ALTER TABLE "scheduled_reports" RENAME CONSTRAINT "scheduled_reports_tenant_user_fkey" TO "scheduled_reports_tenant_id_created_by_id_fkey";

-- RenameForeignKey
ALTER TABLE "sms_wallet_ledger" RENAME CONSTRAINT "sms_wallet_ledger_wallet_fkey" TO "sms_wallet_ledger_tenant_id_wallet_id_fkey";

-- RenameForeignKey
ALTER TABLE "staff_attendance_records" RENAME CONSTRAINT "staff_attendance_records_teacher_fkey" TO "staff_attendance_records_tenant_id_teacher_id_fkey";

-- RenameForeignKey
ALTER TABLE "staff_leave_balances" RENAME CONSTRAINT "staff_leave_balances_leave_type_fkey" TO "staff_leave_balances_tenant_id_leave_type_id_fkey";

-- RenameForeignKey
ALTER TABLE "staff_leave_balances" RENAME CONSTRAINT "staff_leave_balances_teacher_fkey" TO "staff_leave_balances_tenant_id_teacher_id_fkey";

-- RenameForeignKey
ALTER TABLE "staff_leave_requests" RENAME CONSTRAINT "staff_leave_requests_leave_type_fkey" TO "staff_leave_requests_tenant_id_leave_type_id_fkey";

-- RenameForeignKey
ALTER TABLE "staff_leave_requests" RENAME CONSTRAINT "staff_leave_requests_teacher_fkey" TO "staff_leave_requests_tenant_id_teacher_id_fkey";

-- RenameForeignKey
ALTER TABLE "student_attendance_records" RENAME CONSTRAINT "student_attendance_records_section_fkey" TO "student_attendance_records_tenant_id_section_id_fkey";

-- RenameForeignKey
ALTER TABLE "student_attendance_records" RENAME CONSTRAINT "student_attendance_records_student_fkey" TO "student_attendance_records_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "student_ledger_entries" RENAME CONSTRAINT "student_ledger_entries_invoice_fkey" TO "student_ledger_entries_tenant_id_invoice_id_fkey";

-- RenameForeignKey
ALTER TABLE "student_ledger_entries" RENAME CONSTRAINT "student_ledger_entries_payment_fkey" TO "student_ledger_entries_tenant_id_payment_id_fkey";

-- RenameForeignKey
ALTER TABLE "student_ledger_entries" RENAME CONSTRAINT "student_ledger_entries_student_fkey" TO "student_ledger_entries_tenant_id_student_id_fkey";

-- RenameForeignKey
ALTER TABLE "support_ticket_messages" RENAME CONSTRAINT "support_ticket_messages_ticket_fkey" TO "support_ticket_messages_tenant_id_ticket_id_fkey";

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_tenant_id_role_id_fkey" FOREIGN KEY ("tenant_id", "role_id") REFERENCES "roles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_tenant_id_role_id_fkey" FOREIGN KEY ("tenant_id", "role_id") REFERENCES "roles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_tenant_id_branch_id_fkey" FOREIGN KEY ("tenant_id", "branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_tenant_id_head_user_id_fkey" FOREIGN KEY ("tenant_id", "head_user_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfers" ADD CONSTRAINT "student_transfers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfers" ADD CONSTRAINT "student_transfers_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfers" ADD CONSTRAINT "student_transfers_tenant_id_from_branch_id_fkey" FOREIGN KEY ("tenant_id", "from_branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfers" ADD CONSTRAINT "student_transfers_tenant_id_to_branch_id_fkey" FOREIGN KEY ("tenant_id", "to_branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_transfers" ADD CONSTRAINT "student_transfers_tenant_id_transferred_by_id_fkey" FOREIGN KEY ("tenant_id", "transferred_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_branch_assignments" ADD CONSTRAINT "teacher_branch_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_branch_assignments" ADD CONSTRAINT "teacher_branch_assignments_tenant_id_teacher_id_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_branch_assignments" ADD CONSTRAINT "teacher_branch_assignments_tenant_id_branch_id_fkey" FOREIGN KEY ("tenant_id", "branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feature_flags" ADD CONSTRAINT "feature_flags_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_tenant_id_role_id_fkey" FOREIGN KEY ("tenant_id", "role_id") REFERENCES "roles"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_tenant_id_invited_by_fkey" FOREIGN KEY ("tenant_id", "invited_by") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "login_attempts" ADD CONSTRAINT "login_attempts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "two_factor_recovery_codes" ADD CONSTRAINT "two_factor_recovery_codes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "two_factor_recovery_codes" ADD CONSTRAINT "two_factor_recovery_codes_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "super_admin_sessions" ADD CONSTRAINT "super_admin_sessions_super_admin_id_fkey" FOREIGN KEY ("super_admin_id") REFERENCES "super_admins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_years" ADD CONSTRAINT "academic_years_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terms" ADD CONSTRAINT "terms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terms" ADD CONSTRAINT "terms_tenant_id_academic_year_id_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "levels" ADD CONSTRAINT "levels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_groups" ADD CONSTRAINT "subject_groups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_tenant_id_branch_id_fkey" FOREIGN KEY ("tenant_id", "branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_tenant_id_academic_year_id_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_tenant_id_level_id_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_tenant_id_shift_id_fkey" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "shifts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_tenant_id_class_teacher_id_fkey" FOREIGN KEY ("tenant_id", "class_teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "level_subjects" ADD CONSTRAINT "level_subjects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "level_subjects" ADD CONSTRAINT "level_subjects_tenant_id_level_id_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "level_subjects" ADD CONSTRAINT "level_subjects_tenant_id_subject_id_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "level_subjects" ADD CONSTRAINT "level_subjects_tenant_id_subject_group_id_fkey" FOREIGN KEY ("tenant_id", "subject_group_id") REFERENCES "subject_groups"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_subject_teachers" ADD CONSTRAINT "section_subject_teachers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_subject_teachers" ADD CONSTRAINT "section_subject_teachers_tenant_id_section_id_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_subject_teachers" ADD CONSTRAINT "section_subject_teachers_tenant_id_subject_id_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_subject_teachers" ADD CONSTRAINT "section_subject_teachers_tenant_id_teacher_id_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_scales" ADD CONSTRAINT "grade_scales_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_scale_rows" ADD CONSTRAINT "grade_scale_rows_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_scale_rows" ADD CONSTRAINT "grade_scale_rows_tenant_id_grade_scale_id_fkey" FOREIGN KEY ("tenant_id", "grade_scale_id") REFERENCES "grade_scales"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grading_policies" ADD CONSTRAINT "grading_policies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grading_policies" ADD CONSTRAINT "grading_policies_tenant_id_grade_scale_id_fkey" FOREIGN KEY ("tenant_id", "grade_scale_id") REFERENCES "grade_scales"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_heads" ADD CONSTRAINT "fee_heads_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_categories" ADD CONSTRAINT "student_categories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plans" ADD CONSTRAINT "fee_plans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plans" ADD CONSTRAINT "fee_plans_tenant_id_academic_year_id_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plan_items" ADD CONSTRAINT "fee_plan_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plan_items" ADD CONSTRAINT "fee_plan_items_tenant_id_fee_plan_id_fkey" FOREIGN KEY ("tenant_id", "fee_plan_id") REFERENCES "fee_plans"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plan_items" ADD CONSTRAINT "fee_plan_items_tenant_id_fee_head_id_fkey" FOREIGN KEY ("tenant_id", "fee_head_id") REFERENCES "fee_heads"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plan_items" ADD CONSTRAINT "fee_plan_items_tenant_id_level_id_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plan_items" ADD CONSTRAINT "fee_plan_items_tenant_id_student_category_id_fkey" FOREIGN KEY ("tenant_id", "student_category_id") REFERENCES "student_categories"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plan_items" ADD CONSTRAINT "fee_plan_items_tenant_id_subject_group_id_fkey" FOREIGN KEY ("tenant_id", "subject_group_id") REFERENCES "subject_groups"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_plan_items" ADD CONSTRAINT "fee_plan_items_tenant_id_shift_id_fkey" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "shifts"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "installment_schedules" ADD CONSTRAINT "installment_schedules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "installment_schedules" ADD CONSTRAINT "installment_schedules_tenant_id_fee_plan_id_fkey" FOREIGN KEY ("tenant_id", "fee_plan_id") REFERENCES "fee_plans"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_rules" ADD CONSTRAINT "discount_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_rules" ADD CONSTRAINT "discount_rules_tenant_id_fee_plan_id_fkey" FOREIGN KEY ("tenant_id", "fee_plan_id") REFERENCES "fee_plans"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_rules" ADD CONSTRAINT "discount_rules_tenant_id_student_category_id_fkey" FOREIGN KEY ("tenant_id", "student_category_id") REFERENCES "student_categories"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "late_fine_rules" ADD CONSTRAINT "late_fine_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "late_fine_rules" ADD CONSTRAINT "late_fine_rules_tenant_id_fee_plan_id_fkey" FOREIGN KEY ("tenant_id", "fee_plan_id") REFERENCES "fee_plans"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_brandings" ADD CONSTRAINT "tenant_brandings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_tenant_id_branch_id_fkey" FOREIGN KEY ("tenant_id", "branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_tenant_id_category_id_fkey" FOREIGN KEY ("tenant_id", "category_id") REFERENCES "student_categories"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guardians" ADD CONSTRAINT "guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guardians" ADD CONSTRAINT "guardians_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_tenant_id_guardian_id_fkey" FOREIGN KEY ("tenant_id", "guardian_id") REFERENCES "guardians"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_tenant_id_branch_id_fkey" FOREIGN KEY ("tenant_id", "branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_tenant_id_academic_year_id_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_tenant_id_level_id_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_tenant_id_section_id_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discipline_incidents" ADD CONSTRAINT "discipline_incidents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discipline_incidents" ADD CONSTRAINT "discipline_incidents_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discipline_incidents" ADD CONSTRAINT "discipline_incidents_tenant_id_reported_by_id_fkey" FOREIGN KEY ("tenant_id", "reported_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discipline_incidents" ADD CONSTRAINT "discipline_incidents_tenant_id_academic_year_id_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_health_records" ADD CONSTRAINT "student_health_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_health_records" ADD CONSTRAINT "student_health_records_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_update_requests" ADD CONSTRAINT "health_update_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_update_requests" ADD CONSTRAINT "health_update_requests_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_update_requests" ADD CONSTRAINT "health_update_requests_tenant_id_requested_by_id_fkey" FOREIGN KEY ("tenant_id", "requested_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_update_requests" ADD CONSTRAINT "health_update_requests_tenant_id_reviewed_by_id_fkey" FOREIGN KEY ("tenant_id", "reviewed_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counseling_sessions" ADD CONSTRAINT "counseling_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counseling_sessions" ADD CONSTRAINT "counseling_sessions_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counseling_sessions" ADD CONSTRAINT "counseling_sessions_tenant_id_counselor_id_fkey" FOREIGN KEY ("tenant_id", "counselor_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counseling_break_glass_accesses" ADD CONSTRAINT "counseling_break_glass_accesses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counseling_break_glass_accesses" ADD CONSTRAINT "counseling_break_glass_accesses_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counseling_break_glass_accesses" ADD CONSTRAINT "counseling_break_glass_accesses_tenant_id_principal_id_fkey" FOREIGN KEY ("tenant_id", "principal_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "welfare_access_logs" ADD CONSTRAINT "welfare_access_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "welfare_access_logs" ADD CONSTRAINT "welfare_access_logs_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "welfare_access_logs" ADD CONSTRAINT "welfare_access_logs_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "welfare_retention_policies" ADD CONSTRAINT "welfare_retention_policies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "madrasa_halaqa_students" ADD CONSTRAINT "madrasa_halaqa_students_tenant_id_halaqa_id_fkey" FOREIGN KEY ("tenant_id", "halaqa_id") REFERENCES "madrasa_halaqat"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "madrasa_hifz_records" ADD CONSTRAINT "madrasa_hifz_records_tenant_id_halaqa_id_fkey" FOREIGN KEY ("tenant_id", "halaqa_id") REFERENCES "madrasa_halaqat"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_rooms" ADD CONSTRAINT "hostel_rooms_tenant_id_building_id_fkey" FOREIGN KEY ("tenant_id", "building_id") REFERENCES "hostel_buildings"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_beds" ADD CONSTRAINT "hostel_beds_tenant_id_room_id_fkey" FOREIGN KEY ("tenant_id", "room_id") REFERENCES "hostel_rooms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hostel_bed_allocations" ADD CONSTRAINT "hostel_bed_allocations_tenant_id_bed_id_fkey" FOREIGN KEY ("tenant_id", "bed_id") REFERENCES "hostel_beds"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notices" ADD CONSTRAINT "notices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notice_attachments" ADD CONSTRAINT "notice_attachments_tenant_id_notice_id_fkey" FOREIGN KEY ("tenant_id", "notice_id") REFERENCES "notices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notice_versions" ADD CONSTRAINT "notice_versions_tenant_id_notice_id_fkey" FOREIGN KEY ("tenant_id", "notice_id") REFERENCES "notices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notice_read_receipts" ADD CONSTRAINT "notice_read_receipts_tenant_id_notice_id_fkey" FOREIGN KEY ("tenant_id", "notice_id") REFERENCES "notices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_rsvps" ADD CONSTRAINT "event_rsvps_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "calendar_events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_calendar_feed_tokens" ADD CONSTRAINT "event_calendar_feed_tokens_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_tenant_id_conversation_id_fkey" FOREIGN KEY ("tenant_id", "conversation_id") REFERENCES "conversations"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_tenant_id_message_id_fkey" FOREIGN KEY ("tenant_id", "message_id") REFERENCES "conversation_messages"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reports" ADD CONSTRAINT "message_reports_tenant_id_message_id_fkey" FOREIGN KEY ("tenant_id", "message_id") REFERENCES "conversation_messages"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reports" ADD CONSTRAINT "message_reports_tenant_id_conversation_id_fkey" FOREIGN KEY ("tenant_id", "conversation_id") REFERENCES "conversations"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messaging_configs" ADD CONSTRAINT "messaging_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_attachments" ADD CONSTRAINT "complaint_attachments_tenant_id_complaint_id_fkey" FOREIGN KEY ("tenant_id", "complaint_id") REFERENCES "complaints"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_notes" ADD CONSTRAINT "complaint_notes_tenant_id_complaint_id_fkey" FOREIGN KEY ("tenant_id", "complaint_id") REFERENCES "complaints"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_logs" ADD CONSTRAINT "visitor_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_blacklists" ADD CONSTRAINT "visitor_blacklists_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_programs" ADD CONSTRAINT "academic_programs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_programs" ADD CONSTRAINT "academic_programs_tenant_id_department_id_fkey" FOREIGN KEY ("tenant_id", "department_id") REFERENCES "departments"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculums" ADD CONSTRAINT "curriculums_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculums" ADD CONSTRAINT "curriculums_tenant_id_program_id_fkey" FOREIGN KEY ("tenant_id", "program_id") REFERENCES "academic_programs"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_courses" ADD CONSTRAINT "curriculum_courses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_courses" ADD CONSTRAINT "curriculum_courses_tenant_id_curriculum_id_fkey" FOREIGN KEY ("tenant_id", "curriculum_id") REFERENCES "curriculums"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_prerequisites" ADD CONSTRAINT "course_prerequisites_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_prerequisites" ADD CONSTRAINT "course_prerequisites_tenant_id_curriculum_course_id_fkey" FOREIGN KEY ("tenant_id", "curriculum_course_id") REFERENCES "curriculum_courses"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_offerings" ADD CONSTRAINT "course_offerings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_offerings" ADD CONSTRAINT "course_offerings_tenant_id_curriculum_course_id_fkey" FOREIGN KEY ("tenant_id", "curriculum_course_id") REFERENCES "curriculum_courses"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_windows" ADD CONSTRAINT "registration_windows_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_course_registrations" ADD CONSTRAINT "student_course_registrations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_course_registrations" ADD CONSTRAINT "student_course_registrations_tenant_id_course_offering_id_fkey" FOREIGN KEY ("tenant_id", "course_offering_id") REFERENCES "course_offerings"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_course_registrations" ADD CONSTRAINT "student_course_registrations_tenant_id_curriculum_course_i_fkey" FOREIGN KEY ("tenant_id", "curriculum_course_id") REFERENCES "curriculum_courses"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_course_registrations" ADD CONSTRAINT "student_course_registrations_tenant_id_registration_window_fkey" FOREIGN KEY ("tenant_id", "registration_window_id") REFERENCES "registration_windows"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_audit_logs" ADD CONSTRAINT "registration_audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_semester_results" ADD CONSTRAINT "student_semester_results_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_semester_results" ADD CONSTRAINT "student_semester_results_tenant_id_curriculum_id_fkey" FOREIGN KEY ("tenant_id", "curriculum_id") REFERENCES "curriculums"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_course_grades" ADD CONSTRAINT "student_course_grades_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_course_grades" ADD CONSTRAINT "student_course_grades_tenant_id_semester_result_id_fkey" FOREIGN KEY ("tenant_id", "semester_result_id") REFERENCES "student_semester_results"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_course_grades" ADD CONSTRAINT "student_course_grades_tenant_id_curriculum_course_id_fkey" FOREIGN KEY ("tenant_id", "curriculum_course_id") REFERENCES "curriculum_courses"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semester_result_amendments" ADD CONSTRAINT "semester_result_amendments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semester_result_amendments" ADD CONSTRAINT "semester_result_amendments_tenant_id_semester_result_id_fkey" FOREIGN KEY ("tenant_id", "semester_result_id") REFERENCES "student_semester_results"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semester_result_amendments" ADD CONSTRAINT "semester_result_amendments_tenant_id_course_grade_id_fkey" FOREIGN KEY ("tenant_id", "course_grade_id") REFERENCES "student_course_grades"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_transcripts" ADD CONSTRAINT "academic_transcripts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_transcripts" ADD CONSTRAINT "academic_transcripts_tenant_id_curriculum_id_fkey" FOREIGN KEY ("tenant_id", "curriculum_id") REFERENCES "curriculums"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcript_sequences" ADD CONSTRAINT "transcript_sequences_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_combinations" ADD CONSTRAINT "subject_combinations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_subject_choices" ADD CONSTRAINT "student_subject_choices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_subject_choices" ADD CONSTRAINT "student_subject_choices_tenant_id_combination_id_fkey" FOREIGN KEY ("tenant_id", "combination_id") REFERENCES "subject_combinations"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "board_registrations" ADD CONSTRAINT "board_registrations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_fillup_windows" ADD CONSTRAINT "form_fillup_windows_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_form_fillups" ADD CONSTRAINT "exam_form_fillups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_form_fillups" ADD CONSTRAINT "exam_form_fillups_tenant_id_window_id_fkey" FOREIGN KEY ("tenant_id", "window_id") REFERENCES "form_fillup_windows"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_form_fillups" ADD CONSTRAINT "exam_form_fillups_tenant_id_combination_id_fkey" FOREIGN KEY ("tenant_id", "combination_id") REFERENCES "subject_combinations"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_form_fillups" ADD CONSTRAINT "exam_form_fillups_tenant_id_student_subject_choice_id_fkey" FOREIGN KEY ("tenant_id", "student_subject_choice_id") REFERENCES "student_subject_choices"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admit_cards" ADD CONSTRAINT "admit_cards_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admit_cards" ADD CONSTRAINT "admit_cards_tenant_id_form_fillup_id_fkey" FOREIGN KEY ("tenant_id", "form_fillup_id") REFERENCES "exam_form_fillups"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admit_card_reissue_logs" ADD CONSTRAINT "admit_card_reissue_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admit_card_reissue_logs" ADD CONSTRAINT "admit_card_reissue_logs_tenant_id_admit_card_id_fkey" FOREIGN KEY ("tenant_id", "admit_card_id") REFERENCES "admit_cards"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_fillup_export_logs" ADD CONSTRAINT "form_fillup_export_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admit_card_sequences" ADD CONSTRAINT "admit_card_sequences_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_rooms" ADD CONSTRAINT "timetable_rooms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_shifts" ADD CONSTRAINT "timetable_shifts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_periods" ADD CONSTRAINT "timetable_periods_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_periods" ADD CONSTRAINT "timetable_periods_tenant_id_shift_id_fkey" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "timetable_shifts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teaching_loads" ADD CONSTRAINT "teaching_loads_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_tenant_id_shift_id_fkey" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "timetable_shifts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_tenant_id_timetable_id_fkey" FOREIGN KEY ("tenant_id", "timetable_id") REFERENCES "timetables"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_tenant_id_period_id_fkey" FOREIGN KEY ("tenant_id", "period_id") REFERENCES "timetable_periods"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_tenant_id_room_id_fkey" FOREIGN KEY ("tenant_id", "room_id") REFERENCES "timetable_rooms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "substitute_teacher_assignments" ADD CONSTRAINT "substitute_teacher_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "substitute_teacher_assignments" ADD CONSTRAINT "substitute_teacher_assignments_tenant_id_timetable_slot_id_fkey" FOREIGN KEY ("tenant_id", "timetable_slot_id") REFERENCES "timetable_slots"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "substitute_teacher_assignments" ADD CONSTRAINT "substitute_teacher_assignments_tenant_id_period_id_fkey" FOREIGN KEY ("tenant_id", "period_id") REFERENCES "timetable_periods"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_audit_logs" ADD CONSTRAINT "timetable_audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_audit_logs" ADD CONSTRAINT "timetable_audit_logs_tenant_id_timetable_id_fkey" FOREIGN KEY ("tenant_id", "timetable_id") REFERENCES "timetables"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devices" ADD CONSTRAINT "devices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_nonces" ADD CONSTRAINT "device_nonces_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_nonces" ADD CONSTRAINT "device_nonces_tenant_id_device_id_fkey" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_person_mappings" ADD CONSTRAINT "device_person_mappings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_person_mappings" ADD CONSTRAINT "device_person_mappings_tenant_id_device_id_fkey" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_person_mappings" ADD CONSTRAINT "device_person_mappings_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_person_mappings" ADD CONSTRAINT "device_person_mappings_tenant_id_teacher_id_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_card_enrollments" ADD CONSTRAINT "device_card_enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_card_enrollments" ADD CONSTRAINT "device_card_enrollments_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_card_enrollments" ADD CONSTRAINT "device_card_enrollments_tenant_id_teacher_id_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_attendance_events" ADD CONSTRAINT "device_attendance_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_attendance_events" ADD CONSTRAINT "device_attendance_events_tenant_id_device_id_fkey" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_event_anomalies" ADD CONSTRAINT "device_event_anomalies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_event_anomalies" ADD CONSTRAINT "device_event_anomalies_tenant_id_device_id_fkey" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journal_entry_lines" ADD CONSTRAINT "journal_entry_lines_tenant_id_fund_id_fkey" FOREIGN KEY ("tenant_id", "fund_id") REFERENCES "donation_funds"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scholarship_schemes" ADD CONSTRAINT "scholarship_schemes_tenant_id_fund_id_fkey" FOREIGN KEY ("tenant_id", "fund_id") REFERENCES "donation_funds"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_categories" ADD CONSTRAINT "asset_categories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_tenant_id_category_id_fkey" FOREIGN KEY ("tenant_id", "category_id") REFERENCES "asset_categories"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_tenant_id_location_room_id_fkey" FOREIGN KEY ("tenant_id", "location_room_id") REFERENCES "timetable_rooms"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_tenant_id_asset_id_fkey" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_assignment_histories" ADD CONSTRAINT "asset_assignment_histories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_assignment_histories" ADD CONSTRAINT "asset_assignment_histories_tenant_id_asset_id_fkey" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_verification_sessions" ADD CONSTRAINT "asset_verification_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_verification_records" ADD CONSTRAINT "asset_verification_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_verification_records" ADD CONSTRAINT "asset_verification_records_tenant_id_session_id_fkey" FOREIGN KEY ("tenant_id", "session_id") REFERENCES "asset_verification_sessions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_verification_records" ADD CONSTRAINT "asset_verification_records_tenant_id_asset_id_fkey" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_depreciation_entries" ADD CONSTRAINT "asset_depreciation_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_depreciation_entries" ADD CONSTRAINT "asset_depreciation_entries_tenant_id_asset_id_fkey" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_depreciation_entries" ADD CONSTRAINT "asset_depreciation_entries_tenant_id_journal_entry_id_fkey" FOREIGN KEY ("tenant_id", "journal_entry_id") REFERENCES "journal_entries"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_disposal_requests" ADD CONSTRAINT "asset_disposal_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_disposal_requests" ADD CONSTRAINT "asset_disposal_requests_tenant_id_asset_id_fkey" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_disposal_requests" ADD CONSTRAINT "asset_disposal_requests_tenant_id_journal_entry_id_fkey" FOREIGN KEY ("tenant_id", "journal_entry_id") REFERENCES "journal_entries"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_maintenance_requests" ADD CONSTRAINT "asset_maintenance_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_maintenance_requests" ADD CONSTRAINT "asset_maintenance_requests_tenant_id_asset_id_fkey" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_preventive_schedules" ADD CONSTRAINT "asset_preventive_schedules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_preventive_schedules" ADD CONSTRAINT "asset_preventive_schedules_tenant_id_asset_id_fkey" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_preventive_schedules" ADD CONSTRAINT "asset_preventive_schedules_tenant_id_category_id_fkey" FOREIGN KEY ("tenant_id", "category_id") REFERENCES "asset_categories"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facility_room_bookings" ADD CONSTRAINT "facility_room_bookings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facility_room_bookings" ADD CONSTRAINT "facility_room_bookings_tenant_id_room_id_fkey" FOREIGN KEY ("tenant_id", "room_id") REFERENCES "timetable_rooms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_bank_items" ADD CONSTRAINT "question_bank_items_tenant_id_level_id_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_exams" ADD CONSTRAINT "online_exams_tenant_id_level_id_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_exams" ADD CONSTRAINT "online_exams_tenant_id_section_id_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_invoices" ADD CONSTRAINT "platform_invoices_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "tenant_subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "academic_programs_tenant_dept_idx" RENAME TO "academic_programs_tenant_id_department_id_idx";

-- RenameIndex
ALTER INDEX "academic_transcripts_tenant_number_key" RENAME TO "academic_transcripts_tenant_id_transcript_number_key";

-- RenameIndex
ALTER INDEX "academic_transcripts_tenant_token_key" RENAME TO "academic_transcripts_tenant_id_verification_token_key";

-- RenameIndex
ALTER INDEX "admission_applications_brn_bidx" RENAME TO "admission_applications_tenant_id_birth_reg_no_bidx_idx";

-- RenameIndex
ALTER INDEX "admission_applications_phone_bidx" RENAME TO "admission_applications_tenant_id_guardian_phone_bidx_idx";

-- RenameIndex
ALTER INDEX "admission_applications_status_check_idx" RENAME TO "admission_applications_tenant_id_tracking_code_guardian_pho_idx";

-- RenameIndex
ALTER INDEX "admission_cycles_tenant_id_dates_idx" RENAME TO "admission_cycles_tenant_id_open_date_close_date_idx";

-- RenameIndex
ALTER INDEX "admission_documents_tenant_id_app_idx" RENAME TO "admission_documents_tenant_id_application_id_idx";

-- RenameIndex
ALTER INDEX "admission_merit_lists_tenant_id_cycle_idx" RENAME TO "admission_merit_lists_tenant_id_cycle_id_idx";

-- RenameIndex
ALTER INDEX "admission_workflow_logs_tenant_id_app_idx" RENAME TO "admission_workflow_logs_tenant_id_application_id_idx";

-- RenameIndex
ALTER INDEX "admit_card_reissue_logs_tenant_card_idx" RENAME TO "admit_card_reissue_logs_tenant_id_admit_card_id_idx";

-- RenameIndex
ALTER INDEX "admit_cards_tenant_form_fillup_key" RENAME TO "admit_cards_tenant_id_form_fillup_id_key";

-- RenameIndex
ALTER INDEX "admit_cards_tenant_number_key" RENAME TO "admit_cards_tenant_id_admit_card_number_key";

-- RenameIndex
ALTER INDEX "admit_cards_tenant_student_idx" RENAME TO "admit_cards_tenant_id_student_id_idx";

-- RenameIndex
ALTER INDEX "admit_cards_tenant_token_key" RENAME TO "admit_cards_tenant_id_verification_token_key";

-- RenameIndex
ALTER INDEX "idx_asset_assignment_histories_tenant_asset" RENAME TO "asset_assignment_histories_tenant_id_asset_id_assigned_at_idx";

-- RenameIndex
ALTER INDEX "uq_asset_assignment_histories_tenant_id" RENAME TO "asset_assignment_histories_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "idx_asset_categories_tenant_active" RENAME TO "asset_categories_tenant_id_is_active_idx";

-- RenameIndex
ALTER INDEX "uq_asset_categories_tenant_code" RENAME TO "asset_categories_tenant_id_code_key";

-- RenameIndex
ALTER INDEX "uq_asset_categories_tenant_id" RENAME TO "asset_categories_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "idx_asset_depreciation_entries_tenant_period" RENAME TO "asset_depreciation_entries_tenant_id_period_date_idx";

-- RenameIndex
ALTER INDEX "uq_asset_depreciation_entries_asset_period" RENAME TO "asset_depreciation_entries_tenant_id_asset_id_period_date_key";

-- RenameIndex
ALTER INDEX "uq_asset_depreciation_entries_tenant_id" RENAME TO "asset_depreciation_entries_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "idx_asset_disposal_requests_tenant_asset_status" RENAME TO "asset_disposal_requests_tenant_id_asset_id_status_idx";

-- RenameIndex
ALTER INDEX "uq_asset_disposal_requests_tenant_id" RENAME TO "asset_disposal_requests_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "idx_asset_documents_tenant_asset" RENAME TO "asset_documents_tenant_id_asset_id_idx";

-- RenameIndex
ALTER INDEX "uq_asset_documents_tenant_id" RENAME TO "asset_documents_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "idx_asset_maintenance_requests_tenant_status" RENAME TO "asset_maintenance_requests_tenant_id_asset_id_status_idx";

-- RenameIndex
ALTER INDEX "uq_asset_maintenance_requests_tenant_id" RENAME TO "asset_maintenance_requests_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "uq_asset_maintenance_requests_tenant_number" RENAME TO "asset_maintenance_requests_tenant_id_request_number_key";

-- RenameIndex
ALTER INDEX "idx_asset_preventive_schedules_tenant_due" RENAME TO "asset_preventive_schedules_tenant_id_next_due_date_is_activ_idx";

-- RenameIndex
ALTER INDEX "uq_asset_preventive_schedules_tenant_id" RENAME TO "asset_preventive_schedules_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "idx_asset_verification_records_tenant_session_disc" RENAME TO "asset_verification_records_tenant_id_session_id_discrepancy_idx";

-- RenameIndex
ALTER INDEX "uq_asset_verification_records_session_asset" RENAME TO "asset_verification_records_tenant_id_session_id_asset_id_key";

-- RenameIndex
ALTER INDEX "uq_asset_verification_records_tenant_id" RENAME TO "asset_verification_records_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "idx_asset_verification_sessions_tenant_status" RENAME TO "asset_verification_sessions_tenant_id_status_idx";

-- RenameIndex
ALTER INDEX "uq_asset_verification_sessions_tenant_code" RENAME TO "asset_verification_sessions_tenant_id_session_code_key";

-- RenameIndex
ALTER INDEX "uq_asset_verification_sessions_tenant_id" RENAME TO "asset_verification_sessions_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "idx_assets_tenant_cat_status" RENAME TO "assets_tenant_id_category_id_status_idx";

-- RenameIndex
ALTER INDEX "idx_assets_tenant_custodian" RENAME TO "assets_tenant_id_custodian_user_id_idx";

-- RenameIndex
ALTER INDEX "idx_assets_tenant_room" RENAME TO "assets_tenant_id_location_room_id_idx";

-- RenameIndex
ALTER INDEX "uq_assets_tenant_id" RENAME TO "assets_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "uq_assets_tenant_tag" RENAME TO "assets_tenant_id_asset_tag_key";

-- RenameIndex
ALTER INDEX "board_registrations_tenant_bidx_idx" RENAME TO "board_registrations_tenant_id_registration_number_bidx_idx";

-- RenameIndex
ALTER INDEX "board_registrations_tenant_student_exam_key" RENAME TO "board_registrations_tenant_id_student_id_exam_type_key";

-- RenameIndex
ALTER INDEX "certificate_counters_tenant_type_key" RENAME TO "certificate_counters_tenant_id_type_code_key";

-- RenameIndex
ALTER INDEX "certificate_records_tenant_cert_num_key" RENAME TO "certificate_records_tenant_id_certificate_number_key";

-- RenameIndex
ALTER INDEX "certificate_records_tenant_student_idx" RENAME TO "certificate_records_tenant_id_student_id_idx";

-- RenameIndex
ALTER INDEX "certificate_records_tenant_type_status_idx" RENAME TO "certificate_records_tenant_id_type_code_status_idx";

-- RenameIndex
ALTER INDEX "certificate_templates_tenant_type_key" RENAME TO "certificate_templates_tenant_id_type_code_key";

-- RenameIndex
ALTER INDEX "complaint_attachments_tenant_complaint_idx" RENAME TO "complaint_attachments_tenant_id_complaint_id_idx";

-- RenameIndex
ALTER INDEX "complaint_notes_tenant_complaint_idx" RENAME TO "complaint_notes_tenant_id_complaint_id_idx";

-- RenameIndex
ALTER INDEX "complaints_tenant_category_idx" RENAME TO "complaints_tenant_id_category_idx";

-- RenameIndex
ALTER INDEX "complaints_tenant_status_idx" RENAME TO "complaints_tenant_id_status_idx";

-- RenameIndex
ALTER INDEX "complaints_tenant_submitter_idx" RENAME TO "complaints_tenant_id_submitter_user_id_idx";

-- RenameIndex
ALTER INDEX "conversation_messages_tenant_abuse_idx" RENAME TO "conversation_messages_tenant_id_is_abuse_flagged_idx";

-- RenameIndex
ALTER INDEX "conversation_messages_tenant_conv_created_idx" RENAME TO "conversation_messages_tenant_id_conversation_id_created_at_idx";

-- RenameIndex
ALTER INDEX "conversation_messages_tenant_sender_idx" RENAME TO "conversation_messages_tenant_id_sender_user_id_idx";

-- RenameIndex
ALTER INDEX "conversations_tenant_guardian_staff_student_key" RENAME TO "conversations_tenant_id_guardian_user_id_staff_user_id_stud_key";

-- RenameIndex
ALTER INDEX "counseling_break_glass_accesses_tenant_id_student_id_is_active_" RENAME TO "counseling_break_glass_accesses_tenant_id_student_id_is_act_idx";

-- RenameIndex
ALTER INDEX "course_offerings_tenant_term_course_sec_key" RENAME TO "course_offerings_tenant_id_academic_year_id_term_code_curri_key";

-- RenameIndex
ALTER INDEX "course_offerings_tenant_term_idx" RENAME TO "course_offerings_tenant_id_term_code_idx";

-- RenameIndex
ALTER INDEX "course_prerequisites_tenant_course_prereq_key" RENAME TO "course_prerequisites_tenant_id_curriculum_course_id_prerequ_key";

-- RenameIndex
ALTER INDEX "curriculum_courses_tenant_curr_code_key" RENAME TO "curriculum_courses_tenant_id_curriculum_id_course_code_key";

-- RenameIndex
ALTER INDEX "curriculum_courses_tenant_sem_idx" RENAME TO "curriculum_courses_tenant_id_semester_number_idx";

-- RenameIndex
ALTER INDEX "curriculums_tenant_program_year_key" RENAME TO "curriculums_tenant_id_program_id_regulation_year_key";

-- RenameIndex
ALTER INDEX "department_budgets_tenant_id_department_fiscal_year_account_id_" RENAME TO "department_budgets_tenant_id_department_fiscal_year_account_key";

-- RenameIndex
ALTER INDEX "device_attendance_events_tenant_device_person_time_key" RENAME TO "device_attendance_events_tenant_id_device_id_person_id_even_key";

-- RenameIndex
ALTER INDEX "device_attendance_events_tenant_person_time_idx" RENAME TO "device_attendance_events_tenant_id_person_id_event_time_idx";

-- RenameIndex
ALTER INDEX "device_attendance_events_tenant_time_idx" RENAME TO "device_attendance_events_tenant_id_event_time_idx";

-- RenameIndex
ALTER INDEX "device_card_enrollments_tenant_card_hash_key" RENAME TO "device_card_enrollments_tenant_id_card_hash_key";

-- RenameIndex
ALTER INDEX "device_card_enrollments_tenant_student_idx" RENAME TO "device_card_enrollments_tenant_id_student_id_idx";

-- RenameIndex
ALTER INDEX "device_card_enrollments_tenant_teacher_idx" RENAME TO "device_card_enrollments_tenant_id_teacher_id_idx";

-- RenameIndex
ALTER INDEX "device_event_anomalies_tenant_person_idx" RENAME TO "device_event_anomalies_tenant_id_person_id_idx";

-- RenameIndex
ALTER INDEX "device_event_anomalies_tenant_status_created_idx" RENAME TO "device_event_anomalies_tenant_id_status_created_at_idx";

-- RenameIndex
ALTER INDEX "device_nonces_tenant_device_nonce_key" RENAME TO "device_nonces_tenant_id_device_id_nonce_key";

-- RenameIndex
ALTER INDEX "device_nonces_tenant_expires_idx" RENAME TO "device_nonces_tenant_id_expires_at_idx";

-- RenameIndex
ALTER INDEX "device_person_mappings_tenant_person_key" RENAME TO "device_person_mappings_tenant_id_person_id_key";

-- RenameIndex
ALTER INDEX "device_person_mappings_tenant_student_idx" RENAME TO "device_person_mappings_tenant_id_student_id_idx";

-- RenameIndex
ALTER INDEX "device_person_mappings_tenant_teacher_idx" RENAME TO "device_person_mappings_tenant_id_teacher_id_idx";

-- RenameIndex
ALTER INDEX "devices_tenant_status_idx" RENAME TO "devices_tenant_id_status_idx";

-- RenameIndex
ALTER INDEX "discount_rules_tenant_plan_idx" RENAME TO "discount_rules_tenant_id_fee_plan_id_idx";

-- RenameIndex
ALTER INDEX "exam_form_fillups_tenant_student_idx" RENAME TO "exam_form_fillups_tenant_id_student_id_idx";

-- RenameIndex
ALTER INDEX "exam_form_fillups_tenant_student_window_key" RENAME TO "exam_form_fillups_tenant_id_student_id_window_id_key";

-- RenameIndex
ALTER INDEX "exam_form_fillups_tenant_window_idx" RENAME TO "exam_form_fillups_tenant_id_window_id_idx";

-- RenameIndex
ALTER INDEX "exam_marks_unique_entry" RENAME TO "exam_marks_tenant_id_exam_id_exam_schedule_id_student_id_key";

-- RenameIndex
ALTER INDEX "exam_marks_submissions_unique_target" RENAME TO "exam_marks_submissions_tenant_id_exam_schedule_id_section_i_key";

-- RenameIndex
ALTER INDEX "exam_results_unique_student" RENAME TO "exam_results_tenant_id_exam_id_student_id_key";

-- RenameIndex
ALTER INDEX "idx_facility_room_bookings_tenant_room_time" RENAME TO "facility_room_bookings_tenant_id_room_id_start_time_end_tim_idx";

-- RenameIndex
ALTER INDEX "idx_facility_room_bookings_tenant_status" RENAME TO "facility_room_bookings_tenant_id_status_start_time_idx";

-- RenameIndex
ALTER INDEX "uq_facility_room_bookings_tenant_id" RENAME TO "facility_room_bookings_tenant_id_id_key";

-- RenameIndex
ALTER INDEX "uq_facility_room_bookings_tenant_ref" RENAME TO "facility_room_bookings_tenant_id_booking_reference_key";

-- RenameIndex
ALTER INDEX "fee_plan_items_tenant_plan_idx" RENAME TO "fee_plan_items_tenant_id_fee_plan_id_idx";

-- RenameIndex
ALTER INDEX "fee_plans_tenant_code_idx" RENAME TO "fee_plans_tenant_id_code_idx";

-- RenameIndex
ALTER INDEX "fee_plans_tenant_code_version_key" RENAME TO "fee_plans_tenant_id_code_version_key";

-- RenameIndex
ALTER INDEX "form_fillup_export_logs_tenant_user_idx" RENAME TO "form_fillup_export_logs_tenant_id_exported_by_id_idx";

-- RenameIndex
ALTER INDEX "form_fillup_windows_tenant_exam_type_idx" RENAME TO "form_fillup_windows_tenant_id_exam_type_idx";

-- RenameIndex
ALTER INDEX "grade_scale_rows_tenant_scale_idx" RENAME TO "grade_scale_rows_tenant_id_grade_scale_id_idx";

-- RenameIndex
ALTER INDEX "grading_policies_tenant_code_idx" RENAME TO "grading_policies_tenant_id_code_idx";

-- RenameIndex
ALTER INDEX "grading_policies_tenant_code_version_key" RENAME TO "grading_policies_tenant_id_code_version_key";

-- RenameIndex
ALTER INDEX "hostel_allocation_histories_tenant_student_idx" RENAME TO "hostel_allocation_histories_tenant_id_student_id_transfer_d_idx";

-- RenameIndex
ALTER INDEX "hostel_bed_allocations_tenant_bed_idx" RENAME TO "hostel_bed_allocations_tenant_id_bed_id_status_idx";

-- RenameIndex
ALTER INDEX "hostel_bed_allocations_tenant_student_idx" RENAME TO "hostel_bed_allocations_tenant_id_student_id_status_idx";

-- RenameIndex
ALTER INDEX "hostel_beds_unique_bed" RENAME TO "hostel_beds_tenant_id_room_id_bed_number_key";

-- RenameIndex
ALTER INDEX "hostel_buildings_tenant_code_key" RENAME TO "hostel_buildings_tenant_id_code_key";

-- RenameIndex
ALTER INDEX "hostel_incidents_tenant_student_date_idx" RENAME TO "hostel_incidents_tenant_id_student_id_incident_date_idx";

-- RenameIndex
ALTER INDEX "hostel_meal_attendances_tenant_date_idx" RENAME TO "hostel_meal_attendances_tenant_id_meal_date_meal_type_idx";

-- RenameIndex
ALTER INDEX "hostel_meal_attendances_unique" RENAME TO "hostel_meal_attendances_tenant_id_student_id_meal_date_meal_key";

-- RenameIndex
ALTER INDEX "hostel_meal_plans_tenant_code_key" RENAME TO "hostel_meal_plans_tenant_id_code_key";

-- RenameIndex
ALTER INDEX "hostel_night_attendances_tenant_date_idx" RENAME TO "hostel_night_attendances_tenant_id_attendance_date_status_idx";

-- RenameIndex
ALTER INDEX "hostel_night_attendances_unique" RENAME TO "hostel_night_attendances_tenant_id_student_id_attendance_da_key";

-- RenameIndex
ALTER INDEX "hostel_outpass_requests_tenant_status_time_idx" RENAME TO "hostel_outpass_requests_tenant_id_status_out_time_expected_idx";

-- RenameIndex
ALTER INDEX "hostel_outpass_requests_tenant_student_idx" RENAME TO "hostel_outpass_requests_tenant_id_student_id_status_idx";

-- RenameIndex
ALTER INDEX "hostel_rooms_unique_number" RENAME TO "hostel_rooms_tenant_id_building_id_room_number_key";

-- RenameIndex
ALTER INDEX "hostel_visitor_logs_tenant_student_idx" RENAME TO "hostel_visitor_logs_tenant_id_student_id_time_in_idx";

-- RenameIndex
ALTER INDEX "hr_leave_balance_records_tenant_id_staff_profile_id_leave_type_" RENAME TO "hr_leave_balance_records_tenant_id_staff_profile_id_leave_t_key";

-- RenameIndex
ALTER INDEX "hr_service_records_tenant_id_staff_profile_id_effective_date_id" RENAME TO "hr_service_records_tenant_id_staff_profile_id_effective_dat_idx";

-- RenameIndex
ALTER INDEX "id_card_records_opaque_token_idx" RENAME TO "id_card_records_opaque_signed_token_idx";

-- RenameIndex
ALTER INDEX "id_card_records_opaque_token_key" RENAME TO "id_card_records_opaque_signed_token_key";

-- RenameIndex
ALTER INDEX "id_card_records_tenant_card_number_key" RENAME TO "id_card_records_tenant_id_card_number_key";

-- RenameIndex
ALTER INDEX "id_card_records_tenant_student_status_idx" RENAME TO "id_card_records_tenant_id_student_id_status_idx";

-- RenameIndex
ALTER INDEX "id_card_records_tenant_user_status_idx" RENAME TO "id_card_records_tenant_id_user_id_status_idx";

-- RenameIndex
ALTER INDEX "impersonation_sessions_tenant_target_idx" RENAME TO "impersonation_sessions_tenant_id_target_user_id_idx";

-- RenameIndex
ALTER INDEX "installment_schedules_tenant_plan_idx" RENAME TO "installment_schedules_tenant_id_fee_plan_id_idx";

-- RenameIndex
ALTER INDEX "inventory_stock_transactions_tenant_id_store_id_item_id_created" RENAME TO "inventory_stock_transactions_tenant_id_store_id_item_id_cre_idx";

-- RenameIndex
ALTER INDEX "kg_media_tags_unique_tag" RENAME TO "kg_media_tags_tenant_id_media_item_id_student_id_key";

-- RenameIndex
ALTER INDEX "kg_student_milestones_unique_evaluation" RENAME TO "kg_student_milestones_tenant_id_student_id_skill_id_academi_key";

-- RenameIndex
ALTER INDEX "late_fine_rules_tenant_plan_idx" RENAME TO "late_fine_rules_tenant_id_fee_plan_id_idx";

-- RenameIndex
ALTER INDEX "level_subjects_unique_level_subject_group" RENAME TO "level_subjects_tenant_id_level_id_subject_id_subject_group__key";

-- RenameIndex
ALTER INDEX "lms_live_session_attendances_tenant_id_session_student_key" RENAME TO "lms_live_session_attendances_tenant_id_live_session_id_stud_key";

-- RenameIndex
ALTER INDEX "login_attempts_tenant_id_identifier_ip_key" RENAME TO "login_attempts_tenant_id_identifier_ip_address_key";

-- RenameIndex
ALTER INDEX "login_attempts_tenant_id_ip_idx" RENAME TO "login_attempts_tenant_id_ip_address_idx";

-- RenameIndex
ALTER INDEX "madrasa_halaqa_students_tenant_student_idx" RENAME TO "madrasa_halaqa_students_tenant_id_student_id_status_idx";

-- RenameIndex
ALTER INDEX "madrasa_halaqa_students_unique" RENAME TO "madrasa_halaqa_students_tenant_id_halaqa_id_student_id_key";

-- RenameIndex
ALTER INDEX "madrasa_halaqat_tenant_ustad_idx" RENAME TO "madrasa_halaqat_tenant_id_ustad_id_is_active_idx";

-- RenameIndex
ALTER INDEX "madrasa_hifz_milestones_tenant_student_type_idx" RENAME TO "madrasa_hifz_milestones_tenant_id_student_id_milestone_type_idx";

-- RenameIndex
ALTER INDEX "madrasa_hifz_records_tenant_halaqa_date_idx" RENAME TO "madrasa_hifz_records_tenant_id_halaqa_id_record_date_idx";

-- RenameIndex
ALTER INDEX "madrasa_hifz_records_tenant_student_date_idx" RENAME TO "madrasa_hifz_records_tenant_id_student_id_record_date_idx";

-- RenameIndex
ALTER INDEX "message_attachments_tenant_msg_idx" RENAME TO "message_attachments_tenant_id_message_id_idx";

-- RenameIndex
ALTER INDEX "message_reports_tenant_msg_idx" RENAME TO "message_reports_tenant_id_message_id_idx";

-- RenameIndex
ALTER INDEX "message_reports_tenant_status_idx" RENAME TO "message_reports_tenant_id_status_idx";

-- RenameIndex
ALTER INDEX "online_exam_attempts_tenant_id_exam_id_student_id_attempt_numbe" RENAME TO "online_exam_attempts_tenant_id_exam_id_student_id_attempt_n_key";

-- RenameIndex
ALTER INDEX "platform_invoices_period_unique" RENAME TO "platform_invoices_tenant_id_billing_period_start_billing_pe_key";

-- RenameIndex
ALTER INDEX "promotion_batches_tenant_id_from_to_idx" RENAME TO "promotion_batches_tenant_id_from_academic_year_id_to_academ_idx";

-- RenameIndex
ALTER INDEX "promotion_student_actions_batch_student_key" RENAME TO "promotion_student_actions_tenant_id_batch_id_student_id_key";

-- RenameIndex
ALTER INDEX "promotion_student_actions_tenant_batch_idx" RENAME TO "promotion_student_actions_tenant_id_batch_id_idx";

-- RenameIndex
ALTER INDEX "promotion_student_actions_tenant_student_idx" RENAME TO "promotion_student_actions_tenant_id_student_id_idx";

-- RenameIndex
ALTER INDEX "qr_attendance_scans_tenant_id_student_date_period_window_key" RENAME TO "qr_attendance_scans_tenant_id_student_id_date_period_qr_win_key";

-- RenameIndex
ALTER INDEX "registration_audit_logs_tenant_student_idx" RENAME TO "registration_audit_logs_tenant_id_student_id_idx";

-- RenameIndex
ALTER INDEX "registration_windows_tenant_year_term_key" RENAME TO "registration_windows_tenant_id_academic_year_id_term_code_key";

-- RenameIndex
ALTER INDEX "scheduled_reports_tenant_id_next_run_idx" RENAME TO "scheduled_reports_tenant_id_next_run_at_idx";

-- RenameIndex
ALTER INDEX "scheduled_reports_tenant_id_report_def_idx" RENAME TO "scheduled_reports_tenant_id_report_definition_id_idx";

-- RenameIndex
ALTER INDEX "scholarship_applications_tenant_id_scheme_id_student_id_academi" RENAME TO "scholarship_applications_tenant_id_scheme_id_student_id_aca_key";

-- RenameIndex
ALTER INDEX "section_subject_teachers_unique_assignment" RENAME TO "section_subject_teachers_tenant_id_section_id_subject_id_te_key";

-- RenameIndex
ALTER INDEX "sections_tenant_year_level_shift_name_key" RENAME TO "sections_tenant_id_academic_year_id_level_id_shift_id_name_key";

-- RenameIndex
ALTER INDEX "semester_result_amendments_tenant_res_idx" RENAME TO "semester_result_amendments_tenant_id_semester_result_id_idx";

-- RenameIndex
ALTER INDEX "staff_leave_balances_tenant_id_teacher_leave_year_key" RENAME TO "staff_leave_balances_tenant_id_teacher_id_leave_type_id_yea_key";

-- RenameIndex
ALTER INDEX "student_course_grades_tenant_std_course_term_key" RENAME TO "student_course_grades_tenant_id_student_id_curriculum_cours_key";

-- RenameIndex
ALTER INDEX "student_course_reg_tenant_std_term_idx" RENAME TO "student_course_registrations_tenant_id_student_id_term_code_idx";

-- RenameIndex
ALTER INDEX "student_course_registrations_tenant_student_offering_key" RENAME TO "student_course_registrations_tenant_id_student_id_course_of_key";

-- RenameIndex
ALTER INDEX "student_enrollments_tenant_id_year_level_section_idx" RENAME TO "student_enrollments_tenant_id_academic_year_id_level_id_sec_idx";

-- RenameIndex
ALTER INDEX "student_sem_results_tenant_student_idx" RENAME TO "student_semester_results_tenant_id_student_id_idx";

-- RenameIndex
ALTER INDEX "student_semester_results_tenant_student_term_key" RENAME TO "student_semester_results_tenant_id_student_id_term_code_key";

-- RenameIndex
ALTER INDEX "student_subject_choices_tenant_student_comb_key" RENAME TO "student_subject_choices_tenant_id_student_id_combination_id_key";

-- RenameIndex
ALTER INDEX "student_subject_choices_tenant_student_idx" RENAME TO "student_subject_choices_tenant_id_student_id_idx";

-- RenameIndex
ALTER INDEX "subject_combinations_tenant_stream_idx" RENAME TO "subject_combinations_tenant_id_stream_idx";

-- RenameIndex
ALTER INDEX "subscription_usage_records_period_unique" RENAME TO "subscription_usage_records_tenant_id_billing_period_start_b_key";

-- RenameIndex
ALTER INDEX "substitute_assignments_tenant_sub_date_idx" RENAME TO "substitute_teacher_assignments_tenant_id_substitute_teacher_idx";

-- RenameIndex
ALTER INDEX "substitute_teacher_assignments_tenant_date_period_sub_key" RENAME TO "substitute_teacher_assignments_tenant_id_date_period_id_sub_key";

-- RenameIndex
ALTER INDEX "substitute_teacher_assignments_tenant_date_slot_key" RENAME TO "substitute_teacher_assignments_tenant_id_date_timetable_slo_key";

-- RenameIndex
ALTER INDEX "teacher_availabilities_tenant_teacher_day_idx" RENAME TO "teacher_availabilities_tenant_id_teacher_id_day_of_week_idx";

-- RenameIndex
ALTER INDEX "teaching_loads_tenant_section_idx" RENAME TO "teaching_loads_tenant_id_section_id_idx";

-- RenameIndex
ALTER INDEX "teaching_loads_tenant_teacher_idx" RENAME TO "teaching_loads_tenant_id_teacher_id_idx";

-- RenameIndex
ALTER INDEX "teaching_loads_tenant_year_sec_sub_teach_key" RENAME TO "teaching_loads_tenant_id_academic_year_id_section_id_subjec_key";

-- RenameIndex
ALTER INDEX "terms_tenant_id_year_name_key" RENAME TO "terms_tenant_id_academic_year_id_name_key";

-- RenameIndex
ALTER INDEX "timetable_audit_logs_tenant_timetable_idx" RENAME TO "timetable_audit_logs_tenant_id_timetable_id_idx";

-- RenameIndex
ALTER INDEX "timetable_periods_tenant_shift_idx" RENAME TO "timetable_periods_tenant_id_shift_id_idx";

-- RenameIndex
ALTER INDEX "timetable_periods_tenant_shift_period_key" RENAME TO "timetable_periods_tenant_id_shift_id_period_number_key";

-- RenameIndex
ALTER INDEX "timetable_rooms_tenant_type_idx" RENAME TO "timetable_rooms_tenant_id_room_type_idx";

-- RenameIndex
ALTER INDEX "timetable_slots_tenant_section_idx" RENAME TO "timetable_slots_tenant_id_section_id_idx";

-- RenameIndex
ALTER INDEX "timetable_slots_tenant_teacher_idx" RENAME TO "timetable_slots_tenant_id_teacher_id_idx";

-- RenameIndex
ALTER INDEX "timetable_slots_tenant_timetable_idx" RENAME TO "timetable_slots_tenant_id_timetable_id_idx";

-- RenameIndex
ALTER INDEX "timetables_tenant_year_status_idx" RENAME TO "timetables_tenant_id_academic_year_id_status_idx";

-- RenameIndex
ALTER INDEX "transport_attendances_tenant_id_trip_id_student_id_event_type_i" RENAME TO "transport_attendances_tenant_id_trip_id_student_id_event_ty_idx";

-- RenameIndex
ALTER INDEX "transport_student_assignments_tenant_id_student_id_is_active_id" RENAME TO "transport_student_assignments_tenant_id_student_id_is_activ_idx";

-- RenameIndex
ALTER INDEX "user_blocks_tenant_blocked_idx" RENAME TO "user_blocks_tenant_id_blocked_user_id_idx";

-- RenameIndex
ALTER INDEX "user_blocks_tenant_blocker_blocked_key" RENAME TO "user_blocks_tenant_id_blocker_user_id_blocked_user_id_key";

-- RenameIndex
ALTER INDEX "user_blocks_tenant_blocker_idx" RENAME TO "user_blocks_tenant_id_blocker_user_id_idx";

-- RenameIndex
ALTER INDEX "visitor_blacklists_tenant_active_idx" RENAME TO "visitor_blacklists_tenant_id_is_active_idx";

-- RenameIndex
ALTER INDEX "visitor_blacklists_tenant_phone_idx" RENAME TO "visitor_blacklists_tenant_id_phone_idx";

-- RenameIndex
ALTER INDEX "visitor_logs_tenant_arrival_idx" RENAME TO "visitor_logs_tenant_id_scheduled_arrival_idx";

-- RenameIndex
ALTER INDEX "visitor_logs_tenant_checked_in_idx" RENAME TO "visitor_logs_tenant_id_checked_in_at_idx";

-- RenameIndex
ALTER INDEX "visitor_logs_tenant_phone_idx" RENAME TO "visitor_logs_tenant_id_phone_idx";

-- RenameIndex
ALTER INDEX "visitor_logs_tenant_status_idx" RENAME TO "visitor_logs_tenant_id_status_idx";
