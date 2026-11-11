# GSD State

## Current Position
- **Phase**: 9 — HR, Payroll & Operations (Module 9)
- **Status**: Completed ✓
- **Next Phase**: 10 — AI Power-Ups (Module 10)

## Completed in Phase 9
- **9.1 Database Schema & Data Models**:
  - `StaffProfile`: Designation, department, joining date, and bank disbursement info.
  - `LeaveApplication`: Leave categories (`CASUAL`, `SICK`, `MATERNITY`, `EARNED`), day calculation, status (`PENDING` / `APPROVED` / `REJECTED`), and reviewer linkage.
  - `SalaryStructure`: Grade-based components (Basic salary, House Rent, Medical, Conveyance, PF deductions, Tax).
  - `Payslip`: Monthly payslips (`grossSalary`, `totalAllowances`, `totalDeductions`, `netSalary`, `UNPAID` / `PAID` status).
  - `TransportVehicle`: Fleet details, driver information, seat capacity, and live GPS coordinates (`currentLat`, `currentLng`, `lastGpsUpdate`).
  - `TransportRoute`: Routes, stops JSON, and monthly fees.
  - `StudentTransport`: Student bus route allocations.
  - `LibraryBook`: Book catalog, ISBN, category, total copies, available copies, shelf location.
  - `BookIssue`: Circulation tracking, issue dates, due dates, return dates, and late fee tracking.
  - `HostelRoom`: Hostel buildings, room numbers, bed capacity, occupied counters, and room fees.
  - `CanteenWallet`: Student RFID wallet, balance, and daily spending limit.
  - `CanteenMenuItem`: Menu catalog, pricing, availability.
  - `CanteenOrder`: Orders, total amounts, line items JSON, status.
- **9.2 HR & Leave Workflow Engine**:
  - `POST /api/v1/operations/staff/profiles`: Staff directory registration.
  - `POST /api/v1/operations/leaves/apply`: Staff leave application with calendar day interval counting.
  - `PATCH /api/v1/operations/leaves/:id/review`: Principal/Admin approval workflow with review comments.
- **9.3 Grade-Based Payroll & Monthly Payslip Engine**:
  - `POST /api/v1/operations/payroll/salary-structures`: Staff salary package configuration.
  - `POST /api/v1/operations/payroll/payslips/generate`: Automated monthly batch payslip generation computing basic + allowances - deductions = net salary.
  - `PATCH /api/v1/operations/payroll/payslips/:id/disburse`: Mark payslip disbursed via bank advice.
- **9.4 Fleet Transport & Live GPS Tracking**:
  - `POST /api/v1/operations/transport/vehicles`: Vehicle registry.
  - `PATCH /api/v1/operations/transport/vehicles/gps`: Real-time GPS coordinate telemetry ingestion.
  - `POST /api/v1/operations/transport/routes` & `POST /api/v1/operations/transport/allocations`: Bus route definition and student seat allocation.
- **9.5 Library Circulation & Overdue Fines**:
  - `POST /api/v1/operations/library/books`: Book cataloging.
  - `POST /api/v1/operations/library/issues`: Book issuance checking available copies and decrementing inventory.
  - `PATCH /api/v1/operations/library/issues/:id/return`: Book return with automated 5 BDT per overdue day penalty calculation and inventory replenishment.
- **9.6 Cashless RFID Canteen POS**:
  - `POST /api/v1/operations/canteen/wallets/recharge`: Wallet top-up and daily spending limit control.
  - `POST /api/v1/operations/canteen/orders`: Fast POS counter orders validating sufficient wallet balance and deducting credits in an atomic transaction.
- **Verification & Test Coverage**:
  - 84 unit tests passing across all 11 test suites.
  - 0 linter warnings or errors (`oxlint`).
  - Production build clean (`nest build`).

## Next Steps
1. Execute Phase 10: AI Power-Ups (Module 10).
   - AI Question Paper & Lesson Plan Generator (Gemini API).
   - AI At-Risk Student Predictor (Cron job scanning attendance < 70% and marks drop).
   - AI Automated Student Report Card Remarks Generator.
