---
phase: 4
plan: 3
wave: 2
depends_on: [1]
---

# Plan 4.3: 360° Student Profile, Promotion Wizard & Certificate Studio

## Objective

Implement 360° Student Profile (40+ fields, guardians, sibling detection, document vault, disciplinary logs), Student Promotion Wizard (bulk promote with auto roll assignment and failure retention), and Certificate & Card Studio (Student ID Cards with QR, Testimonials, TC).

## Context

- .gsd/SPEC.md — Module 4: 360° Profile, Promotion Wizard, Certificate & Card Studio
- backend/prisma/schema.prisma — Student, StudentEnrollment, CertificateTemplate

## Tasks

<task type="auto">
  <name>Implement Student Management, Promotion Wizard & Certificate Studio</name>
  <files>
    backend/src/student/schemas/student.schema.ts
    backend/src/student/schemas/promotion.schema.ts
    backend/src/student/schemas/certificate.schema.ts
    backend/src/student/student.service.ts
    backend/src/student/student.controller.ts
    backend/src/student/student.module.ts
    backend/src/student/student.spec.ts
  </files>
  <action>
    1. 360° Profile:
       - Paginated list with class/section/status filters and search
       - Detailed profile with active enrollment, guardians, documents, disciplinary records, and sibling detection (matching guardian phone/NID)
       - Manual student creation & profile updates
       - Document upload & deletion
       - Bulk Import API: JSON array of students with auto-enrollment
    2. Promotion Wizard:
       - `POST /api/v1/students/promote`
       - Takes fromSessionId, toSessionId, targetClassId, targetSectionId, studentPromotions: `[{ studentId, isPassed, rollNumber }]`
       - Updates old enrollment status to PROMOTED or RETAINED
       - Creates new enrollment in target session with assigned roll
    3. Certificate & Card Studio:
       - Certificate templates CRUD (ID Card, TC, Testimonial)
       - Batch generation endpoint: `GET /api/v1/certificates/generate-batch?type=ID_CARD&classId=...&sectionId=...`
       - Generates structured template data with QR code payload (`std:{studentId}:sch:{schoolId}`) for digital verification
    4. Unit Tests:
       - Test student creation and 360 profile
       - Test sibling detection logic
       - Test promotion wizard
       - Test merit list quota calculations
  </action>
  <verify>
    cd backend && pnpm test && pnpm lint && pnpm build
  </verify>
  <done>
    - 360° student profile with sibling detection
    - Promotion wizard handles bulk session transition
    - ID Card and TC generation with QR verification payload
    - All tests pass, build succeeds
  </done>
</task>

## Success Criteria

- [ ] 360° profile returns all student details, guardians, and detected siblings
- [ ] Bulk promotion wizard accurately advances students to new session
- [ ] Certificate generation produces ID card data with QR payload
- [ ] Complete unit test suite passes with 0 warnings
