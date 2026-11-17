# Finance Module (Invoices, Collection, Immutable Ledger)

## 1. Overview & Architecture

The **Finance Module** (`backend/src/modules/finance`) provides enterprise-grade billing, manual fee collection, immutable double-entry ledger tracking, maker-checker adjustment approvals, daily cash-book closings, automated late fine evaluation, and official PDF receipt generation for Bangladeshi educational institutions (KG, school, madrasa, college, polytechnic).

Because the platform manages institutional funds and sensitive student billing data, the module is engineered around strict zero-trust security and financial integrity guarantees:

1. **Zero Floating Point Arithmetic**: Every monetary value (gross, discount, fine, net, paid, balance, allocation, wallet, closing) is strictly represented and calculated in integer minor units (**Poisha**: 1 BDT = 100 poisha) using JavaScript `BigInt`. No `float`, `double`, or floating-point division is allowed anywhere in financial operations.
2. **Immutable Financial Ledger**: The `student_ledger_entries` table is append-only. No `UPDATE` or `DELETE` grants are awarded to `app_runtime`, and an explicit PostgreSQL database trigger (`prevent_ledger_modification`) aborts any update/delete statement. Financial corrections (e.g. cheque bounce, overbilling) can only be executed via compensating reversing entries.
3. **Gap-Free Sequential Receipt Numbers**: Every tenant receives strictly sequential, gap-free receipt numbers (e.g. `REC-2026-000001`, `REC-2026-000002`) generated via atomic row-level locks on `receipt_counters` (`SELECT FOR UPDATE`). Monotonicity is verified under high concurrency (tested with 50 concurrent transactions).
4. **Historical Fee Plan Freezing**: Invoices freeze the version of the `FeePlan` computed via `FeeStructurePublicApi.calculateStudentFees`. Subsequent fee structure edits do not retroactively alter issued invoices.
5. **Maker-Checker Segregation of Duties**: Post-invoice adjustments (discount/waiver, refund) require a two-person maker-checker workflow: the user requesting the adjustment (`requestedById`) cannot approve or reject their own request (`reviewedById !== requestedById`).
6. **Cash Book Closing & Lockout**: Accountants close their cash books daily. Once a cash book is marked `isClosed: true`, any attempt to post new collections or alter transactions for that date is rejected with `409 Conflict`.
7. **Anti-IDOR Guardian Scoping**: Invoices and dues are strictly scoped. When accessed by a guardian (`GUARDIAN` role), the system verifies that the student belongs to the guardian's linked family wards. Unauthorized access returns `404 Not Found` (never 403) to prevent IDOR existence disclosure.
8. **Bangla PDF Receipts with Verification QR**: PDF receipts are generated with embedded Noto Sans Bengali font, itemized fee heads, BDT currency amounts in Bangla numerals, and an HMAC-verifiable QR code linking to online verification.

---

## 2. Database Models & Schema

The module introduces eight tenant-owned tables in `backend/prisma/schema.prisma` and hand-reviewed migration `20261116040000_finance`:

```prisma
model ReceiptCounter {
  id         String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId   String   @map("tenant_id") @db.Uuid
  year       Int
  prefix     String   @default("REC") @db.VarChar(10)
  lastNumber BigInt   @default(0) @map("last_number")
  updatedAt  DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)

  tenant     Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, id])
  @@unique([tenantId, year, prefix])
  @@map("receipt_counters")
}

model Invoice {
  id                  String        @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String        @map("tenant_id") @db.Uuid
  invoiceNumber       String        @map("invoice_number") @db.VarChar(50)
  studentId           String        @map("student_id") @db.Uuid
  academicYearId      String        @map("academic_year_id") @db.Uuid
  feePlanId           String        @map("fee_plan_id") @db.Uuid
  feePlanVersion      Int           @map("fee_plan_version")
  period              String        @db.VarChar(50)
  title               String        @db.VarChar(150)
  issueDate           DateTime      @map("issue_date") @db.Date
  dueDate             DateTime      @map("due_date") @db.Date
  currency            String        @default("BDT") @db.VarChar(3)
  totalGrossAmount    BigInt        @default(0) @map("total_gross_amount")
  totalDiscountAmount BigInt        @default(0) @map("total_discount_amount")
  totalFineAmount     BigInt        @default(0) @map("total_fine_amount")
  totalNetAmount      BigInt        @default(0) @map("total_net_amount")
  paidAmount          BigInt        @default(0) @map("paid_amount")
  status              InvoiceStatus @default(ISSUED)
  metadata            Json?         @default("{}")
  createdAt           DateTime      @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt           DateTime      @updatedAt @map("updated_at") @db.Timestamptz(6)

  lines               InvoiceLine[]
  payments            Payment[]
  allocations         PaymentAllocation[]
  ledgerEntries       StudentLedgerEntry[]
  adjustments         AdjustmentRequest[]

  @@unique([tenantId, id])
  @@unique([tenantId, invoiceNumber])
  @@unique([tenantId, studentId, feePlanId, period])
  @@map("invoices")
}

model Payment {
  id              String              @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String              @map("tenant_id") @db.Uuid
  receiptNumber   String              @map("receipt_number") @db.VarChar(50)
  studentId       String              @map("student_id") @db.Uuid
  amount          BigInt
  paymentMethod   PaymentMethod       @map("payment_method")
  referenceNumber String?             @map("reference_number") @db.VarChar(100)
  paidAt          DateTime            @map("paid_at") @db.Timestamptz(6)
  receivedById    String              @map("received_by_id") @db.Uuid
  idempotencyKey  String              @map("idempotency_key") @db.VarChar(128)
  status          PaymentStatus       @default(COMPLETED)
  notes           String?             @db.VarChar(255)
  ...
}

model StudentLedgerEntry {
  id             String          @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId       String          @map("tenant_id") @db.Uuid
  studentId      String          @map("student_id") @db.Uuid
  invoiceId      String?         @map("invoice_id") @db.Uuid
  paymentId      String?         @map("payment_id") @db.Uuid
  entryType      LedgerEntryType @map("entry_type")
  direction      LedgerDirection // DEBIT, CREDIT
  amount         BigInt
  balanceAfter   BigInt          @map("balance_after")
  idempotencyKey String?         @map("idempotency_key") @db.VarChar(128)
  notes          String          @db.VarChar(255)
  ...
}
```

---

## 3. Database RLS Policies & Grants

All eight finance tables enforce PostgreSQL Row-Level Security:

```sql
ALTER TABLE "receipt_counters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "receipt_counters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "receipt_counters_tenant_isolation" ON "receipt_counters"
  AS RESTRICTIVE USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
```

### Immutable Ledger Triggers & Privileges

```sql
-- Trigger to raise exception on any UPDATE or DELETE on student_ledger_entries
CREATE OR REPLACE FUNCTION prevent_ledger_modification()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Ledger entries are strictly immutable. UPDATE and DELETE operations are forbidden.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_student_ledger_immutable"
BEFORE UPDATE OR DELETE ON "student_ledger_entries"
FOR EACH ROW EXECUTE FUNCTION prevent_ledger_modification();

-- Grant strictly SELECT and INSERT to app_runtime (no UPDATE or DELETE granted)
GRANT SELECT, INSERT ON "student_ledger_entries" TO app_runtime;
```

---

## 4. REST API Reference

All routes are mounted at `/api/v1/finance` and guarded by `TenantAuthGuard`, `JwtAuthGuard`, and `FinancePermissionGuard`.

| Endpoint                    | Method | Permission         | Description                                                        |
| --------------------------- | ------ | ------------------ | ------------------------------------------------------------------ |
| `/invoices/generate`        | `POST` | `invoice.generate` | Bulk invoice generation with optional `previewOnly: true`          |
| `/invoices/:id`             | `GET`  | `invoice.read`     | Retrieves invoice with itemized fee heads and live balance         |
| `/payments/collect`         | `POST` | `payment.collect`  | Collects payment, verifies due, updates ledger, and issues receipt |
| `/payments/:id`             | `GET`  | `payment.collect`  | Retrieves payment details and invoice allocations                  |
| `/payments/:id/receipt-pdf` | `GET`  | `payment.collect`  | Downloads official PDF money receipt in Bangla with QR code        |
| `/adjustments`              | `POST` | `payment.refund`   | Submits maker-checker discount/waiver or refund request            |
| `/adjustments`              | `GET`  | `payment.approve`  | Lists pending adjustment requests                                  |
| `/adjustments/:id/review`   | `POST` | `payment.approve`  | Approves or rejects request (maker-checker enforced)               |
| `/cash-book/close`          | `POST` | `payment.collect`  | Closes and locks accountant's daily cash book                      |
| `/cash-book/summary`        | `GET`  | `report.finance`   | Retrieves daily collection summary and closed status               |
| `/reports/due-list`         | `GET`  | `report.finance`   | Paginated unpaid/due invoices (guardian-scoped)                    |
| `/reports/defaulters`       | `GET`  | `report.finance`   | Defaulter report of overdue invoices                               |
| `/reports/daily-collection` | `GET`  | `report.finance`   | Breakdown of daily collections by method and accountant            |
| `/jobs/late-fines`          | `POST` | `invoice.generate` | Idempotent background job to apply overdue late fines              |

---

## 5. Security & Integrity Verification

The module includes an adversarial security test suite in [backend/src/modules/finance/tests/finance-security.spec.ts](file:///d:/Node%20Project/School_Management_System/backend/src/modules/finance/tests/finance-security.spec.ts):

1. **Receipt numbers gap-free and monotonic under 50 concurrent collections**: Passed. Verified strictly monotonic sequence (`REC-2026-000001` through `REC-2026-000050`) with zero sequence gaps.
2. **Overpayment rejected**: Passed. Payments exceeding invoice remaining due are rejected with `400 Bad Request`.
3. **Ledger UPDATE/DELETE fails**: Passed. Database trigger and service methods prevent mutation of ledger records.
4. **Reversal restores balance**: Passed. Compensating reversing entries restore ledger balance accurately without data deletion.
5. **Maker-Checker Segregation of Duties**: Passed. Self-approval attempts throw `403 Forbidden`, while approval by a distinct accountant succeeds.
6. **Payment Idempotency Under Replays**: Passed. Double submission with identical `idempotencyKey` creates only one record and returns identical response.
7. **Closed Day Immutability**: Passed. Any payment or edit on a closed cash-book date is rejected with `409 Conflict`.
8. **Guardian IDOR Boundary**: Passed. Querying unlinked student invoices returns `404 Not Found` (never 403) to prevent student ID enumeration.
9. **Cross-Tenant Isolation**: Passed. Tenant counters and billing records are completely partitioned by tenant ID.
10. **Zero Floating Point Arithmetic Guarantee**: Passed. Verified that all calculations execute in integer minor units (`BigInt` poisha) without IEEE-754 precision loss.
