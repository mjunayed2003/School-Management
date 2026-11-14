---
phase: 3
plan: 1
wave: 1
---

# Plan 3.1: Academic Structure & Configuration Database Models & CRUD

## Objective

Define the 11 database models for Module 3 in `schema.prisma`, update database client, and implement Academic Structure APIs: Academic Sessions (with current session and archiving), Shifts, Classes, Sections, Groups, Subjects (theory, practical, optional flags), and ClassSubjects mapping.

## Context

- .gsd/SPEC.md — Module 3: Core Academic Management
- backend/prisma/schema.prisma — Existing 15 foundation tables
- backend/src/common/guards/ — RbacGuard, SubscriptionFeatureGuard

## Tasks

<task type="auto">
  <name>Extend Prisma Schema with Academic Models</name>
  <files>
    backend/prisma/schema.prisma
  </files>
  <action>
    Add the 11 academic models:
    - AcademicSession
    - Shift
    - Class
    - Section
    - Group
    - Subject
    - ClassSubject
    - StudentOptionalSubject
    - ClassRoutine
    - SyllabusChapter
    - LessonPlan
    All models must have `schoolId` with `@@index([schoolId])`.
    Format and validate schema, then run `npx prisma generate`.
  </action>
  <verify>
    cd backend && npx prisma validate && npx prisma format && npx prisma generate
  </verify>
  <done>
    - All 11 models added to schema.prisma
    - Prisma Client generated with new types
  </done>
</task>

<task type="auto">
  <name>Implement Academic Structure Schemas, Service & Controller</name>
  <files>
    backend/src/academic/schemas/session.schema.ts
    backend/src/academic/schemas/structure.schema.ts
    backend/src/academic/schemas/subject.schema.ts
    backend/src/academic/academic.service.ts
    backend/src/academic/academic.controller.ts
    backend/src/academic/academic.module.ts
  </files>
  <action>
    Implement CRUD and business logic:
    1. Academic Sessions: create, list, set current session (unsets previous current), archive session.
    2. Shifts: Morning, Day shifts CRUD.
    3. Classes & Sections: Class hierarchy with sections, class teachers, room numbers, student capacity.
    4. Groups: Science, Arts, Commerce, General.
    5. Subjects: Name, code, theory/practical flags, total marks, pass marks.
    6. ClassSubjects: Map subjects to class and optional group, mark compulsory vs 4th subject candidate.
  </action>
  <verify>
    cd backend && npx tsc --noEmit
  </verify>
  <done>
    - Full academic hierarchy configurable via REST APIs
    - TypeScript compiles cleanly
  </done>
</task>

## Success Criteria

- [ ] Academic sessions can be created, switched as current, and archived
- [ ] Classes, sections, shifts, and groups configurable per school
- [ ] Subjects configurable with practical and 4th-subject flags
- [ ] Prisma types reflect all new academic models
