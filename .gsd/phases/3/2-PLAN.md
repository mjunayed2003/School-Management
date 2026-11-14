---
phase: 3
plan: 2
wave: 2
depends_on: [1]
---

# Plan 3.2: Smart Routine Builder with Teacher & Room Conflict Detection

## Objective

Implement the Smart Routine Builder engine that creates weekly schedules (Saturday to Friday) with automated conflict detection: red alert if a teacher is double-booked at the same time across different classes/sections, room conflict detection, routine matrix generation (grid view by class/section), and teacher's personal schedule view.

## Context

- .gsd/SPEC.md — Module 3: Smart Routine Builder (Conflict Detection)
- backend/src/academic/ — Academic structure service and models

## Tasks

<task type="auto">
  <name>Implement Routine Engine with Conflict Detection</name>
  <files>
    backend/src/academic/schemas/routine.schema.ts
    backend/src/academic/routine.service.ts
    backend/src/academic/routine.controller.ts
    backend/src/academic/academic.module.ts
  </files>
  <action>
    1. Validation Schemas:
       - createRoutineSchema: sessionId, classId, sectionId, subjectId, teacherId, dayOfWeek, startTime, endTime, roomNo
       - checkConflictSchema: teacherId, dayOfWeek, startTime, endTime, roomNo, excludeRoutineId
    2. Conflict Detection Logic:
       - Query overlapping routines: `startTime < newEndTime && endTime > newStartTime` on the same `sessionId`, `dayOfWeek`.
       - Check teacher double booking: if found, throw ConflictException with detailed warning: "Teacher is already assigned to {class} Section {section} at {time} on {day}".
       - Check room double booking: if room specified and in use, throw ConflictException.
    3. Grid Matrix Builder:
       - Build 2D routine grid (Days x Time slots) for class/section.
    4. Teacher Personal Routine:
       - Fetch routine items for authenticated teacher.
  </action>
  <verify>
    cd backend && npx tsc --noEmit
  </verify>
  <done>
    - Teacher conflicts immediately detected and prevented
    - Room conflicts prevented
    - Grid view available for admin/students
    - Personal schedule available for teachers
  </done>
</task>

## Success Criteria

- [ ] Overlapping teacher schedules rejected with ConflictException (Red Alert)
- [ ] Overlapping room bookings rejected with ConflictException
- [ ] Routine grid endpoint returns organized schedule by day
- [ ] Teacher can fetch personal weekly timetable
