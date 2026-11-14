# Phase 7.2 Plan: Counter POS Collection & Online Payment Webhooks

## Goal

Implement counter POS cash fee collection with receipt printing, and online payment gateway webhooks (bKash / Nagad / SSLCommerz) with idempotency.

## Tasks

1. Add Prisma Models:
   - `FeePayment`: Payment transactions (`receiptNo`, `invoiceId`, `amount`, `paymentMethod: CASH | BKASH | NAGAD | BANK_TRANSFER`, `transactionId`, `collectedById`, `paidAt`).
2. Counter POS Collection Service:
   - Partial or full payment against student invoice.
   - Updates `paidAmount`, `dueAmount`, and `status`.
   - Generates unique printable money receipt (`RCP-YYYY-XXXXX`).
3. Online Payment Gateway Webhook:
   - Webhook endpoint for bKash / SSLCommerz.
   - Verifies transaction idempotency.
   - Auto-marks invoice paid, issues payment receipt.
