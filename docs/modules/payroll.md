# Payroll Module (`backend/src/modules/payroll`)

## 1. Overview & Classification

The Payroll module handles salary structure definitions, employee salary assignments, loan/advance management, monthly payroll runs with automated attendance and leave deduction calculations, dual-control approval workflows, Bangla payslip generation, and bank/MFS payout file exports.

### 1.1 Data Classification: Restricted Class

Because payroll information reveals sensitive financial and compensation details of school employees and teachers:

- All salary and banking fields are classified as **Restricted Class** data.
- **Application-Level Encryption:** Base salary, allowance arrays, deduction arrays, bank account numbers, mobile wallet numbers, gross salary, total deductions, and net salary are encrypted at rest using AES-256-GCM (`CipherService`) before storage in PostgreSQL columns.
- **Access Auditing:** Every read/view access to salary assignments, payroll runs, payslips, and export files is permanently logged in the append-only `salary_view_logs` table.
- **Principal-Level Isolation:** Employees can only access their own payslips via the `payslip.self` permission. Teachers cannot view or infer other teachers' compensation.

### 1.2 Integer Minor Units

All monetary amounts are strictly managed and stored as integer minor units (`BigInt` / poisha, where 1 BDT = 100 poisha). Floating-point arithmetic for currency is strictly prohibited across the module.

---

## 2. Core Security & Governance Rules

### 2.1 Two-Person Rule (Dual-Control)

To prevent internal fraud and unilateral compensation payouts:

- The user who drafts or prepares a payroll run (`preparerId`) is strictly forbidden from approving that same run.
- `PayrollRunService.approveRun` verifies:
  ```ts
  if (run.preparerId === principal.userId) {
    throw new BadRequestException(
      'Two-person rule violation: The preparer of a payroll run cannot approve it.',
    );
  }
  ```
- Approving requires an independent authorized user with `payroll.approve` permission.

### 2.2 Finalized Run Immutability

Once a payroll run is marked as `FINALIZED`:

- The run and its individual line items become permanently immutable.
- Any attempt to recalculate, edit components, or add retroactive adjustments directly to the finalized run throws `BadRequestException`.
- Adjustments or corrections must be logged as `ADJUSTMENT` entries in a subsequent monthly payroll run.

### 2.3 Formula Injection Neutralization

Export files generated for banks (BEFTN, NPSB) and mobile financial services (bKash, Nagad, Rocket) in CSV format are defended against spreadsheet formula injection:

- `PayrollExportService.sanitizeCell` inspects cell values.
- Any text starting with `=, +, -, @, \t, \r` is prefixed with an apostrophe (`'`) to neutralize automatic formula execution in Microsoft Excel, LibreOffice Calc, or Google Sheets.

### 2.4 Row-Level Security & Grants

Every payroll table includes `tenant_id NOT NULL`, composite foreign keys `(tenant_id, ...)`, and forced PostgreSQL Row-Level Security:

- `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.
- Isolation policy: `USING (tenant_id = current_setting('app.tenant_id', true)::uuid) WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid)`.
- Explicit DML permissions granted to `app_runtime` role.

---

## 3. Workflow & Lifecycle

```
[DRAFT]
   │
   ▼
[CALCULATING]  ──▶  Pulls attendance & approved leave via Public API
   │                Calculates unpaid absences & active loan installments
   │                Encrypts components via AES-256-GCM
   ▼
[REVIEW]       ──▶  Audited inspection by finance staff
   │
   ▼
[APPROVED]     ──▶  Two-Person Rule: Independent approver approves
   │
   ▼
[FINALIZED]    ──▶  Permanently locked & immutable
                    Triggers payslip availability for employees
                    Enables bank (BEFTN/NPSB) and MFS export
```

### 3.1 Attendance and Leave Integration

During the `CALCULATING` phase:

1. Active employees with effective salary assignments for the pay period are resolved.
2. Unpaid leaves and unauthorized absences are retrieved from the attendance module.
3. Per-day salary deductions are calculated as:
   $$\text{Daily Rate} = \frac{\text{Base Salary}}{\text{Total Days in Month}}$$
4. Active employee loans (`EmployeeLoan`) with `REPAYING` status are deducted according to their scheduled monthly installment, decrementing remaining balances.

### 3.2 Bangla Payslip PDF

- Generated on-the-fly using `pdf-lib` and fontkit with Noto Sans Bengali.
- Contains institution header, teacher details, breakdown of basic pay, allowances, attendance deductions, loan deductions, net pay in BDT, signature blocks, and an opaque signed QR verification code.
- Employees download their payslip via `GET /payroll/payslips/:itemId/pdf`, strictly guarded by tenant context and employee ownership verification (`teacher.userId === principal.userId`).

### 3.3 Banking & MFS Exports

Supported export formats:

- `BEFTN` (Bangladesh Electronic Funds Transfer Network): Routing number, Bank name, Branch, Account name, Account number, Net amount in BDT.
- `NPSB` (National Payment Switch Bangladesh): Real-time interbank card/account format.
- `BKASH`, `NAGAD`, `ROCKET`: Mobile financial service batch payout CSVs with sanitized wallet numbers and integer BDT payouts.
- All export operations log export metadata, student/staff record counts, and authorized user watermark into the audit trail.

---

## 4. REST API & Permissions

| Method | Endpoint                        | Permission        | Description                               |
| :----- | :------------------------------ | :---------------- | :---------------------------------------- |
| `POST` | `/payroll/structures`           | `payroll.prepare` | Create salary structure template          |
| `GET`  | `/payroll/structures`           | `payroll.read`    | List salary structure templates           |
| `POST` | `/payroll/assignments`          | `payroll.prepare` | Assign salary structure to teacher        |
| `GET`  | `/payroll/assignments`          | `payroll.read`    | List assignments (Audited view)           |
| `POST` | `/payroll/loans`                | `payroll.prepare` | Create employee loan / advance            |
| `GET`  | `/payroll/loans`                | `payroll.read`    | List active loans and repayments          |
| `POST` | `/payroll/runs`                 | `payroll.prepare` | Draft new monthly payroll run             |
| `POST` | `/payroll/runs/:id/calculate`   | `payroll.prepare` | Compute attendance deductions and loans   |
| `POST` | `/payroll/runs/:id/approve`     | `payroll.approve` | Approve payroll run (Two-Person Rule)     |
| `POST` | `/payroll/runs/:id/finalize`    | `payroll.approve` | Finalize and permanently lock run         |
| `POST` | `/payroll/runs/:id/adjustments` | `payroll.prepare` | Add adjustment entry (Pre-finalized only) |
| `GET`  | `/payroll/runs`                 | `payroll.read`    | List monthly payroll runs                 |
| `GET`  | `/payroll/runs/:id`             | `payroll.read`    | Get run summary and items (Audited)       |
| `POST` | `/payroll/runs/:id/export`      | `payroll.export`  | Export payout CSV (Formula-sanitized)     |
| `GET`  | `/payroll/payslips`             | `payslip.self`    | Employee lists own payslips               |
| `GET`  | `/payroll/payslips/:id/pdf`     | `payslip.self`    | Download authentic Bangla payslip PDF     |
