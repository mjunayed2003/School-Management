# Phase 5.3 Plan: Absent SMS Dispatcher, Attendance Register Matrix, Dashboard Stats & Verification

## Goal

Implement automated absent SMS dispatcher linking to SmsWallet, monthly attendance register matrix generation, dashboard KPI stats, and comprehensive unit tests.

## Tasks

1. Automated Absent SMS Dispatcher:
   - Query students with status `ABSENT` on specified date.
   - Retrieve primary guardian's phone number.
   - Check `SmsWallet` credit balance for the school.
   - Deduct SMS credits, create `SmsTransaction`, and mark attendance records `isSmsSent: true`.
2. Attendance Register Matrix:
   - Generate monthly grid (days 1 to 31) for class & section.
   - Calculate summary KPIs: Total School Days, Present Count, Absent Count, Late Count, Attendance %.
3. Daily Attendance Dashboard Overview:
   - Total enrolled students, overall present count, absent count, late count, staff present percentage.
4. Comprehensive unit tests in `attendance.spec.ts`:
   - Fast teacher UI default present & bulk submit.
   - Biometric webhook processing & shift late calculation.
   - Absent SMS dispatcher with wallet balance verification.
   - Monthly register generation.
5. Verification & compilation (`pnpm test`, `oxlint`, `pnpm build`).
