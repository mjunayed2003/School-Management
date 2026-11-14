# Phase 7.3 Plan: Double-Entry Ledger, Vouchers, Auto-Posting & Financial Reports

## Goal

Implement double-entry accounting engine with Chart of Accounts, Vouchers (Credit/Debit/Journal), automatic fee collection ledger posting, and financial reports.

## Tasks

1. Add Prisma Models:
   - `AccountHead`: Chart of accounts (`code`, `name`, `type: ASSET | LIABILITY | EQUITY | INCOME | EXPENSE`, `balance`).
   - `AccountingVoucher`: Voucher header (`voucherNo`, `type: CREDIT | DEBIT | JOURNAL`, `date`, `totalAmount`, `narration`, `status: POSTED`).
   - `VoucherEntry`: Line entries (`accountId`, `debitAmount`, `creditAmount`, `description`).
2. Automatic Double-Entry Posting:
   - When fee payment is collected:
     - Debit: Cash / Bank Account (`ASSET`).
     - Credit: Fee Income Account (`INCOME`).
   - Manual voucher entry for operational expenses (salary, utility bills, maintenance).
3. Financial Reports:
   - Cashbook / Daybook ledger.
   - Income & Expense Statement (P&L).
   - Balance Sheet.
4. Comprehensive unit tests, validation, and production build.
