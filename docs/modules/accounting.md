# Accounting, Scholarships, and Donations Architecture

## 1. Overview

The Accounting, Scholarships, and Donations modules provide an enterprise-grade financial management, double-entry bookkeeping, student scholarship management, and fund accounting platform for Bangladeshi educational institutions (General School, Madrasa, College, Polytechnic, and Kindergarten).

In accordance with `AGENTS.md`:

- **Strict Integer Minor Units**: All monetary values are represented and stored as positive integer minor units (Poisha, 1 BDT = 100 Poisha) using `BigInt` in Prisma/PostgreSQL. Zero floating-point math is allowed anywhere.
- **Tenant Isolation & Forced RLS**: All tables have `tenant_id NOT NULL`, composite foreign keys `[tenant_id, ..._id]`, and `ENABLE & FORCE ROW LEVEL SECURITY` with `app_runtime` database role grants.
- **Strict Double-Entry Invariant**: Every journal entry balances (`sum(debits) === sum(credits)`), validated at the service layer and enforced at the database layer via deferred constraint trigger `trigger_check_journal_balance` on `journal_entry_lines`.
- **Database-Enforced Immutability**: Posted journal entries and lines cannot be updated or deleted by `app_runtime`. Amendments are strictly made via balanced reversal vouchers.
- **Locked Gap-Free Voucher Counters**: Voucher sequences (`VCH-YYYY-TYP-00001`) use row-level locking on `voucher_counters` per `(tenant_id, voucher_type, fiscal_year)`.
- **Automatic Event-Driven Postings with Idempotency**: Domain events (`FEE_COLLECTED`, `PAYROLL_FINALIZED`, `CANTEEN_SALES_CLOSED`, `INVENTORY_PURCHASED`, `DONATION_RECEIVED`, `SCHOLARSHIP_DISBURSED`) are automatically converted into balanced journal vouchers. Replayed events return existing vouchers via `idempotencyKey`. Failures are never silently dropped; they are stored in `PostingFailureReview` queue for administrative resolution.
- **Sensitive Donor PII Protection**: Donor contact data (phone, email, address) is encrypted using AES-256-GCM authenticated encryption via `FieldEncryptionService`, searchable via HMAC-SHA256 blind indexing, and masked for anonymous donors.

---

## 2. General Ledger & Chart of Accounts Architecture

### 2.1 Standard Account Classification

The Chart of Accounts follows standard accounting taxonomy:

- `1000–1999`: **ASSET** (Cash, Bank, Tuition Fees Receivable, Inventory, Equipment, Prepaid Expenses) – Normal balance: `DEBIT`
- `2000–2999`: **LIABILITY** (Accounts Payable, Salary Payable, Student Security Deposits, Tax Withholding) – Normal balance: `CREDIT`
- `3000–3999`: **EQUITY** (Institution Capital, Retained Earnings, General Reserve) – Normal balance: `CREDIT`
- `4000–4999`: **INCOME** (Tuition Fees, Admission Fees, Exam Fees, Canteen Sales, Donation/Grant Revenue) – Normal balance: `CREDIT`
- `5000–5999`: **EXPENSE** (Teacher & Staff Salaries, Utilities, Lab Supplies, Repairs, Scholarships) – Normal balance: `DEBIT`

### 2.2 Institution-Specific Templates

Predefined standard templates are provided for:

1. `SCHOOL`: Standard K-12 chart including tuition, session fees, lab fees, and academic expenses.
2. `MADRASA`: Specialized fund accounts for Zakat, Sadaqah, Lillah Boarding, Orphan Welfare, and Kitab procurement.
3. `COLLEGE` / `POLYTECHNIC`: Higher education department structures, lab consumables, semester registration fees, and board affiliations.
4. `KG`: Kindergarten tuition, activity fees, and daycare care expenses.

---

## 3. Double-Entry Invariants & Gap-Free Sequence

### 3.1 Database Balance Check Trigger

A PostgreSQL deferred constraint trigger enforces that upon transaction commit, any journal entry must have identical debit and credit totals:

```sql
CREATE OR REPLACE FUNCTION check_journal_entry_balance()
RETURNS TRIGGER AS $$
DECLARE
  v_debit_total  BIGINT;
  v_credit_total BIGINT;
BEGIN
  SELECT COALESCE(SUM(debit_minor_units), 0), COALESCE(SUM(credit_minor_units), 0)
    INTO v_debit_total, v_credit_total
    FROM journal_entry_lines
   WHERE tenant_id = NEW.tenant_id AND journal_entry_id = NEW.journal_entry_id;

  IF v_debit_total != v_credit_total THEN
    RAISE EXCEPTION 'Double-entry balance violation: debits (%) do not equal credits (%)',
      v_debit_total, v_credit_total;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

### 3.2 Locked Gap-Free Sequence Numbering

Voucher numbers follow the format `VCH-{fiscalYear}-{TYP}-{00000}`. Row-level counter locking prevents sequence gaps and race conditions during concurrent postings:

```typescript
const counter = await tx.voucherCounter.upsert({
  where: { tenantId_voucherType_fiscalYear: { tenantId, voucherType, fiscalYear } },
  update: { lastNumber: { increment: 1 } },
  create: { tenantId, voucherType, fiscalYear, lastNumber: 1 },
});
const voucherNumber = `VCH-${fiscalYear}-${typePrefix}-${String(counter.lastNumber).padStart(5, '0')}`;
```

---

## 4. Automatic Event Posting & Idempotency

### 4.1 Event Mapping Matrix

| Domain Event            | Debit Account                     | Credit Account                     | Voucher Type |
| ----------------------- | --------------------------------- | ---------------------------------- | ------------ |
| `FEE_COLLECTED`         | 1020 (Bank Account)               | 4010 (Tuition & Session Fees)      | `RECEIPT`    |
| `FEE_REFUNDED`          | 4010 (Tuition Fees Refund)        | 1020 (Bank Account)                | `PAYMENT`    |
| `PAYROLL_FINALIZED`     | 5010 (Salaries & Allowances)      | 2020 (Salary Payable)              | `JOURNAL`    |
| `CANTEEN_SALES_CLOSED`  | 1010 (Cash on Hand)               | 4030 (Canteen & Cafeteria Revenue) | `RECEIPT`    |
| `INVENTORY_PURCHASED`   | 1040 (Inventory / Supplies)       | 2010 (Accounts Payable)            | `PAYMENT`    |
| `DONATION_RECEIVED`     | 1020 (Bank Account)               | 4040 (Donation & Grant Income)     | `RECEIPT`    |
| `SCHOLARSHIP_DISBURSED` | 5050 (Scholarships & Concessions) | 1030 (Tuition Receivable) / 1020   | `JOURNAL`    |

### 4.2 Posting Failure Review Queue

If an event posting fails due to a missing account or locked period, the failure is caught, logged, and placed into `PostingFailureReview` with status `PENDING`. Administrators can inspect the payload, rectify the missing configuration, and trigger `POST /api/accounting/postings/failures/:id/resolve` with action `RETRY`.

---

## 5. Period Closing & Fiscal Year Rollover

### 5.1 Sequential Closing

Accounting periods (12 monthly periods per fiscal year) must be closed sequentially: period $N$ cannot be closed if period $N-1$ remains open.

### 5.2 Mandatory Audit for Reopening

Reopening a closed period requires the `accounting.reopen` permission and a mandatory business justification logged to `PeriodReopenLog` and the immutable `audit_entries` table.

### 5.3 Fiscal Year Rollover

1. Validates all periods in current fiscal year are closed.
2. Sums ending balances for all Asset, Liability, and Equity accounts.
3. Calculates Net Income = $\sum \text{Revenue} - \sum \text{Expenses}$.
4. Closes Net Income into Retained Earnings (`3020`).
5. Posts a balanced opening entry (`VCH-{toYear}-JRN-00001`) into Period 1 of the next fiscal year.

---

## 6. Scholarships & Donations

### 6.1 Scholarships

- **Eligibility Criteria**: Evaluates minimum merit GPA, maximum family annual income, and special criteria (`ORPHAN`, `HAFIZ`, `HARDSHIP`).
- **Disbursement**:
  - `FEE_DISCOUNT`: Creates a discount credit against tuition fees.
  - `CASH_STIPEND`: Automatically creates a double-entry payment voucher debiting Scholarship Expense (`5050`) and crediting Bank/Cash.

### 6.2 Restricted Fund Accounting (Zakat & Madrasa Funds)

- **Fund Segregation**: Funds are categorized as `ZAKAT`, `SADAQAH`, `BUILDING`, `SCHOLARSHIP`, or `GENERAL`.
- **Purpose Compliance**: Expenditures referencing a restricted fund are checked against the fund's `allowedPurpose`. Out-of-purpose spending (e.g., attempting to pay building maintenance from a Zakat fund) is strictly blocked:
  ```typescript
  if (fund.isRestricted && !matchesPurpose) {
    throw new BadRequestException(
      `Fund Restriction Violation: Fund '${fund.name}' is restricted to: '${fund.allowedPurpose}'`,
    );
  }
  ```
- **Sequential Donation Receipts**: Numbered sequentially (`RCP-YYYY-TYP-00001`), with PDF generation in Bangla/Arabic and automatic GL posting.
- **Donor Anonymity**: Donors marked `isAnonymous: true` have their names masked as "Anonymous Donor (দাতা)" on all public reports and non-privileged views.

---

## 7. Permissions Matrix

| Permission           | Description                                                          | Allowed Roles                                                 |
| -------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `accounting.read`    | View Chart of Accounts, Vouchers, Periods, and Financial Reports     | PRINCIPAL, HEADMASTER, ACCOUNTANT                             |
| `accounting.post`    | Create vouchers, reverse vouchers, resolve posting failures          | PRINCIPAL, ACCOUNTANT                                         |
| `accounting.approve` | Maker-checker voucher approval (preparer cannot approve own voucher) | PRINCIPAL, HEADMASTER                                         |
| `accounting.close`   | Close accounting periods and execute fiscal year rollover            | PRINCIPAL                                                     |
| `accounting.reopen`  | Reopen a closed accounting period with audited business reason       | PRINCIPAL                                                     |
| `budget.manage`      | Create and update department budgets                                 | PRINCIPAL, ACCOUNTANT                                         |
| `bank.reconcile`     | Import bank statements and match with ledger lines                   | PRINCIPAL, ACCOUNTANT                                         |
| `scholarship.read`   | View schemes and applications                                        | PRINCIPAL, HEADMASTER, ACCOUNTANT, TEACHER, STUDENT, GUARDIAN |
| `scholarship.apply`  | Submit student scholarship application                               | STUDENT, GUARDIAN, PRINCIPAL, ACCOUNTANT                      |
| `scholarship.manage` | Create schemes, review/approve applications, disburse funds          | PRINCIPAL, HEADMASTER                                         |
| `donation.read`      | View funds, donor directory, and receipts                            | PRINCIPAL, HEADMASTER, ACCOUNTANT, TEACHER                    |
| `donation.manage`    | Create funds, register donors, issue donation receipts               | PRINCIPAL, HEADMASTER, ACCOUNTANT                             |
| `fund.report`        | View fund balance reports and annual donor/audit summaries           | PRINCIPAL, HEADMASTER, ACCOUNTANT, AUDITOR                    |

---

## 8. Worked Examples

### 8.1 Example 1: Student Fee Collection

When a student pays BDT 5,000 (500,000 Poisha) tuition fee via bank transfer:

```
Dr. 1020 - Sonali Bank Ltd (Asset)                 500,000
    Cr. 4010 - Tuition & Session Fees (Revenue)             500,000
```

- Total Debit: 500,000 Poisha
- Total Credit: 500,000 Poisha
- Voucher: `VCH-2026-REC-00012`
- Balance: Checked by `trigger_check_journal_balance`.

### 8.2 Example 2: Monthly Payroll Finalization

Monthly payroll approval for 10 teachers totaling BDT 450,000 (45,000,000 Poisha):

```
Dr. 5010 - Salaries & Allowances (Expense)       45,000,000
    Cr. 2020 - Salary Payable (Liability)                  45,000,000
```

- Total Debit: 45,000,000 Poisha
- Total Credit: 45,000,000 Poisha
- Voucher: `VCH-2026-JRN-00045`

### 8.3 Example 3: Zakat Donation & Restricted Spending

Donor contributes BDT 100,000 (10,000,000 Poisha) to the Madrasa Zakat Fund (Restricted Purpose: "Orphan food, clothing, and welfare only"):

```
Dr. 1010 - Cash on Hand (Asset)                 10,000,000
    Cr. 4040 - Zakat & Donation Income (Income)            10,000,000
```

- Receipt issued: `RCP-2026-ZAK-00008`.
- If an accountant later attempts to post a voucher charging Building Maintenance (`5030`) against the Zakat fund, the transaction is rejected with `Fund Restriction Violation`.
