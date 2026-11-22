-- Migration: 20261119060000_canteen_and_inventory
-- Description: Canteen and Inventory module tables with Forced Row Level Security, Append-Only Ledger trigger, and app_runtime grants.

-- 1. Create Enums
CREATE TYPE "CanteenItemCategory" AS ENUM ('SNACK', 'MEAL', 'BEVERAGE', 'BAKERY', 'FRUIT', 'DESSERT', 'OTHER');
CREATE TYPE "CanteenWalletStatus" AS ENUM ('ACTIVE', 'FROZEN', 'SUSPENDED');
CREATE TYPE "CanteenLedgerEntryType" AS ENUM ('TOPUP', 'PURCHASE', 'REFUND', 'ADJUSTMENT', 'REVERSAL');
CREATE TYPE "CanteenPaymentMethod" AS ENUM ('WALLET_RFID', 'WALLET_QR', 'CASH', 'MIXED');
CREATE TYPE "CanteenSaleStatus" AS ENUM ('COMPLETED', 'REFUNDED', 'VOIDED');
CREATE TYPE "CanteenRegisterStatus" AS ENUM ('OPEN', 'CLOSED');

CREATE TYPE "InventoryItemCategory" AS ENUM ('OFFICE_SUPPLIES', 'SCIENCE_LAB', 'SPORTS', 'CANTEEN_RAW', 'MAINTENANCE', 'UNIFORM', 'OTHER');
CREATE TYPE "InventoryPurchaseStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'ORDERED', 'RECEIVED');
CREATE TYPE "InventoryTransactionType" AS ENUM ('STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT', 'ISSUE_DEPARTMENT', 'CANTEEN_CONSUMPTION');

-- 2. Create Tables

-- 206. Inventory Stores
CREATE TABLE "inventory_stores" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "location" VARCHAR(200),
    "manager_user_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_stores_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "inventory_stores_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "inventory_stores_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "inventory_stores_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 207. Inventory Catalog Items
CREATE TABLE "inventory_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "sku" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "category" "InventoryItemCategory" NOT NULL DEFAULT 'OFFICE_SUPPLIES',
    "unit" VARCHAR(30) NOT NULL,
    "unit_cost_minor_units" BIGINT NOT NULL DEFAULT 0,
    "reorder_threshold" INTEGER NOT NULL DEFAULT 10,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "inventory_items_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "inventory_items_tenant_id_sku_key" UNIQUE ("tenant_id", "sku"),
    CONSTRAINT "inventory_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 208. Inventory Store Stocks
CREATE TABLE "inventory_store_stocks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "store_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "quantity_on_hand" INTEGER NOT NULL DEFAULT 0,
    "reserved_quantity" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_store_stocks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "inventory_store_stocks_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "inventory_store_stocks_tenant_id_store_id_item_id_key" UNIQUE ("tenant_id", "store_id", "item_id"),
    CONSTRAINT "inventory_store_stocks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventory_store_stocks_tenant_id_store_id_fkey" FOREIGN KEY ("tenant_id", "store_id") REFERENCES "inventory_stores"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventory_store_stocks_tenant_id_item_id_fkey" FOREIGN KEY ("tenant_id", "item_id") REFERENCES "inventory_items"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 209. Inventory Suppliers
CREATE TABLE "inventory_suppliers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "contact_person" VARCHAR(150),
    "phone" VARCHAR(30) NOT NULL,
    "email" VARCHAR(100),
    "address" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_suppliers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "inventory_suppliers_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "inventory_suppliers_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "inventory_suppliers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 210. Inventory Purchase Requests
CREATE TABLE "inventory_purchase_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "request_number" VARCHAR(50) NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "department_id" UUID,
    "supplier_id" UUID,
    "status" "InventoryPurchaseStatus" NOT NULL DEFAULT 'DRAFT',
    "total_estimated_cost_minor_units" BIGINT NOT NULL DEFAULT 0,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_purchase_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "inventory_purchase_requests_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "inventory_purchase_requests_tenant_id_request_number_key" UNIQUE ("tenant_id", "request_number"),
    CONSTRAINT "inventory_purchase_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventory_purchase_requests_tenant_id_supplier_id_fkey" FOREIGN KEY ("tenant_id", "supplier_id") REFERENCES "inventory_suppliers"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- 211. Inventory Purchase Request Items
CREATE TABLE "inventory_purchase_request_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "purchase_request_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "estimated_unit_cost_minor_units" BIGINT NOT NULL DEFAULT 0,
    "total_cost_minor_units" BIGINT NOT NULL DEFAULT 0,
    "received_quantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "inventory_purchase_request_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "inventory_purchase_request_items_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "inventory_purchase_request_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventory_purchase_request_items_tenant_id_purchase_request_id_fkey" FOREIGN KEY ("tenant_id", "purchase_request_id") REFERENCES "inventory_purchase_requests"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventory_purchase_request_items_tenant_id_item_id_fkey" FOREIGN KEY ("tenant_id", "item_id") REFERENCES "inventory_items"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 212. Inventory Stock Transactions
CREATE TABLE "inventory_stock_transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "store_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "type" "InventoryTransactionType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "unit_cost_minor_units" BIGINT NOT NULL DEFAULT 0,
    "department_id" UUID,
    "recipient_name" VARCHAR(150),
    "reason" TEXT NOT NULL,
    "requires_approval" BOOLEAN NOT NULL DEFAULT false,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "performed_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_stock_transactions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "inventory_stock_transactions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "inventory_stock_transactions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventory_stock_transactions_tenant_id_store_id_fkey" FOREIGN KEY ("tenant_id", "store_id") REFERENCES "inventory_stores"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "inventory_stock_transactions_tenant_id_item_id_fkey" FOREIGN KEY ("tenant_id", "item_id") REFERENCES "inventory_items"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "inventory_stock_transactions_tenant_id_store_id_item_id_created_at_idx" ON "inventory_stock_transactions"("tenant_id", "store_id", "item_id", "created_at");

-- 200. Canteen Menu Items
CREATE TABLE "canteen_menu_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "category" "CanteenItemCategory" NOT NULL DEFAULT 'SNACK',
    "price_minor_units" BIGINT NOT NULL,
    "cost_minor_units" BIGINT NOT NULL DEFAULT 0,
    "allergens" JSONB,
    "is_vegetarian" BOOLEAN NOT NULL DEFAULT false,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "inventory_item_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "canteen_menu_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "canteen_menu_items_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "canteen_menu_items_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "canteen_menu_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "canteen_menu_items_tenant_id_inventory_item_id_fkey" FOREIGN KEY ("tenant_id", "inventory_item_id") REFERENCES "inventory_items"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- 201. Canteen Student Prepaid Wallets
CREATE TABLE "canteen_wallets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "card_uid_hash" VARCHAR(64),
    "qr_code_token" VARCHAR(128),
    "status" "CanteenWalletStatus" NOT NULL DEFAULT 'ACTIVE',
    "daily_spending_limit_minor_units" BIGINT,
    "offline_daily_limit_minor_units" BIGINT NOT NULL DEFAULT 20000,
    "restricted_item_categories" JSONB,
    "restricted_allergens" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "canteen_wallets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "canteen_wallets_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "canteen_wallets_tenant_id_student_id_key" UNIQUE ("tenant_id", "student_id"),
    CONSTRAINT "canteen_wallets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "canteen_wallets_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 202. Canteen Wallet Append-Only Ledger
CREATE TABLE "canteen_wallet_ledger" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "wallet_id" UUID NOT NULL,
    "entry_type" "CanteenLedgerEntryType" NOT NULL,
    "amount_minor_units" BIGINT NOT NULL,
    "balance_after_minor_units" BIGINT NOT NULL,
    "reference_id" VARCHAR(100),
    "idempotency_key" VARCHAR(128),
    "reason" TEXT,
    "authorized_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "canteen_wallet_ledger_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "canteen_wallet_ledger_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "canteen_wallet_ledger_tenant_id_wallet_id_idempotency_key_key" UNIQUE ("tenant_id", "wallet_id", "idempotency_key"),
    CONSTRAINT "canteen_wallet_ledger_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "canteen_wallet_ledger_tenant_id_wallet_id_fkey" FOREIGN KEY ("tenant_id", "wallet_id") REFERENCES "canteen_wallets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "canteen_wallet_ledger_tenant_id_wallet_id_created_at_idx" ON "canteen_wallet_ledger"("tenant_id", "wallet_id", "created_at");

-- 205. Canteen Daily Registers (Cash Closing)
CREATE TABLE "canteen_daily_registers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "register_date" DATE NOT NULL,
    "opened_by_id" UUID NOT NULL,
    "closed_by_id" UUID,
    "opening_cash_minor_units" BIGINT NOT NULL DEFAULT 0,
    "closing_cash_actual_minor_units" BIGINT,
    "total_sales_count" INTEGER NOT NULL DEFAULT 0,
    "total_cash_sales_minor_units" BIGINT NOT NULL DEFAULT 0,
    "total_wallet_sales_minor_units" BIGINT NOT NULL DEFAULT 0,
    "total_refunds_minor_units" BIGINT NOT NULL DEFAULT 0,
    "net_revenue_minor_units" BIGINT NOT NULL DEFAULT 0,
    "cash_discrepancy_minor_units" BIGINT,
    "status" "CanteenRegisterStatus" NOT NULL DEFAULT 'OPEN',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "canteen_daily_registers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "canteen_daily_registers_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "canteen_daily_registers_tenant_id_register_date_key" UNIQUE ("tenant_id", "register_date"),
    CONSTRAINT "canteen_daily_registers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 203. Canteen POS Sales
CREATE TABLE "canteen_sales" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "receipt_number" VARCHAR(50) NOT NULL,
    "wallet_id" UUID,
    "student_id" UUID,
    "cashier_user_id" UUID NOT NULL,
    "payment_method" "CanteenPaymentMethod" NOT NULL DEFAULT 'CASH',
    "subtotal_minor_units" BIGINT NOT NULL,
    "discount_minor_units" BIGINT NOT NULL DEFAULT 0,
    "total_amount_minor_units" BIGINT NOT NULL,
    "status" "CanteenSaleStatus" NOT NULL DEFAULT 'COMPLETED',
    "is_offline_sync" BOOLEAN NOT NULL DEFAULT false,
    "offline_sync_id" VARCHAR(100),
    "offline_synced_at" TIMESTAMPTZ(6),
    "has_conflict" BOOLEAN NOT NULL DEFAULT false,
    "conflict_notes" TEXT,
    "refund_reason" TEXT,
    "refunded_by_id" UUID,
    "refunded_at" TIMESTAMPTZ(6),
    "daily_register_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "canteen_sales_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "canteen_sales_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "canteen_sales_tenant_id_receipt_number_key" UNIQUE ("tenant_id", "receipt_number"),
    CONSTRAINT "canteen_sales_tenant_id_offline_sync_id_key" UNIQUE ("tenant_id", "offline_sync_id"),
    CONSTRAINT "canteen_sales_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "canteen_sales_tenant_id_wallet_id_fkey" FOREIGN KEY ("tenant_id", "wallet_id") REFERENCES "canteen_wallets"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "canteen_sales_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "canteen_sales_tenant_id_daily_register_id_fkey" FOREIGN KEY ("tenant_id", "daily_register_id") REFERENCES "canteen_daily_registers"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "canteen_sales_tenant_id_wallet_id_created_at_idx" ON "canteen_sales"("tenant_id", "wallet_id", "created_at");

-- 204. Canteen Sale Line Items
CREATE TABLE "canteen_sale_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "sale_id" UUID NOT NULL,
    "menu_item_id" UUID NOT NULL,
    "item_name" VARCHAR(150) NOT NULL,
    "unit_price_minor_units" BIGINT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "total_price_minor_units" BIGINT NOT NULL,

    CONSTRAINT "canteen_sale_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "canteen_sale_items_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "canteen_sale_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "canteen_sale_items_tenant_id_sale_id_fkey" FOREIGN KEY ("tenant_id", "sale_id") REFERENCES "canteen_sales"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "canteen_sale_items_tenant_id_menu_item_id_fkey" FOREIGN KEY ("tenant_id", "menu_item_id") REFERENCES "canteen_menu_items"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- ============================================================================
-- 3. Append-Only Trigger on Canteen Wallet Ledger (Database Invariant)
-- ============================================================================

CREATE OR REPLACE FUNCTION prevent_canteen_wallet_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'canteen_wallet_ledger is append-only: UPDATE and DELETE operations are strictly forbidden.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_canteen_wallet_ledger_append_only
BEFORE UPDATE OR DELETE ON "canteen_wallet_ledger"
FOR EACH ROW
EXECUTE FUNCTION prevent_canteen_wallet_ledger_mutation();

-- ============================================================================
-- 4. Row-Level Security (RLS) Enablement & Policies
-- ============================================================================

ALTER TABLE "inventory_stores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_stores" FORCE ROW LEVEL SECURITY;
CREATE POLICY "inventory_stores_tenant_isolation" ON "inventory_stores"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "inventory_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "inventory_items_tenant_isolation" ON "inventory_items"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "inventory_store_stocks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_store_stocks" FORCE ROW LEVEL SECURITY;
CREATE POLICY "inventory_store_stocks_tenant_isolation" ON "inventory_store_stocks"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "inventory_suppliers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_suppliers" FORCE ROW LEVEL SECURITY;
CREATE POLICY "inventory_suppliers_tenant_isolation" ON "inventory_suppliers"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "inventory_purchase_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_purchase_requests" FORCE ROW LEVEL SECURITY;
CREATE POLICY "inventory_purchase_requests_tenant_isolation" ON "inventory_purchase_requests"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "inventory_purchase_request_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_purchase_request_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "inventory_purchase_request_items_tenant_isolation" ON "inventory_purchase_request_items"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "inventory_stock_transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_stock_transactions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "inventory_stock_transactions_tenant_isolation" ON "inventory_stock_transactions"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "canteen_menu_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "canteen_menu_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "canteen_menu_items_tenant_isolation" ON "canteen_menu_items"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "canteen_wallets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "canteen_wallets" FORCE ROW LEVEL SECURITY;
CREATE POLICY "canteen_wallets_tenant_isolation" ON "canteen_wallets"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "canteen_wallet_ledger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "canteen_wallet_ledger" FORCE ROW LEVEL SECURITY;
CREATE POLICY "canteen_wallet_ledger_tenant_isolation" ON "canteen_wallet_ledger"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "canteen_sales" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "canteen_sales" FORCE ROW LEVEL SECURITY;
CREATE POLICY "canteen_sales_tenant_isolation" ON "canteen_sales"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "canteen_sale_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "canteen_sale_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "canteen_sale_items_tenant_isolation" ON "canteen_sale_items"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "canteen_daily_registers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "canteen_daily_registers" FORCE ROW LEVEL SECURITY;
CREATE POLICY "canteen_daily_registers_tenant_isolation" ON "canteen_daily_registers"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- 5. Grants to app_runtime role
-- ============================================================================

GRANT ALL ON TABLE "inventory_stores" TO app_runtime;
GRANT ALL ON TABLE "inventory_items" TO app_runtime;
GRANT ALL ON TABLE "inventory_store_stocks" TO app_runtime;
GRANT ALL ON TABLE "inventory_suppliers" TO app_runtime;
GRANT ALL ON TABLE "inventory_purchase_requests" TO app_runtime;
GRANT ALL ON TABLE "inventory_purchase_request_items" TO app_runtime;
GRANT ALL ON TABLE "inventory_stock_transactions" TO app_runtime;
GRANT ALL ON TABLE "canteen_menu_items" TO app_runtime;
GRANT ALL ON TABLE "canteen_wallets" TO app_runtime;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "canteen_wallet_ledger" FROM app_runtime, app_jobs, PUBLIC;
GRANT SELECT, INSERT ON TABLE "canteen_wallet_ledger" TO app_runtime, app_jobs;
GRANT ALL ON TABLE "canteen_sales" TO app_runtime;
GRANT ALL ON TABLE "canteen_sale_items" TO app_runtime;
GRANT ALL ON TABLE "canteen_daily_registers" TO app_runtime;
