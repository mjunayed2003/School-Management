# Phase 8.1 Plan: Digital Diary, Homework & Submission Engine

## Goal

Implement data models for digital diary & homework assignments, student submission tracking, and teacher evaluations.

## Tasks

1. Add Prisma Models:
   - `Homework`: Title, description, class, section, subject, teacher, dueDate, maxMarks, attachments.
   - `HomeworkSubmission`: Student submission (content, files, submittedAt, status: `SUBMITTED | GRADED | LATE`), marksObtained, feedback, evaluatedById.
2. Digital Diary & Homework Service:
   - Teacher creates homework entry.
   - Student submits assignment.
   - Teacher grades submission and gives feedback.
