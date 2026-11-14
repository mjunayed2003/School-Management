# Phase 5.2 Plan: Biometric / RFID Hardware Webhook, Shift In/Out & Late Engine

## Goal

Implement biometric device management, hardware punch ingestion webhooks (ZKTeco / RFID card), shift grace period calculation, late minutes and early leave detection.

## Tasks

1. Biometric device management:
   - Register and configure device (`name`, `deviceType`, `deviceIdentifier`, `apiKey`, `location`).
   - Device heartbeat endpoint.
2. Webhook ingestion:
   - `POST /api/v1/attendance/biometric/push` (or webhook):
   - Authenticate device via `x-device-key` or `apiKey`.
   - Store raw punch in `AttendanceRawLog`.
   - Resolve `cardOrUserId` against `Student.studentId` or `User.id` / staff card.
   - Determine morning / day shift start and end times.
   - If first punch of the day:
     - Mark `inTime`.
     - If `punchTime > shift.startTime + shift.gracePeriodMinutes`, mark status `LATE` and calculate `lateMinutes`.
     - Else mark status `PRESENT`.
   - If subsequent punch:
     - Update `outTime`.
     - If `punchTime < shift.endTime - earlyLeaveThreshold`, mark `earlyLeaveMinutes`.
3. Subject-wise attendance:
   - Record period/subject attendance for colleges or higher secondary classes.
