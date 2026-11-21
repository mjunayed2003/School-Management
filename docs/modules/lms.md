# Learning Management System (LMS) Architecture

## 1. Overview

The LMS module (`backend/src/modules/lms`) provides digital course delivery, structured modular lessons, file attachments, allowlisted video embeds, virtual live classes, assignments with rubrics and grade release, student progress tracking, and moderated course discussions for Bangladeshi schools, colleges, madrasas, and polytechnics.

In accordance with `AGENTS.md`:

- **Tenant Isolation & Forced RLS**: All 12 tables have `tenant_id NOT NULL`, composite foreign keys `[tenant_id, ..._id]`, and `ENABLE & FORCE ROW LEVEL SECURITY` with `app_runtime` database role grants.
- **Feature Flag Protection**: Guarded at the controller level with `@RequiresFeature(APP_FEATURES.LMS)`.
- **Derived Enrollment**: Student enrollment is strictly derived from section and subject enrollment (`studentEnrollments`), never self-assigned. Unenrolled students cannot access courses, lessons, or materials.
- **Restricted Guardian Visibility**: Guardians can only view the progress and grades of their own verified linked children (`studentGuardians`).
- **File Security Rules**: Uploaded lesson attachments follow strict file security (magic byte verification, size <= 15MB, random storage keys, SHA-256 checksums, tenant-scoped private directories, and HMAC-signed short-lived download tokens).
- **Allowlisted Video Providers**: Video upload is out of scope. Links are restricted strictly to allowlisted hosts (`youtube.com`, `youtu.be`, `vimeo.com`, `drive.google.com`). All disallowed domains are rejected.
- **Sanitized Rich Text**: All lesson contents, assignment instructions, and discussion bodies pass through an allowlist HTML sanitizer that strips all scripts, event handlers, and iframes.
- **Time-Windowed Virtual Live Classes**: Meeting links for Zoom, Google Meet, Microsoft Teams, and Jitsi are visible to learners only within a 30-minute window prior to session start up to session end. Outside this window, meeting URLs and credentials are automatically redacted.
- **Moderated Course Discussions**: Discussions are scoped strictly to course Q&A. P2P direct messaging between students is strictly impossible. Posts pass through a bilingual abuse filter (Bangla and English profanity detection) and per-user sliding-window rate limiting.
- **Assignments with Rubrics & Grade Release**: Builds on homework concepts with rubric criteria breakdown. Grades and feedback remain confidential until the instructor explicitly triggers grade release.
- **Module Decoupling**: Reuses `academic-structure`, `students`, `teachers`, `attendance`, `notifications`, and `messaging` strictly via public APIs and utilities.

---

## 2. Permission Matrix

| Role                        | Permissions              | Access Scope                                                                                                                                                                              |
| --------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Platform / Tenant Admin** | `lms.manage`, `lms.read` | Full management across all courses, modules, lessons, assignments, and discussions in tenant.                                                                                             |
| **Teacher (Assigned)**      | `lms.teach`, `lms.read`  | Can create, edit, publish courses, modules, lessons, assignments, schedule live sessions, grade submissions, and moderate discussions for assigned section-subjects.                      |
| **Teacher (Unassigned)**    | `lms.read`               | Read-only access to published courses unless assigned.                                                                                                                                    |
| **Student (Enrolled)**      | `lms.read`               | View published courses/lessons for their enrolled section, view materials via signed tokens, submit assignments, join live classes in window, ask/reply in discussion, view own progress. |
| **Student (Unenrolled)**    | None                     | **403 Forbidden** on course, modules, lessons, materials, live classes, and discussions.                                                                                                  |
| **Guardian**                | `lms.read`               | View published course overview and own child's progress/released grades. Blocked from viewing other students.                                                                             |

---

## 3. Data Model & Architecture

### 3.1 Course Structure

- **`lms_courses`**: Course mapped to `academicYearId`, `levelId`, `sectionId`, `subjectId`, and primary `teacherId`. Tracks `status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`).
- **`lms_modules`**: Thematic sections/chapters ordered by `order_index`. Must be flagged `is_published: true` to be visible to learners.
- **`lms_lessons`**: Content delivery unit containing sanitized rich text, allowlisted video link (`video_provider`), and optional scheduled `release_date`.

### 3.2 File Security & Lesson Attachments

- **`lms_lesson_attachments`**: Stores file metadata (`fileName`, `storageKey`, `fileSizeBytes`, `mimeType`, `checksumSha256`).
- Physical files stored under `uploads/lms/<tenantId>/materials/<uuid>.<ext>`.
- Magic byte validation and malware-scan hook: PDF, PNG, JPEG, WEBP, and Office documents (DOCX, XLSX, PPTX). Executable binaries (Windows PE/MZ, Linux ELF), shell scripts, and script polyglots containing `<script`, `<?php`, `<svg`, `<!doctype html`, or `eval(` are rejected.
- Signed URLs: HMAC-SHA256 token encoding `${tenantId}:${actorUserId}:${expiresAt}:${signature}` with a 15-minute expiration. Downloads verify checksum and tenant isolation before streaming.

### 3.3 Assignments, Rubrics & Grade Release

- **`lms_assignments`**: Assignment definition with `total_points`, `due_date`, `allow_late_submissions`, `rubric_criteria` (JSONB criteria list with `id`, `title`, `maxPoints`), and `grades_released` flag.
- **`lms_submissions`**: Student work with `submission_text`, `attachment_keys_json`, `is_late` flag, `grade_points`, `rubric_scores`, `feedback`, and `graded_by_id`.
- **Grade Release Rule**: Until `grades_released: true` is executed by the instructor, `gradePoints`, `rubricScores`, and `feedback` are redacted from student and guardian API responses.

### 3.4 Live Class Scheduling & Privacy Window

- **`lms_live_sessions`**: Virtual class session with provider (`ZOOM`, `GOOGLE_MEET`, `MICROSOFT_TEAMS`, `JITSI`) and validated HTTPS meeting URL.
- **Time-Window Rule**: Meeting links are only revealed to enrolled students and guardians between `startTime - 30 minutes` and `endTime`. Outside this window, `meetingUrl` and `meetingPassword` are returned as `null` with a notice message.
- **Attendance**: Records session join attendance via `lms_live_session_attendances`.

### 3.5 Progress Tracking

- **`lms_lesson_progresses`**: Per-student, per-lesson status tracking (`NOT_STARTED`, `VIEWED`, `COMPLETED`).
- Viewing a lesson automatically marks it `VIEWED`. Students explicitly mark a lesson `COMPLETED`.
- Guardians querying progress can only inspect their own verified linked children.
- Teachers access the section progress dashboard aggregating completion percentages across all enrolled students.

### 3.6 Moderated Course Discussions

- **`lms_discussion_questions` & `lms_discussion_replies`**: Threaded Q&A per course.
- **Abuse Filter**: Scans title and body against bilingual abusive terms (Bangla Unicode, Banglish, and English) with zero-width character stripping and leetspeak normalization.
- **Rate Limiting**: In-memory sliding window prevents automated spamming (max 5 posts/min).
- **Anti-DM Invariant**: No peer-to-peer student messaging channel exists in the LMS. All interactions are public to the course section and visible to the instructor.

---

## 4. Verification & Testing

The security test suite (`backend/src/modules/lms/tests/lms-security.spec.ts`) covers:

1. **Enrollment Boundary**: Unenrolled students cannot access courses, modules, lessons, or attachments (403 Forbidden).
2. **Guardian Confidentiality**: Guardian can view only their own child's progress; requests for other students are rejected.
3. **Teacher Assignment Enforcement**: Unassigned teachers cannot edit, publish, or modify courses belonging to another section or instructor.
4. **Unpublished & Scheduled Content**: Draft courses, unpublished modules, draft lessons, and lessons with future `releaseDate` remain invisible to learners.
5. **XSS Sanitization**: Malicious script tags, onerror payloads, javascript: links, and raw iframes in rich text are stripped.
6. **Video Host Allowlist**: Videos from unauthorized hosts (e.g., `evil-stream.com`) are rejected; only allowlisted providers (YouTube, Vimeo, Google Drive) pass.
7. **Virtual Live Privacy**: Meeting links are redacted before the 30-minute pre-session window and revealed only during class time. Disallowed meeting domains are rejected.
8. **File Security & Token Expiry**: Tampered or expired signed download tokens are rejected; invalid magic bytes and executable polyglots are blocked.
9. **Grade Release Protection**: Student submission scores and feedback remain hidden until grade release is triggered.
10. **Discussion Moderation & Abuse**: Bilingual profanity is caught and blocked; rate limiting prevents spamming.
11. **Cross-Tenant Isolation**: Tenant B cannot access Tenant A's courses, lessons, materials, or discussions.
