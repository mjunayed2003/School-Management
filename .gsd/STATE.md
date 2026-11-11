# GSD State

## Current Position
- **Phase**: 7 — Finance, Fee Collection & Accounting (Module 7)
- **Status**: Completed ✓
- **Next Phase**: 8 — LMS, Digital Diary, Homework & CBT Online Exam (Module 8)

## Completed in Phase 7
- **7.1 Database Schema & Data Models**:
  - `FeeHead`: Categories (Tuition, Admission, Exam Fee, Transport, Late Fine, etc.).
  - `FeeStructure`: Class-wise amount and billing frequency (`MONTHLY`, `ONE_TIME`, `PER_TERM`, `ANNUAL`).
  - `FeeWaiver`: Student-specific waivers (`PERCENTAGE` or `FLAT_AMOUNT`).
  - `FeeInvoice`: Detailed student monthly bills (`subtotal`, `waiverTotal`, `fineAmount`, `totalAmount`, `paidAmount`, `dueAmount`, `status`, `dueDate`).
  - `FeeInvoiceItem`: Line items linking to respective fee heads.
  - `FeePayment`: Transaction receipts (`receiptNo`, `amount`, `paymentMethod`, `transactionId`, `collectedById`).
  - `AccountHead`: Double-entry Chart of Accounts (`ASSET`, `LIABILITY`, `EQUITY`, `INCOME`, `EXPENSE`).
  - `AccountingVoucher`: Double-entry financial vouchers (`CREDIT`, `DEBIT`, `JOURNAL`) with balanced debit/credit line entries.
- **7.2 Automated Monthly Invoice Generation & Late Fine Engine**:
  - `POST /api/v1/finance/invoices/generate`: Generates invoices for all enrolled students in a class.
  - Automatically calculates and deducts approved percentage or flat student fee waivers.
  - Skips redundant generation if an invoice already exists for the month/year.
  - `POST /api/v1/finance/invoices/late-fine`: Automated overdue fee fine adder applying fixed fines (e.g. 50 BDT) after the 10th of the month.
- **7.3 Counter POS Cash Collection & Automatic Double-Entry Ledger Posting**:
  - `POST /api/v1/finance/payments/collect`: Allows full or partial fee collection.
  - Generates unique printable money receipt (`RCP-YYYY-XXXXX`).
  - Automatically updates invoice `paidAmount`, `dueAmount`, and status (`PARTIALLY_PAID` / `PAID`).
  - **Auto Double-Entry Posting**: In the same atomic transaction, automatically drafts a `CREDIT` voucher debiting Cash/Bank (Asset) and crediting Tuition Fee Income (Income), adjusting account balances immediately.
- **7.4 Online Payment Gateway Webhooks & Idempotency**:
  - `POST /api/v1/webhooks/payment/gateway`: Webhook endpoint for bKash, Nagad, SSLCommerz online payments with transaction ID deduplication.
- **7.5 Double-Entry Accounting Engine & Financial Statements**:
  - Balanced voucher verification: mathematically validates `Debit === Credit` before committing any transaction.
  - `GET /api/v1/finance/reports/income-statement`: Date-ranged P&L statement reporting total income, total expense, and net profit.
  - `GET /api/v1/finance/reports/balance-sheet`: Balance sheet reporting Assets, Liabilities, Equity, and verifying the fundamental equation: $\text{Assets} = \text{Liabilities} + \text{Equity}$.
- **Verification & Test Coverage**:
  - 66 unit tests passing across all 9 test suites.
  - 0 linter warnings or errors (`oxlint`).
  - Production build clean (`nest build`).

## Next Steps
1. Execute Phase 8: LMS, Digital Diary, Homework & CBT Online Exam (Module 8).
   - Digital diary & homework assignments (subject-wise, submission tracking, attachments).
   - Online CBT exams (MCQ & written, question bank, timer countdown, auto-grading, shuffled question sets).
   - E-resource library (PDF, slides, video lectures organized by class & subject).
