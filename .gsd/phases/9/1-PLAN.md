# Phase 9.1 Plan: HR, Staff Profiles & Leave Approval Engine

## Goal

Implement staff profiles, designations, department categorization, and leave application/approval workflows.

## Tasks

1. Add Prisma Models:
   - `StaffProfile`: Designation, department, joining date, basic salary, bank account details.
   - `LeaveApplication`: Leave types (`CASUAL`, `SICK`, `MATERNITY`, `EARNED`), date range, reason, status (`PENDING`, `APPROVED`, `REJECTED`), approvedById.
2. HR & Staff Service:
   - Staff directory and profile creation.
   - Leave submission and review/approval workflow.
