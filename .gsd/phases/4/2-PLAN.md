---
phase: 4
plan: 2
wave: 2
depends_on: [1]
---

# Plan 4.2: Online Admission Engine (Circular, Application, Merit & Quota Processing, Student Conversion)

## Objective

Implement the complete Online Admission lifecycle: Admission Circular publishing, public online application submission, application fee payment simulation (admit card unlock), marks entry, automated merit & waiting list generation with quota prioritization, and one-click convert to student.

## Context

- .gsd/SPEC.md — Module 4: Online Admission Engine
- backend/src/academic/ — Session and class structures

## Tasks

<task type="auto">
  <name>Implement Admission Service, Controller & Schemas</name>
  <files>
    backend/src/admission/schemas/admission.schema.ts
    backend/src/admission/admission.service.ts
    backend/src/admission/admission.controller.ts
    backend/src/admission/admission.module.ts
  </files>
  <action>
    1. Schemas:
       - createCircularSchema, submitApplicationSchema, marksEntrySchema, processMeritListSchema, convertApplicationSchema
    2. Logic:
       - Circular CRUD & public active circulars
       - Submit application (public endpoint generates applicationNo e.g. "ADM-YYYY-XXXX")
       - Fee payment: marks application PAID, generates Admit Card download payload
       - Marks entry: bulk input of admission exam scores
       - Merit & Waiting list processor:
         - Sorts by examMarks desc
         - Applies quota reserved seats (Freedom Fighter, Catchment, Staff, General)
         - Flags top N as APPROVED, rest up to M as WAITING
       - Convert to Student:
         - Creates Student record with unique studentId
         - Creates Guardian & StudentGuardian link
         - Creates StudentEnrollment with assigned rollNumber in target class & section
         - Marks application status CONVERTED
  </action>
  <verify>
    cd backend && npx tsc --noEmit
  </verify>
  <done>
    - Full online admission workflow operational
    - Merit list with quota handling functioning
    - Automatic conversion from applicant to enrolled student
  </done>
</task>

## Success Criteria

- [ ] Public can view circulars and submit applications
- [ ] Application fee payment unlocks admit card
- [ ] Automated merit & waiting list calculation with quota logic
- [ ] Converting applicant generates Student, Guardian, and Enrollment records
