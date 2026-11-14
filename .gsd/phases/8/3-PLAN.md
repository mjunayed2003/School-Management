# Phase 8.3 Plan: E-Resource Library & Verification

## Goal

Implement e-resource library for lecture notes, slides, video lectures, and syllabus PDFs, followed by comprehensive unit tests.

## Tasks

1. Add Prisma Models:
   - `EResource`: Title, classId, subjectId, type (`PDF`, `SLIDES`, `VIDEO_LINK`, `DOCUMENT`), fileUrl, videoEmbedUrl, description.
2. E-Resource Library Service:
   - Upload & classify resources by class and subject.
   - Student access and download listing.
3. Unit Tests & Verification:
   - Test homework lifecycle (create, submit, grade).
   - Test CBT exam question shuffling, timer expiration, auto-grading, and negative marking calculation.
   - Run `pnpm test`, `oxlint`, `pnpm build`.
