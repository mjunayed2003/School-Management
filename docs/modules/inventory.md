# Inventory Management Module (`backend/src/modules/inventory`)

## 1. Overview & Architecture

The Inventory Management module governs campus supplies, stationery, laboratory equipment, chemicals, uniform stocks, cleaning agents, and hardware assets across institutional warehouses and departmental stores.

Key architectural priorities:

- **Zero Negative Stock**: Concurrent store transactions atomically verify stock levels using conditional database updates, preventing race condition inventory depletion.
- **Two-Person Rule for Procurement**: Staff creating a purchase request are strictly forbidden from approving their own request.
- **Strict Tenant & Multi-Store Isolation**: All store rooms and stock items enforce composite keys `(tenant_id, id)` and `(tenant_id, store_id, item_id)`.
- **Complete Stock Audit Trail**: Every stock movement (stock-in, issue to department, transfer, damage, scrap, periodic count adjustment) generates an immutable transaction log.

```
+-----------------------------------------------------------------------------------+
|                        CENTRAL PROCUREMENT & WAREHOUSE                            |
|                                                                                   |
|  +--------------------+       +---------------------------------------------+     |
|  | Institutional      |       | Departmental Requisitions                   |     |
|  | Suppliers          |       | * Science Lab, IT Dept, Exam Cell           |     |
|  +---------+----------+       +----------------------+----------------------+     |
|            | Delivery                                | Requisition Request        |
|            v                                         v                            |
|  +-----------------------------------------------------------------------------+  |
|  | backend/src/modules/inventory                                               |  |
|  |                                                                             |  |
|  |  * InventoryCatalogService: Store registry, item master catalog, thresholds |  |
|  |  * InventorySupplierService: Supplier contracts, contact details, tax info  |  |
|  |  * InventoryPurchaseService: Purchase requests, approval workflow (2-person)|  |
|  |  * InventoryStockService: Atomic stock in/out, department issue, adjustment |  |
|  |  * InventoryPublicService: Public API for programmatic module consumption   |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  PostgreSQL (Forced RLS on inventory_stores, inventory_items,                      |
|               inventory_store_stocks, inventory_suppliers,                         |
|               inventory_purchase_requests, inventory_purchase_request_items,       |
|               inventory_stock_transactions)                                       |
+-----------------------------------------------------------------------------------+
```

---

## 2. Store Catalog & Item Master

### 2.1 Multi-Store Architecture

Institutions operate multiple physical storage facilities:

- Central Warehouse (Main Campus)
- Science & Physics Laboratory Store
- Chemistry Laboratory Chemical Vault
- Computer Lab Spares Storage
- Canteen Dry Goods Pantry
- Hostel Linen & Bedding Store

Stores are tenant-isolated (`inventory_stores`) with designated supervisors (`manager_user_id`).

### 2.2 Item Master & Low-Stock Alerts

Items (`inventory_items`) define product metadata:

- Unique SKU / Product Code
- Category (`ACADEMIC_SUPPLY`, `OFFICE_STATIONERY`, `LAB_EQUIPMENT`, `SPORTS_GEAR`, `UNIFORM`, `FACILITY_MAINTENANCE`, `FOOD_INGREDIENT`)
- Unit of Measure (`PCS`, `BOX`, `KG`, `LITER`, `PACKET`, `REAM`, `DOZEN`)
- Unit Cost in integer minor units (poisha)
- Reorder Threshold (`reorder_threshold`)

#### Real-Time Reorder Alerts

The system continuously monitors `quantity_on_hand` against `reorder_threshold`. The alert API (`GET /inventory/alerts/low-stock`) surfaces items requiring replenishment:

```json
[
  {
    "itemId": "4722da78-1a84-486a-bdca-1509a25b3034",
    "itemCode": "A4-PAPER",
    "name": "A4 Printing Paper (80 GSM)",
    "storeId": "6924e2be-fbb4-4cfd-b2a1-fa3632cfd52a",
    "storeName": "Central Warehouse",
    "quantityOnHand": 5,
    "reorderThreshold": 20,
    "deficit": 15
  }
]
```

---

## 3. Stock Transactions & Concurrency Invariants

### 3.1 Concurrency-Safe Conditional Decrement

When issuing stock to a department or writing off damaged goods, high-concurrency requests could drive inventory negative if not handled properly.

To eliminate race conditions without database table locks, the inventory service executes conditional atomic updates:

```typescript
const result = await tx.inventoryStoreStock.updateMany({
  where: {
    tenantId,
    storeId,
    itemId,
    quantityOnHand: { gte: quantity },
  },
  data: {
    quantityOnHand: { decrement: quantity },
  },
});

if (result.count === 0) {
  throw new BadRequestException('Insufficient inventory on hand for this item');
}
```

If multiple requests arrive simultaneously for the last remaining items, only requests that can be fully satisfied will modify a row; excess requests encounter `count === 0` and are cleanly rejected with an explicit HTTP 400 error.

### 3.2 Departmental Issues

Staff can requisition supplies for academic departments:

- Target Department Name (`SCIENCE`, `ADMINISTRATION`, `ACADEMIC`, etc.)
- Recipient Staff ID (`issuedToUserId`)
- Deducts stock from store atomically
- Emits transaction type `ISSUE_TO_DEPARTMENT`

### 3.3 Stock Adjustments & Audits

Periodic physical counts (e.g., end-of-quarter inventory audit) may uncover discrepancies:

- `StockAdjustmentDto`: `quantityDelta` (can be positive or negative) and `reason`.
- Negative adjustments verify that `quantityOnHand + delta >= 0`.
- Requires supervisory authorization (`inventory.approve`).
- Logged with `transaction_type = ADJUSTMENT`.

---

## 4. Procurement & Approval Governance

### 4.1 Purchase Requests

1. Storekeeper or department head creates a Purchase Request (`POST /inventory/purchases`):
   - Selected supplier (`supplierId`)
   - Ordered items with quantities and estimated unit costs
   - Total estimated amount (calculated server-side in poisha)
   - Status initialized to `PENDING`.

### 4.2 Two-Person Rule Enforcement

To eliminate procurement fraud and kickback risks:

- The user who creates the purchase request (`requestedByUserId`) **cannot** approve it.
- Approval requires permission `inventory.approve`.
- If `approver.id === purchaseRequest.requestedByUserId`, the system throws `ForbiddenException('Two-person rule violation: Requester cannot approve their own purchase request')`.
- Upon approval, status transitions to `APPROVED` with `approvedByUserId` and `approvedAt`.

---

## 5. Security & Tenant Isolation

1. **Row Level Security (RLS)**: Enforced on all 7 inventory tables:
   - `inventory_stores`
   - `inventory_items`
   - `inventory_store_stocks`
   - `inventory_suppliers`
   - `inventory_purchase_requests`
   - `inventory_purchase_request_items`
   - `inventory_stock_transactions`
2. **Composite Keys**: `inventory_store_stocks` uses primary key `(tenant_id, store_id, item_id)` ensuring cross-tenant inventory manipulation is impossible at the database engine level.
3. **No Unsafe Raw Queries**: Pure parameterized queries wrapped inside `TenantDb`.

---

## 6. Permissions & REST API Endpoints

### Permissions

- `inventory.read`: View stores, items, stock levels, and alert reports.
- `inventory.manage`: Create/edit stores, items, suppliers, stock-in, issue to department, and draft purchase requests.
- `inventory.approve`: Approve/reject purchase requests and authorize physical count adjustments.

### Endpoints

| Method | Endpoint                            | Permission          | Description                                           |
| :----- | :---------------------------------- | :------------------ | :---------------------------------------------------- |
| `GET`  | `/inventory/stores`                 | `inventory.read`    | Paginated search of campus stores (`q`)               |
| `POST` | `/inventory/stores`                 | `inventory.manage`  | Register new store                                    |
| `GET`  | `/inventory/items`                  | `inventory.read`    | Paginated item catalog with aggregated `currentStock` |
| `POST` | `/inventory/items`                  | `inventory.manage`  | Create new item master                                |
| `GET`  | `/inventory/items/alerts/low-stock` | `inventory.read`    | Real-time low stock replenishment report              |
| `GET`  | `/inventory/suppliers`              | `inventory.read`    | Paginated search of approved vendors (`q`)            |
| `POST` | `/inventory/suppliers`              | `inventory.manage`  | Register new supplier                                 |
| `GET`  | `/inventory/purchases`              | `inventory.read`    | Paginated list of purchase requisitions               |
| `POST` | `/inventory/purchases`              | `inventory.manage`  | Submit purchase requisition                           |
| `POST` | `/inventory/purchases/:id/approve`  | `inventory.approve` | Approve/reject purchase request (Two-Person Rule)     |
| `POST` | `/inventory/stock/in`               | `inventory.manage`  | Receive goods into warehouse store                    |
| `POST` | `/inventory/stock/out`              | `inventory.manage`  | Record non-negative stock consumption                 |
| `POST` | `/inventory/stock/issue`            | `inventory.manage`  | Issue supplies to academic/admin department           |
| `POST` | `/inventory/stock/adjust`           | `inventory.approve` | Authorize audit count discrepancy adjustment          |
| `GET`  | `/inventory/stock/transactions`     | `inventory.read`    | Paginated stock ledger transaction history            |

All HTTP responses pass through `serializeInventoryPayload` so Prisma `BigInt` minor-unit fields are JSON-safe and `InventoryItem` payloads expose computed `currentStock` totals.

---

## 7. Frontend Architecture (`frontend/src/app/(dashboard)/dashboard/inventory`)

- `page.tsx`: Container coordinating live inventory APIs, filters, notifications, and sharp PeopleDesk tabs (`#2E7D32`/`#EDF7EE`).
- `_components/types.ts`: Shared TypeScript interfaces, paginated helpers, stock aggregation, and BDT formatting.
- `_components/InventorySummaryCards.tsx`: Live KPI cards for stores, catalog items & units on hand, suppliers/pending requisitions, and low-stock alert counts.
- `_components/InventoryCatalogTab.tsx`: Store & item creation forms, active stores grid, and searchable items table displaying real `currentStock`.
- `_components/InventoryStockTab.tsx`: Stock IN, Stock OUT, and Audit Adjustment (`inventory.approve`) form + filterable stock ledger.
- `_components/InventoryProcurementTab.tsx`: Supplier registration, purchase requisition submission, two-person approval actions, and searchable vendor table.
- `_components/InventoryAlertsTab.tsx`: Real-time low-stock alerts displaying `totalQuantityOnHand` and per-store stock balances.
