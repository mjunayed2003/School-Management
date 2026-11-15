# Fee Structure & Calculation Module (`fee-structure`)

## 1. Overview & Architecture

The `fee-structure` module manages institutional fee head catalogs, student quota categories, versioned fee plans, installment schedules, discount/waiver policies, and late fine calculation rules.

> [!IMPORTANT]
> **Strict Financial Integrity Rules:**
>
> 1. **Zero Floats (Integer Poisha Only):** All monetary values are represented as integer minor units (`1 BDT = 100 poisha`). Floating-point arithmetic is strictly prohibited across the entire stack.
> 2. **Pure Calculation Core:** The fee calculation engine (`calculateStudentFees`) is a pure deterministic function with **zero database or network access**.
> 3. **Immutable Versioning:** Fee plans are immutable once locked (`isLocked = true`). Modifying a locked fee plan creates a new version (`version + 1`), preserving historical invoicing integrity.
> 4. **Tenant Isolation:** Every table enforces PostgreSQL Row Level Security (RLS) forced for all roles, with composite foreign keys `(tenant_id, ...)` preventing cross-tenant leakage.

---

## 2. Entities & Schema

| Entity                  | Table                   | Description                                                                                                                                                                                 |
| :---------------------- | :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **FeeHead**             | `fee_heads`             | Categorized fee heads (Tuition, Admission, Session, Exam, Transport, Hostel, Library, ID Card, Lab, Custom). Defines frequency (`ONE_TIME`, `MONTHLY`, `TERM`, `YEARLY`) and refundability. |
| **StudentCategory**     | `student_categories`    | Institutional student categories & quotas (General, Freedom Fighter Quota, Orphan, Staff Child, Scholarship).                                                                               |
| **FeePlan**             | `fee_plans`             | Year-specific fee plan. Versioned (`version: 1, 2, ...`) and lockable (`isLocked: boolean`).                                                                                                |
| **FeePlanItem**         | `fee_plan_items`        | Specific fee item amount (in poisha) mapped to a plan and fee head, with optional specificity filters (`levelId`, `studentCategoryId`, `subjectGroupId`, `shiftId`).                        |
| **InstallmentSchedule** | `installment_schedules` | Installment breakdown with due dates and percentage splits (in hundredths: `10000 = 100.00%`).                                                                                              |
| **DiscountRule**        | `discount_rules`        | Sibling discounts, category waivers, scholarships, merit waivers. Supports `PERCENT` or `FIXED` values, stackability flags, priority ordering, and target fee head scoping.                 |
| **LateFineRule**        | `late_fine_rules`       | Late fine calculation policies: `FIXED` or `PER_DAY` rates, grace periods in calendar days, and maximum fine caps in poisha.                                                                |

---

## 3. Pure Calculation Engine (`fee-calculator.ts`)

The calculation engine evaluates fees deterministically given a `FeeCalculationContext`:

```ts
const breakdown = calculateStudentFees({
  student: {
    studentId: 'std-uuid',
    levelId: 'level-class-5',
    studentCategoryId: 'cat-general',
    siblingCount: 1,
  },
  feePlan: planInput,
  dueDate: '2026-03-10',
  paymentDate: '2026-03-18',
  roundingRule: 'HALF_UP',
});
```

### Specificity Scoring for Fee Items

When multiple fee plan items match a student's profile for the same fee head, the engine selects the most specific match using the following weight hierarchy:

1. `studentCategoryId` (+8)
2. `subjectGroupId` (+4)
3. `shiftId` (+2)
4. `levelId` (+1)

### Discount Evaluation Algorithm

1. Rules are sorted by `priority ASC` (1 is highest priority).
2. For each rule:
   - Sibling threshold is checked (`siblingCount >= minSiblings`).
   - Category match is checked (`studentCategoryId === rule.studentCategoryId`).
   - Applicable base amount is calculated (either scoped to `applicableFeeHeadIds` or total gross).
   - Fixed or percentage discount is calculated using integer division (`divideRound`).
   - Discount is clamped to not exceed the applicable base or remaining gross.
   - If `isStackable === false` (exclusive rule), the rule applies and evaluation immediately halts.
3. Total discounts are subtracted from gross amount. `netBeforeFines` cannot be negative (`>= 0 poisha`).

### Late Fine Evaluation Algorithm

1. Calendar days difference: `daysLate = calendarDays(paymentDate, dueDate)`.
2. If `daysLate <= graceDays`, fine is 0.
3. If `daysLate > graceDays`:
   - `chargeableDays = daysLate - graceDays`
   - `PER_DAY`: `fine = chargeableDays * dailyRate`
   - `FIXED`: `fine = fixedAmount`
   - If `maxFineCap` is specified, `fine = min(fine, maxFineCap)`
4. `netAmount = netBeforeFines + totalFineAmount`.

---

## 4. Worked Calculation Examples (All in Poisha)

### Example 1: Class 5 Student with 1 Sibling (20% Sibling Discount on Tuition)

- **Fee Heads:**
  - Tuition: `300,000 poisha` (3,000.00 BDT)
  - Term Exam: `80,000 poisha` (800.00 BDT)
  - Annual Session: `120,000 poisha` (1,200.00 BDT)
- **Gross Amount:** `500,000 poisha` (5,000.00 BDT)
- **Discount Rule:**
  - `SIBLING_20`: 20% discount scoped to Tuition (`applicableFeeHeadIds: ['TUITION']`).
  - Discount base: `300,000 poisha`.
  - Discount amount: `(300,000 * 2,000) / 10,000 = 60,000 poisha` (600.00 BDT).
- **Payment on Due Date:** Late fine = `0 poisha`.
- **Net Amount:** `500,000 - 60,000 = 440,000 poisha` (4,400.00 BDT).

---

### Example 2: Orphan Category Waiver (100% Exclusive Waiver)

- **Gross Amount:** `500,000 poisha` (5,000.00 BDT)
- **Discount Rules:**
  - `ORPHAN_100`: 100% waiver, `isStackable: false`, `priority: 1`.
  - `MERIT_500`: 500.00 BDT fixed discount, `isStackable: true`, `priority: 2`.
- **Result:**
  - `ORPHAN_100` applies: `500,000 poisha` discount.
  - Because `isStackable == false`, evaluation stops. `MERIT_500` is bypassed.
- **Net Amount:** `0 poisha`.

---

### Example 3: Late Payment Past Grace Period with Capped Daily Fine

- **Due Date:** `2026-03-10`
- **Payment Date:** `2026-03-30` (20 calendar days late)
- **Late Fine Rule:**
  - Rate: `50.00 BDT` (`5,000 poisha`) per day
  - Grace Period: `5 days`
  - Maximum Cap: `300.00 BDT` (`30,000 poisha`)
- **Calculation:**
  - `daysLate = 20`
  - `chargeableDays = 20 - 5 = 15 days`
  - `uncappedFine = 15 * 5,000 = 75,000 poisha` (750.00 BDT)
  - Capped at `30,000 poisha` (300.00 BDT)
- **Total Fine:** `30,000 poisha` (capped flag = true).

---

## 5. Security & RBAC Enforcement

1. **Permissions:**
   - `feeconfig.read`: Permitted for Admin, Principal, Accountant, Teacher, Staff.
   - `feeconfig.manage`: Permitted for Super Admin, Owner, Principal, Admin, Accountant.
2. **Protection Guards:**
   - Controller routes protected by `@UseGuards(JwtAuthGuard, TenantAuthGuard, FeePermissionGuard)` and `@RateLimit`.
3. **Database RLS:**
   - All 7 fee structure tables enforce `ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.
   - Access without setting `app.tenant_id` returns 0 rows.
4. **Audit Trail:**
   - All administrative actions (`FEE_HEAD_CREATED`, `FEE_PLAN_CREATED`, `FEE_PLAN_LOCKED`, `FEE_PLAN_NEW_VERSION`, etc.) are recorded within the same database transaction.
