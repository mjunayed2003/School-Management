# Phase 5.1 Plan: Attendance Schema & Fast Teacher UI Attendance

## Goal

Implement data models for student, subject, and staff attendance, biometric devices, punch logs, and holidays. Build fast bulk attendance submission for class teachers with default-present mode.

## Tasks

1. Add Prisma Models:
   - `StudentAttendance`
   - `SubjectAttendance`
   - `StaffAttendance`
   - `BiometricDevice`
   - `AttendanceRawLog`
   - `Holiday`
2. Update `School`, `Student`, `User`, `AcademicSession`, `Class`, `Section`, and `Subject` relations.
3. Validate and generate Prisma client.
4. Implement Zod validation schemas for teacher attendance submission:
   - `RecordStudentAttendanceDto`, `BulkStudentAttendanceDto`, `RecordStaffAttendanceDto`, `CreateHolidayDto`.
5. Implement `AttendanceService`:
   - `recordStudentAttendanceBulk(schoolId, teacherId, dto)`
   - `getSectionAttendanceSheet(schoolId, sessionId, classId, sectionId, date)`
