# Subscriptions & Platform Billing Module

## 1. Overview & Architecture

The **Subscriptions & Platform Billing** module (`backend/src/modules/subscriptions`) governs the multi-tenant SaaS commercial billing lifecycle for Smart Campus Management Platform. It provides super-admin platform endpoints (`/platform/subscriptions/*`) and tenant-facing self-service billing endpoints (`/api/v1/billing/*`).

### Core Design Principles
1. **Integer Minor Units (Poisha) Only**: All monetary values are strictly represented and calculated in integer poisha (1 BDT = 100 poisha). Floating-point variables (`float`, `double`) and float divisions are completely prohibited to eliminate IEEE-754 precision artifacts.
2. **Plans as Data & Version Immutability**: Plans (Basic, Standard, Premium) have versioned records. Once a plan version has active tenant subscribers, it is strictly immutable. Price adjustments or quota changes create a new version with an `effectiveFrom` timestamp, ensuring historical subscriptions remain grandfathered.
3. **Pessimistic Sequential Gap-Free Invoicing**: Every invoice is assigned a gap-free sequential invoice number formatted as `PINV-YYYYMM-XXXXX` (e.g., `PINV-202611-00001`). Concurrency is handled atomically using PostgreSQL row locks (`ON CONFLICT (year_month) DO UPDATE ... RETURNING last_sequence`).
4. **Idempotent Billing Runs**: Invoices are strictly unique per `[tenant_id, billing_period_start, billing_period_end]`. Duplicate invoice generation runs return the existing invoice without creating duplicate charges or ledger entries.
5. **Immutable Billing Ledger**: Every transaction (invoice issuance, payment receipt, refund, adjustment) is recorded in `platform_billing_ledger`. The ledger is strictly append-only and enforced by PostgreSQL trigger `trg_platform_billing_ledger_immutable`, which aborts any `UPDATE` or `DELETE` attempt.
6. **Maker-Checker Governance**: Refund and credit note processing enforces a strict maker-checker rule: the user who requests a refund (`makerUserId`) cannot approve it (`checkerUserId !== makerUserId`).
7. **Dunning & Data Retention**: Overdue invoices trigger automatic progressive restrictions (`WARNING` banner -> `RESTRICTED` read-only mode -> `SUSPENDED` platform suspension). Non-payment **never deletes tenant data**; data is retained for a minimum 180-day retention window. Any overdue invoice clearance immediately auto-restores tenant access.

---

## 2. Worked Invoice Calculations

All arithmetic follows integer formulas:
$$\text{calculatedStudentCharge} = \text{studentCount} \times \text{perStudentMonthlyPoisha}$$
$$\text{effectiveMonthlyBase} = \max(\text{calculatedStudentCharge}, \text{minimumMonthlyFeePoisha})$$
$$\text{grossAmount} = \text{effectiveMonthlyBase} \times \text{billingMonths}$$
$$\text{discountPoisha} = \begin{cases} \text{round}\left(\frac{\text{grossAmount} \times \text{annualDiscountBasisPoints}}{10000}\right) & \text{if cycle is ANNUAL} \\ 0 & \text{otherwise} \end{cases}$$
$$\text{netStudentCharge} = \text{grossAmount} - \text{discountPoisha}$$
$$\text{totalNetAmount} = \text{netStudentCharge} + \text{setupFeePoisha} + \text{hardwareAddonPoisha} + \text{taxPoisha}$$

### Example 1: Per-Student Charge with Minimum Monthly Fee Applied
A newly established kindergarten subscribes to the **Basic** tier:
- **Active Student Snapshot**: 40 students
- **Plan Pricing**: 20 BDT (2,000 poisha) per student per month
- **Minimum Monthly Fee**: 3,000 BDT (300,000 poisha)
- **Billing Cycle**: Monthly (1 month)

**Step-by-Step Calculation**:
1. Calculated student charge: $40 \times 2,000 = 80,000\text{ poisha}$ (800 BDT).
2. Apply minimum monthly fee: $\max(80,000, 300,000) = 300,000\text{ poisha}$.
3. Billing duration: 1 month $\rightarrow \text{Gross} = 300,000\text{ poisha}$.
4. Annual discount: 0 poisha.
5. Setup fee: 0 poisha.
6. **Total Invoiced**: **300,000 poisha (3,000 BDT)**.
*Result: The minimum monthly floor protects platform margins for small institutions.*

---

### Example 2: Annual Prepayment with 15% Discount
A secondary school with 250 students subscribes to the **Standard** tier with annual prepayment:
- **Active Student Snapshot**: 250 students
- **Plan Pricing**: 25 BDT (2,500 poisha) per student per month
- **Minimum Monthly Fee**: 5,000 BDT (500,000 poisha)
- **Billing Cycle**: Annual (12 months)
- **Annual Discount**: 1,500 basis points (15.00%)

**Step-by-Step Calculation**:
1. Calculated student monthly charge: $250 \times 2,500 = 625,000\text{ poisha}$ (6,250 BDT).
2. Effective monthly base: $\max(625,000, 500,000) = 625,000\text{ poisha}$.
3. Annual gross (12 months): $625,000 \times 12 = 7,500,000\text{ poisha}$ (75,000 BDT).
4. Annual prepayment discount (1500 bps):
   $$\text{discountPoisha} = \text{round}\left(\frac{7,500,000 \times 1500}{10000}\right) = 1,125,000\text{ poisha (11,250 BDT)}$$
5. Net student charge: $7,500,000 - 1,125,000 = 6,375,000\text{ poisha}$.
6. **Total Invoiced**: **6,375,000 poisha (63,750 BDT)**.
*Result: The institution saves 11,250 BDT by committing annually.*

---

### Example 3: Mid-Cycle Upgrade Proration
A college on the **Basic** plan upgrades to the **Premium** plan on Day 10 of a 30-day billing cycle:
- **Cycle Start**: November 1
- **Cycle End**: December 1 (30 days total)
- **Upgrade Date**: November 11 (20 days remaining)
- **Old Plan Minimum Monthly Fee**: 3,000 BDT (300,000 poisha)
- **New Plan Minimum Monthly Fee**: 6,000 BDT (600,000 poisha)

**Step-by-Step Calculation**:
1. Cycle duration: $30\text{ days}$.
2. Remaining days: $20\text{ days}$.
3. Unused credit from old plan:
   $$\text{unusedCredit} = \text{round}\left(\frac{300,000 \times 20}{30}\right) = 200,000\text{ poisha (2,000 BDT)}$$
4. Prorated charge for new plan:
   $$\text{proratedNewCharge} = \text{round}\left(\frac{600,000 \times 20}{30}\right) = 400,000\text{ poisha (4,000 BDT)}$$
5. Net prorated upgrade invoice:
   $$\text{netCharge} = 400,000 - 200,000 = 200,000\text{ poisha (2,000 BDT)}$$
*Result: The tenant is immediately upgraded and charged only the net difference of 2,000 BDT for the remaining 20 days.*

---

## 3. Dunning Lifecycle & Retention Policy

```
[Invoice Due Date]
       │
       ▼ (Day 1 past due)
[Stage: WARNING] ──> Banner displayed on staff dashboards; email & SMS notice sent
       │
       ▼ (Day 8 past due)
[Stage: RESTRICTED] ──> Read-only mode activated; mutation operations blocked
       │
       ▼ (Day 15 past due)
[Stage: SUSPENDED] ──> Tenant portal suspended; access denied
       │
       ▼ (Minimum 180-Day Retention Window)
[Data Retention] ──> Tenant records, students, grades & audit logs preserved intact
```

- **Super Admin Override**: Super admins can apply an override (`POST /platform/subscriptions/tenants/:tenantId/override`) with a required audit justification reason and extension window (1-90 days), demoting suspensions to warnings.
- **Immediate Auto-Restoration**: Recording a full payment automatically clears the dunning stage back to `NONE` and reactivates the tenant.

---

## 4. API Endpoints

### Super Admin Platform Endpoints (`/platform/subscriptions`)
- `POST /plans` - Define new plan category (Basic, Standard, Premium).
- `POST /plan-versions` - Publish an immutable plan version.
- `GET /plans` - List plans and their active versions.
- `GET /tenants` - List all tenant subscriptions and statuses.
- `GET /tenants/:tenantId` - Retrieve detailed subscription history for a tenant.
- `POST /tenants/:tenantId/override` - Apply dunning override with audit justification.
- `POST /invoices/generate-batch` - Trigger periodic invoice generation.
- `POST /payments/:paymentId/approve` - Approve manual bank/bKash payment.
- `POST /payments/:paymentId/reject` - Reject manual payment.
- `POST /refunds/:refundId/approve` - Checker approve refund (maker-checker enforced).
- `POST /refunds/:refundId/reject` - Checker reject refund.
- `POST /dunning/run-cycle` - Evaluate and transition dunning lifecycle stages.

### Tenant Self-Service Billing Endpoints (`/api/v1/billing`)
- `GET /subscription` - View active subscription tier, cycle, and expiry.
- `GET /invoices` - List tenant's own invoices.
- `GET /invoices/:id` - Fetch invoice details and download link.
- `GET /ledger` - View immutable billing statement ledger.
- `POST /payments/manual` - Submit manual payment slip with transaction reference.
- `POST /payments/sandbox` - Execute sandbox instant payment (test environment).
- `POST /payments/webhook` - Inbound gateway webhook callback (HMAC-verified).
- `POST /upgrade` - Request immediate plan tier upgrade with proration.
- `POST /downgrade` - Schedule end-of-cycle plan tier downgrade.
- `POST /refunds` - Submit refund request for review by platform checker.
