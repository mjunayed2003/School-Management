# GSD State

## Current Position
- **Phase**: 5 — Smart Attendance & Biometric System (Module 5)
- **Status**: Completed ✓
- **Next Phase**: 6 — Examination, Grading & Result Processing Engine (Module 6)

## Completed in Phase 5
- **5.1 Database Schema & Data Models**:
  - `StudentAttendance`: Date-wise records (`PRESENT`, `ABSENT`, `LATE`, `HALF_DAY`, `LEAVE`), In/Out times, late minutes, source tracking (`MANUAL`, `QR_CODE`, `BIOMETRIC_DEVICE`, `FACE_RECOGNITION`), `isSmsSent` flag.
  - `SubjectAttendance`: Period and subject-specific attendance tracking for college and higher-secondary classes.
  - `StaffAttendance`: Daily punch logging for teachers and administrative staff with early leave calculation.
  - `BiometricDevice`: Physical terminal registry (ZKTeco, RFID scanners, Face recognition terminals) with API key authentication and heartbeat monitoring.
  - `AttendanceRawLog`: High-throughput unparsed punch logs with status tracking (`PENDING`, `PROCESSED`, `FAILED`).
  - `Holiday`: Academic calendar holidays (`GOVERNMENT`, `RELIGIOUS`, `INSTITUTIONAL`, `WEEKEND`).
- **5.2 Fast Teacher UI & Bulk One-Click Engine**:
  - `POST /api/v1/attendance/students/bulk`: One-click attendance entry defaulting enrolled students to `PRESENT` while recording specified `ABSENT`, `LATE`, and `LEAVE` overrides.
  - `GET /api/v1/attendance/students/sheet`: Date-wise student roster with real-time punch status.
- **5.3 Biometric Webhook & Shift Processing**:
  - Public hardware webhook `POST /api/v1/attendance/biometric/push` authenticated via device `apiKey`.
  - Auto-resolves punched card/ID to active student or staff member.
  - Shift-aware grace period engine (15-min threshold): First daily punch past shift start time automatically records `LATE` and calculates exact `lateMinutes`. Subsequent punches record `outTime`.
- **5.4 Automated Absent SMS Alert Dispatcher**:
  - `POST /api/v1/attendance/absent-sms`: Identifies all unsent absent records, resolves primary guardian phone numbers, checks school `SmsWallet` balance, deducts credits, writes `SmsTransaction`, and marks attendance records `isSmsSent: true`.
- **5.5 Monthly Attendance Register & Daily Dashboard Stats**:
  - `GET /api/v1/attendance/students/matrix`: 2D monthly matrix (Days 1–31) with P/A/L/H codes, total working days, and attendance percentage.
  - `GET /api/v1/attendance/dashboard/stats`: Real-time student & staff attendance percentages.
- **Verification & Test Coverage**:
  - 50 unit tests passing across all 7 test suites.
  - 0 linter warnings or errors (`oxlint`).
  - Production build clean (`nest build`).

## Next Steps
1. Execute Phase 6: Examination, Grading & Result Processing Engine (Module 6).
   - Exam terms (CT, Mid-Term, Final) with weighted aggregation.
   - Mark distribution (CQ / MCQ / Practical) with independent pass marks (`isPassSeparate`).
   - Bangladesh 4th Subject GPA calculation logic.
   - Result processing background queue/engine, tabulation sheet, marks lock, and fee-due result block.
