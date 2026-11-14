---
phase: 4
plan: 1
wave: 1
---

# Plan 4.1: SIS & Admission Database Models & Prisma Setup

## Objective

Define the 9 database models for Module 4 (SIS & Admission) in `schema.prisma`, format, validate, and generate the updated Prisma client.

## Context

- .gsd/SPEC.md — Module 4: Student Information System & Admission
- backend/prisma/schema.prisma — Core and Academic models

## Tasks

<task type="auto">
  <name>Add SIS and Admission Models to Prisma Schema</name>
  <files>
    backend/prisma/schema.prisma
  </files>
  <action>
    Add the 9 models:
    - AdmissionCircular
    - AdmissionApplication
    - Student
    - Guardian
    - StudentGuardian
    - StudentEnrollment
    - StudentDocument
    - StudentDisciplinaryRecord
    - CertificateTemplate
    Link relations to School, AcademicSession, Class, Section, User.
    Format and validate schema, then generate Prisma Client.
  </action>
  <verify>
    cd backend && npx prisma validate && npx prisma format && npx prisma generate
  </verify>
  <done>
    - 9 SIS & Admission models defined
    - Prisma client generated with new types
  </done>
</task>

## Success Criteria

- [ ] All 9 models pass Prisma validation
- [ ] Prisma client types generated
