# Phase 7.1 Plan: Fee Heads, Class Fee Structure, Waivers & Invoicing

## Goal

Implement data models for fee heads, class-wise fee schedules, student waivers, student fee invoices with line items, and invoice generation engines with automated discount application.

## Tasks

1. Add Prisma Models:
   - `FeeHead`: Categories (Tuition, Admission, Exam Fee, Transport, Lab, Fine, etc.).
   - `FeeStructure`: Class-wise amount and billing frequency (`MONTHLY`, `ONE_TIME`, `PER_TERM`, `ANNUAL`).
   - `FeeWaiver`: Student-level waivers (`PERCENTAGE` or `FLAT_AMOUNT`) per fee head.
   - `FeeInvoice`: Invoice header (`invoiceNo`, `studentId`, `sessionId`, `month`, `year`, `subtotal`, `waiverTotal`, `fineAmount`, `totalAmount`, `paidAmount`, `dueAmount`, `status: UNPAID | PARTIALLY_PAID | PAID`, `dueDate`).
   - `FeeInvoiceItem`: Line item breakdown per invoice (`feeHeadId`, `amount`, `waiverAmount`, `netAmount`).
2. Monthly invoice generation service:
   - Generates invoices for all enrolled students in a class.
   - Automatically computes applicable waivers.
   - 10th-of-the-month late fine adder.
