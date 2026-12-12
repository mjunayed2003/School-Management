# Assets & Facility Booking Architecture

## 1. Overview

The Assets and Facility Booking module (`backend/src/modules/assets`) provides an enterprise fixed-asset lifecycle management, periodic physical stock-take verification, automated depreciation engine, maintenance work order tracking, and conflict-free room/facility reservation system for educational institutions.

In accordance with `AGENTS.md`:

- **Integer Minor Units**: Asset costs, salvage values, book values, accumulated depreciation, disposal proceeds, and maintenance spare parts costs are strictly stored as integer minor units (Poisha, 1 BDT = 100 Poisha) via `BigInt`. Zero floating-point arithmetic.
- **Tenant Isolation & Forced RLS**: All tables have `tenant_id NOT NULL`, composite foreign keys `[tenant_id, ..._id]`, and `ENABLE & FORCE ROW LEVEL SECURITY` with `app_runtime` database role grants.
- **Unique Asset Tags**: Barcode/QR labels are enforced unique per tenant at the database and application level.
- **Database-Level Exclusion Constraint**: Room and facility bookings enforce overlap exclusion at the PostgreSQL engine level via a GiST exclusion constraint (`exclude_facility_room_booking_overlap`), preventing race conditions and double bookings under concurrency.
- **Automated Idempotent Depreciation Engine**: Scheduled monthly depreciation jobs compute straight-line and reducing-balance depreciation, enforcing a salvage value floor and emitting accounting events to the General Ledger.
- **Maker-Checker Disposal**: Requester cannot approve their own asset disposal or write-off request. Gain or loss on disposal is automatically calculated and posted to the General Ledger.
- **Module Decoupling**: Reuses `accounting`, `inventory`, and `timetable` (rooms) strictly via public services and domain events.

---

## 2. Fixed Asset Register & Categories

### 2.1 Category Taxonomy

Asset categories (`AssetCategory`) define:

- Useful life in months (`defaultUsefulLifeMonths`)
- Depreciation method: `STRAIGHT_LINE`, `REDUCING_BALANCE`, or `NONE`
- Annual depreciation rate in basis points (e.g., 2000 = 20.00%)
- General Ledger links: Asset Account (`1040`/`1060`), Accumulated Depreciation Account (`1050`), and Depreciation Expense Account (`5030`).

### 2.2 Asset Master Register

Every physical asset (`Asset`) tracks:

- Unique tag identifier (`assetTag`) per tenant, compatible with barcode and QR scanning.
- Historical purchase date, purchase cost, salvage value, accumulated depreciation, and current book value.
- Location room (`TimetableRoom`) and custodian staff (`custodianUserId`).
- Warranty and insurance expiry dates with proactive alert queries.
- Attached invoices, warranty cards, and inspection certificates governed by file-security rules (magic bytes, size <= 10MB, SHA-256 checksum).

---

## 3. Append-Only Assignment & Transfer History

When an asset is reallocated to a new custodian or transferred between classrooms, labs, or buildings:

1. An append-only transfer record (`AssetAssignmentHistory`) is written recording `fromCustodianUserId`, `toCustodianUserId`, `fromRoomId`, `toRoomId`, timestamp, reason, and `authorizedById`.
2. The asset master record is updated with the new location and custodian.
3. Transfer history is immutable.

---

## 4. Physical Stock-Take Verification & Discrepancies

Institutions conduct periodic stock-takes via `AssetVerificationSession`:

1. **Session Creation**: An active stock-take session is initiated.
2. **Barcode / QR Scanning**: Auditors scan asset tags in the field (`scanAssetVerification`).
   - If the scanned room matches master records: `discrepancyStatus: MATCHED`.
   - If found in a different room or building: `discrepancyStatus: MISPLACED`.
   - If asset tag does not exist: `discrepancyStatus: UNREGISTERED`.
   - Physical condition: `GOOD`, `DAMAGED`, or `NEEDS_REPAIR`.
3. **Completion & Reconciliation**: Upon completing the session, any active asset in the institution that was not scanned is automatically flagged as `discrepancyStatus: MISSING`.
4. **Discrepancy Reporting**: Provides itemized breakdown of missing, misplaced, and damaged assets for audit review.

---

## 5. Automated Depreciation Engine

### 5.1 Methods

1. **Straight-Line (`STRAIGHT_LINE`)**:
   $$\text{Depreciable Base} = \text{Purchase Cost} - \text{Salvage Value}$$
   $$\text{Monthly Depreciation} = \frac{\text{Depreciable Base}}{\text{Useful Life Months}}$$

2. **Reducing Balance (`REDUCING_BALANCE`)**:
   $$\text{Monthly Rate} = \frac{\text{Rate Basis Points}}{10000 \times 12}$$
   $$\text{Monthly Depreciation} = \text{Current Book Value} \times \text{Monthly Rate}$$

3. **Salvage Value Floor**:
   The book value is strictly prevented from dropping below `salvageValueMinorUnits`:
   $$\text{Max Depreciation} = \max(0, \text{Current Book Value} - \text{Salvage Value})$$

### 5.2 Idempotency & General Ledger Ingestion

- For any given `(tenantId, assetId, periodDate)`, the job checks if `AssetDepreciationEntry` already exists. If present, it skips the asset without duplicating deductions.
- Emits domain event `ASSET_DEPRECIATED` with idempotency key `ASSET-DEP-${assetId}-${periodDate}`.
- General Ledger double-entry posting:
  - **Debit**: Depreciation Expense (`5030`)
  - **Credit**: Accumulated Depreciation (`1050`)

---

## 6. Disposal & Write-Off Governance

### 6.1 Two-Person Maker-Checker

- Staff or custodians submit a disposal request specifying `disposalMethod` (`SCRAP`, `SALE`, `DONATION`, `WRITE_OFF`), expected proceeds, and justification.
- The approval endpoint strictly enforces:
  ```typescript
  if (req.requestedById === principal.userId) {
    throw new ForbiddenException(
      'Maker-checker violation: Requester cannot approve own asset disposal request',
    );
  }
  ```

### 6.2 Gain or Loss on Disposal Posting

Upon approval:

1. Asset status is updated to `DISPOSED` or `WRITTEN_OFF`.
2. Net difference calculated: $\text{Proceeds} - \text{Current Book Value}$.
3. General Ledger double-entry posted:
   - Debit: Bank/Cash (with proceeds)
   - Debit: Accumulated Depreciation
   - Credit: Asset Account (with initial purchase cost)
   - Balancing entry: Gain on Disposal (Credit) or Loss on Disposal (Debit).

---

## 7. Maintenance & Preventive Schedules

1. **Work Orders**: Staff report faults (`LOW`, `MEDIUM`, `HIGH`, `URGENT`). Asset status transitions to `UNDER_MAINTENANCE` until completed.
2. **Cost Capture**: Parts cost + labor cost captured in integer minor units.
3. **Inventory Integration**: If spare parts are utilized, `InventoryPublicService.consumeStock(...)` is invoked to decrement warehouse stock atomically.
4. **Preventive Schedules**: Recurring schedules (e.g. 90-day generator servicing, AC filter cleaning) with automated due date reminders.

---

## 8. Facility & Room Booking Conflict Prevention

### 8.1 Database Exclusion Constraint

In addition to application-level checks, a PostgreSQL GiST exclusion constraint guarantees zero room overlaps even under extreme concurrency:

```sql
ALTER TABLE "facility_room_bookings"
  ADD CONSTRAINT "exclude_facility_room_booking_overlap"
  EXCLUDE USING gist (
    "tenant_id" WITH =,
    "room_id" WITH =,
    tstzrange("start_time", "end_time") WITH &&
  )
  WHERE ("status" IN ('PENDING', 'APPROVED'));
```

### 8.2 Approval Workflow & Calendar View

- Bookings requiring administrative sign-off (e.g., requests submitted by `TEACHER`, `STAFF`, or `ACCOUNTANT`) start in `PENDING` status; principal/admin bookings are immediately `APPROVED`.
- Calendar endpoint returns scheduled events across rooms or for specific facilities (supports optional `status=ALL|PENDING|APPROVED|REJECTED`).

---

## 9. Recent API & Schema Additions

- `asset_assignment_histories`: Added nullable `from_location_description` and `to_location_description` (`VARCHAR(255)`) columns so free-text location transfers preserve full history alongside room/custodian IDs, enriched with resolved room and user names on read.
- `GET /api/v1/assets/maintenance/requests`: Lists tenant-scoped maintenance requests/work orders with pagination and `status`/`priority`/`assetId`/`search` filters.
- `GET /api/v1/assets/maintenance/preventive-schedules`: Lists active preventive maintenance schedules.
- `GET /api/v1/assets/verifications/sessions`: Lists physical stock-take verification sessions with scan and discrepancy counts.

---

## 10. Permissions Matrix

| Permission            | Description                                                                  | Allowed Roles                                     |
| --------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------- |
| `asset.read`          | View asset catalog, transfer history, stock-takes, and calendar              | PRINCIPAL, HEADMASTER, ACCOUNTANT, TEACHER, STAFF |
| `asset.manage`        | Create/edit assets, transfer custody, run depreciation, manage verifications | PRINCIPAL, HEADMASTER, ACCOUNTANT                 |
| `asset.dispose`       | Approve asset disposal or write-off requests (maker-checker enforced)        | PRINCIPAL, HEADMASTER                             |
| `maintenance.request` | Submit maintenance requests for broken or damaged assets                     | TEACHER, STAFF, PRINCIPAL, HEADMASTER, ACCOUNTANT |
| `maintenance.manage`  | Assign technicians, update work order status, log costs, manage schedules    | PRINCIPAL, HEADMASTER, ACCOUNTANT, STAFF          |
| `booking.request`     | Reserve a classroom, lab, auditorium, or sports facility                     | TEACHER, STAFF, PRINCIPAL, HEADMASTER, ACCOUNTANT |
| `booking.approve`     | Approve or reject pending facility room reservations                         | PRINCIPAL, HEADMASTER                             |
