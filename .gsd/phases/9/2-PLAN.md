# Phase 9.2 Plan: Grade-Based Payroll, Deductions & Payslips

## Goal

Implement salary component configuration (Basic, HRA, Medical, PF, Tax) and automated monthly payslip generation.

## Tasks

1. Add Prisma Models:
   - `SalaryStructure`: Components (Basic, House Rent, Medical, Conveyance, PF Deduction, Tax).
   - `Payslip`: Monthly payslip records (`grossSalary`, `totalDeductions`, `netSalary`, `paymentStatus`, `disbursedAt`).
2. Payroll Service:
   - Configure staff salary structures.
   - Monthly payslip batch generation.
   - Disburse salaries and record payment status.
