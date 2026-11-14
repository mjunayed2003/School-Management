---
phase: 3
plan: 3
wave: 2
depends_on: [1]
---

# Plan 3.3: Syllabus & Lesson Plan Tracker with Principal Progress Dashboard

## Objective

Implement Syllabus Chapter management and Lesson Plan tracking: teachers plan lessons by period, tick completed topics, and the system aggregates syllabus completion percentages per teacher/subject for the Principal's monitoring dashboard.

## Context

- .gsd/SPEC.md — Module 3: Syllabus & Lesson Plan Tracker
- backend/src/academic/ — Academic service, database models

## Tasks

<task type="auto">
  <name>Implement Syllabus & Lesson Plan Tracker & Progress Analytics</name>
  <files>
    backend/src/academic/schemas/syllabus.schema.ts
    backend/src/academic/syllabus.service.ts
    backend/src/academic/syllabus.controller.ts
    backend/src/academic/academic.module.ts
    backend/src/academic/academic.spec.ts
  </files>
  <action>
    1. Schemas:
       - createChapterSchema: classId, subjectId, chapterNo, title, description, totalEstimatedPeriods
       - createLessonPlanSchema: chapterId, topic, plannedDate, periodNo, notes
       - completeLessonPlanSchema: actualCompletedDate, teacherRemarks
    2. Logic:
       - Chapter CRUD & bulk upload
       - Lesson plan CRUD & completion toggle
       - When all lesson plans in chapter complete, auto-mark chapter complete
       - Progress Dashboard (`GET /api/v1/academic/syllabus/progress-dashboard`):
         - Aggregates by class & subject: total chapters, completed chapters, % progress
         - Teacher performance overview: on-schedule vs delayed lessons
    3. Comprehensive Unit Tests:
       - Test routine conflict detection
       - Test syllabus progress calculation
       - Test session archive logic
  </action>
  <verify>
    cd backend && pnpm test && pnpm lint && pnpm build
  </verify>
  <done>
    - Syllabus progress tracked dynamically
    - Teachers can mark daily progress
    - Principal can monitor syllabus completion percentages
    - All tests pass, build succeeds
  </done>
</task>

## Success Criteria

- [ ] Syllabus chapters and lesson plans can be managed and marked completed
- [ ] Progress dashboard returns real percentage completion by subject and teacher
- [ ] Comprehensive unit test suite passes for Phase 3
