# Canteen Management Module (`backend/src/modules/canteen`)

## 1. Overview & Architecture

The Canteen Management module provides point-of-sale (POS) meal and snack purchasing, prepaid smart card (RFID/QR) wallet management, guardian-governed spending and allergen controls, offline-resilient sales reconciliation, and daily cash register balancing for schools, colleges, and madrasas.

Because school canteens handle daily financial transactions for minors, **financial integrity and minor safety are core invariants**:

- **Append-Only Wallet Ledger**: The wallet balance is never maintained as an editable field in `canteen_wallets`. Instead, the available balance is calculated strictly on the fly by aggregating `canteen_wallet_ledger.amount_minor_units`.
- **Database-Level Immutability**: A PostgreSQL trigger (`trg_canteen_wallet_ledger_append_only`) prevents any `UPDATE` or `DELETE` on the wallet ledger table.
- **Race Condition Prevention**: POS purchases atomically evaluate ledger balances inside a tenant-isolated transaction before appending debit records, preventing double-spend and overdrafts.
- **Parental Guardrails**: Guardians can configure daily spending caps and prohibit specific categories (e.g., junk food, sweets) or custom allergens (e.g., peanuts, shellfish, dairy). The POS automatically blocks prohibited items during checkout.
- **Offline Resilience**: Offline POS terminals can process sales locally within a bounded card balance limit. On network restoration, offline batches sync idempotently; any unexpected overdrafts are flagged for administrative reconciliation rather than dropped.
- **Integer Minor Units**: All monetary values are strictly stored as integer minor units (poisha).

```
+-----------------------------------------------------------------------------------+
|                        CANTEEN POS TERMINAL / HARDWARE                            |
|                                                                                   |
|  +--------------------+       +---------------------------------------------+     |
|  | Student RFID / QR  |       | Canteen Cashier POS Screen                  |     |
|  | Smart Card         |       | * Scans Card / Barcode                      |     |
|  +---------+----------+       | * Selects Menu Items                        |     |
|            |                  | * Enforces Allergen / Daily Limit Checks    |     |
|            | Tap / Scan       +----------------------+----------------------+     |
|            v                                         |                            |
|  +--------------------+                              | HTTPS Bearer JWT           |
|  | POS Card Reader    |                              | (canteen.sell)             |
|  +---------+----------+                              |                            |
|            +---------------------------------------->+                            |
|                                                      v                            |
+-----------------------------------------------------------------------------------+
|                        SMART CAMPUS BACKEND PLATFORM                              |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | backend/src/modules/canteen                                                 |  |
|  |                                                                             |  |
|  |  * CanteenMenuService: Items, categories, prices, allergen tags, active    |  |
|  |  * CanteenWalletService: RFID/QR cards, topup, guardian limits/allergens   |  |
|  |  * CanteenPosService: Atomic checkout, daily spending checks, refund log    |  |
|  |  * OfflineSyncService: Idempotent batch sync, bounded offline overdrafts   |  |
|  |  * CanteenRegisterService: Daily shift open/close, cash reconciliation      |  |
|  |  * CanteenPublicService: Topup integration for Payments & Finance modules   |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  PostgreSQL (Forced RLS on canteen_menu_items, canteen_wallets,                    |
|               canteen_wallet_ledger, canteen_sales, canteen_sale_items,           |
|               canteen_daily_registers; Trigger: Append-Only Ledger)              |
+-----------------------------------------------------------------------------------+
```

---

## 2. Wallet & Financial Governance

### 2.1 Append-Only Ledger Architecture

A student's prepaid card balance is represented by an append-only transaction ledger (`canteen_wallet_ledger`):

| Column               | Type       | Description                                                         |
| :------------------- | :--------- | :------------------------------------------------------------------ |
| `id`                 | `UUID`     | Primary Key                                                         |
| `tenant_id`          | `UUID`     | Tenant isolation ID                                                 |
| `wallet_id`          | `UUID`     | Reference to `canteen_wallets`                                      |
| `entry_type`         | `Enum`     | `TOPUP`, `PURCHASE`, `REFUND`, `ADJUSTMENT`                         |
| `amount_minor_units` | `BigInt`   | Positive for credit (top-up, refund), negative for debit (purchase) |
| `reference_type`     | `String`   | `SALE`, `PAYMENT_GATEWAY`, `MANUAL_CORRECTION`                      |
| `reference_id`       | `String`   | External payment ID or Sale ID                                      |
| `idempotency_key`    | `String`   | Unique key preventing duplicate postings                            |
| `notes`              | `String`   | Reason or audit memo                                                |
| `created_by`         | `UUID`     | User ID of staff or cashier                                         |
| `created_at`         | `DateTime` | UTC creation timestamp                                              |

```sql
-- Database Level Trigger: Zero Modifications or Deletions Allowed
CREATE OR REPLACE FUNCTION fn_prevent_canteen_wallet_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'canteen_wallet_ledger is append-only: UPDATE and DELETE statements are forbidden';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_canteen_wallet_ledger_append_only
BEFORE UPDATE OR DELETE ON canteen_wallet_ledger
FOR EACH ROW EXECUTE FUNCTION fn_prevent_canteen_wallet_ledger_mutation();
```

### 2.2 Balance Derivation & Atomic Deductions

1. **Balance Query**:
   ```sql
   SELECT COALESCE(SUM(amount_minor_units), 0) AS balance
   FROM canteen_wallet_ledger
   WHERE tenant_id = $1 AND wallet_id = $2;
   ```
2. **Atomic Purchase Checkout**:
   - Executes inside a transaction with `set_config('app.tenant_id', ...)` applied.
   - Computes current balance: if `current_balance < total_amount`, transaction aborts with `BadRequestException('Insufficient wallet balance')`.
   - Computes today's spending: if `spent_today + total_amount > daily_limit`, transaction aborts with `BadRequestException('Daily spending limit exceeded')`.
   - Appends a debit record `amount_minor_units = -total_amount` with `entry_type = PURCHASE`.

### 2.3 Guardian Controls (IDOR Protected)

Parents can access `/canteen/wallets/student/:studentId` to manage controls:

- **Daily Spending Limit**: Maximum poisha allowed to be spent per calendar day (UTC date in Asia/Dhaka).
- **Category Restrictions**: Blocks menu items by category (`FAST_FOOD`, `BEVERAGE`, `SNACK`, `BAKERY`, etc.).
- **Allergen Restrictions**: Comma-separated or array list of allergens (e.g., `["nuts", "dairy", "gluten"]`).
- **Authorization Check**: Guardians can only query or update limits for students where an active relationship exists in `StudentGuardian`. Any attempt to modify another student's wallet throws `ForbiddenException`.

---

## 3. Point of Sale (POS) & Offline Operations

### 3.1 POS Checkout Workflow

1. Cashier enters items or scans student card (`cardIdentifier`).
2. If payment method is `STUDENT_WALLET`:
   - System validates card status (`ACTIVE`).
   - Validates that no items in cart match `restrictedCategories` or `restrictedAllergens`.
   - Validates available balance and daily spending cap.
   - Generates `canteen_sales` record (`COMPLETED`) with items and ledger debit.
3. If payment method is `CASH`:
   - Requires an open daily register (`CanteenDailyRegister`).
   - Generates sales record directly.

### 3.2 Offline-Safe Sync & Conflict Resolution

In cases of campus Wi-Fi outages, POS terminals store sales locally in SQLite/IndexedDB:

- **Card Security & Offline Limit**: Cards can store a cryptographically signed counter or operate up to `offlineDailyLimitMinorUnits` (e.g., 200 BDT).
- **Sync Batch Ingestion**: When internet reconnects, POS posts `POST /canteen/pos/offline-sync`:
  - Request includes unique `offlineSyncId` per transaction.
  - Transactions already processed are skipped idempotently.
  - If a card was overdrawn offline (e.g., student purchased at two disconnected terminals simultaneously), the sale is recorded to maintain accurate inventory and financial accounting, but marked with `hasConflict: true` and `conflictNotes: 'Offline overdraft: ...'`.
  - Supervisors review and reconcile flagged sales via `/canteen/sales/conflicts`.

### 3.3 Refunds & Reversals

- Reversals require supervisor authorization (`canteen.manage`).
- Staff must provide a reason (`REFUND_REASON`).
- A compensating `REFUND` ledger record (`+refund_amount`) is appended to restore student balance.
- The original sale status transitions to `REFUNDED`.

---

## 4. Daily Register & Cash Reconciliation

To prevent cashier discrepancies:

1. **Open Register** (`POST /canteen/register/open`):
   - Cashier enters opening cash float (`openingCashMinorUnits`).
   - Terminal status set to `OPEN`.
2. **Sales Operations**:
   - System tracks all cash and wallet receipts during the shift.
3. **Close Register** (`POST /canteen/register/close`):
   - Cashier counts physical cash drawer and enters `closingCashMinorUnits`.
   - System calculates `expectedCashMinorUnits = opening + cash_sales - cash_refunds`.
   - Records `discrepancyMinorUnits = closing - expected`.
   - Shift closed with cashier signature/notes.

---

## 5. Security & Tenant Isolation

1. **Row Level Security**: Every canteen table (`canteen_menu_items`, `canteen_wallets`, `canteen_wallet_ledger`, `canteen_sales`, `canteen_sale_items`, `canteen_daily_registers`) enforces:
   ```sql
   ALTER TABLE canteen_wallets ENABLE ROW LEVEL SECURITY;
   ALTER TABLE canteen_wallets FORCE ROW LEVEL SECURITY;
   CREATE POLICY tenant_isolation_canteen_wallets ON canteen_wallets
     FOR ALL TO app_runtime
     USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
     WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
   ```
2. **Privilege Separation**: Table privileges granted exclusively to `app_runtime`.
3. **No Unsafe Raw Queries**: All operations strictly use `TenantDb` parameterized transactions.

---

## 6. Permissions & REST API Endpoints

### Permissions

- `canteen.sell` (aliases: `canteen.pos`, `canteen.read`): Cashier POS checkout, menu/sales read, offline sync, open/close register.
- `canteen.manage`: Menu item CRUD, wallet creation, refunds, supervisor ledger adjustments, dispute resolution.
- `wallet.topup`: Staff cash top-up or online payment webhooks.
- `wallet.limits`: Guardian and admin control over daily limits and allergens.
- `SUPER_ADMIN` and `OWNER` roles (or `*` wildcard permission) bypass individual granular flags after `tenantId` isolation.

### Endpoints

| Method   | Endpoint                                | Permission       | Description                                                                |
| :------- | :-------------------------------------- | :--------------- | :------------------------------------------------------------------------- |
| `GET`    | `/canteen/menu`                         | `canteen.sell`   | Paginated & searchable menu items (`q`, `category`, `limit<=100`)          |
| `POST`   | `/canteen/menu`                         | `canteen.manage` | Create menu item                                                           |
| `PUT`    | `/canteen/menu/:id`                     | `canteen.manage` | Update menu item details, availability, or price                           |
| `DELETE` | `/canteen/menu/:id`                     | `canteen.manage` | Deactivate menu item                                                       |
| `POST`   | `/canteen/wallets`                      | `canteen.manage` | Create student wallet or assign RFID/QR                                    |
| `GET`    | `/canteen/wallets/card/:cardIdentifier` | `canteen.sell`   | Card lookup at POS                                                         |
| `GET`    | `/canteen/wallets/student/:studentId`   | `wallet.limits`  | Student wallet summary (`walletId`, `id`, balances, limits)                |
| `PUT`    | `/canteen/wallets/:walletId/limits`     | `wallet.limits`  | Update daily spending & allergen restrictions                              |
| `POST`   | `/canteen/wallets/topup`                | `wallet.topup`   | Credit student wallet (cash/manual, idempotent)                            |
| `GET`    | `/canteen/sales`                        | `canteen.sell`   | Paginated & searchable POS sales receipts (`q`, `status`, `paymentMethod`) |
| `POST`   | `/canteen/sales`                        | `canteen.sell`   | Real-time POS checkout                                                     |
| `POST`   | `/canteen/sales/offline-sync`           | `canteen.sell`   | Bulk sync offline sales batches                                            |
| `POST`   | `/canteen/sales/refund`                 | `canteen.manage` | Process sale refund & ledger credit                                        |
| `GET`    | `/canteen/register/today`               | `canteen.sell`   | Today's daily shift register summary                                       |
| `POST`   | `/canteen/register/open`                | `canteen.sell`   | Open daily shift register                                                  |
| `POST`   | `/canteen/register/:id/close`           | `canteen.sell`   | Close daily shift register & reconcile cash                                |

> All controller responses pass through `serializeCanteenPayload` in [canteen-serializer.ts](file:///media/junayed/Data/Node%20Project/School_Management_System/backend/src/modules/canteen/canteen-serializer.ts) so Prisma `BigInt` minor-unit fields serialize cleanly to JSON without runtime crashes.

## 7. Frontend Architecture

The `/dashboard/canteen` screen is modularized into PeopleDesk-styled sharp-cornered components (`#2E7D32`, `#EDF7EE`, `rounded-none`, 100% SVG icons, English default with `bi(...)` Bangla toggle):

- [page.tsx](<file:///media/junayed/Data/Node%20Project/School_Management_System/frontend/src/app/(dashboard)/dashboard/canteen/page.tsx>) — Coordinator, RBAC `<Can>` gate, live API loaders, and tab router.
- [CanteenSummaryCards.tsx](<file:///media/junayed/Data/Node%20Project/School_Management_System/frontend/src/app/(dashboard)/dashboard/canteen/_components/CanteenSummaryCards.tsx>) — Live KPI cards (menu items, net revenue, cash/wallet sales, register status).
- [CanteenMenuTab.tsx](<file:///media/junayed/Data/Node%20Project/School_Management_System/frontend/src/app/(dashboard)/dashboard/canteen/_components/CanteenMenuTab.tsx>) — Menu item creation, search/category filters, availability toggle.
- [CanteenWalletsTab.tsx](<file:///media/junayed/Data/Node%20Project/School_Management_System/frontend/src/app/(dashboard)/dashboard/canteen/_components/CanteenWalletsTab.tsx>) — Student wallet inspection (`walletId`), top-up, and daily spending limit updates.
- [CanteenPosTab.tsx](<file:///media/junayed/Data/Node%20Project/School_Management_System/frontend/src/app/(dashboard)/dashboard/canteen/_components/CanteenPosTab.tsx>) — Quick POS checkout, searchable receipts ledger, and supervisor refunds.
- [CanteenRegisterTab.tsx](<file:///media/junayed/Data/Node%20Project/School_Management_System/frontend/src/app/(dashboard)/dashboard/canteen/_components/CanteenRegisterTab.tsx>) — Daily cash register opening/closing reconciliation.
