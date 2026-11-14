# Multi-Tenant Database Architecture & Prisma Setup

## 1. Overview & Dual Connection URLs

The platform uses PostgreSQL with hand-reviewed migrations, transaction-level Row-Level Security (RLS), and least-privilege database roles.

To strictly enforce data isolation for educational institutions and minors:

- **`DIRECT_URL` (Migrations Only):** Direct connection string connecting as the database owner (`postgres`). Used strictly by the Prisma migration runner (`prisma migrate deploy`). It possesses DDL privileges to create/alter tables, functions, roles, and RLS policies.
- **`DATABASE_URL` (Runtime App & Workers):** Session pooler connection string connecting as `app_runtime` (or `app_jobs` for background queues). It has `NOBYPASSRLS`, cannot alter schemas, has no access to tables without explicit grants, and has all privileges revoked from `PUBLIC`.

```mermaid
flowchart TD
    subgraph Deployment["Migrations & Schema (Owner)"]
        MigrateCmd["pnpm db:migrate<br/>(Prisma CLI)"] -->|"DIRECT_URL (postgres role)"| PostgresDDL["PostgreSQL Engine<br/>(DDL, RLS Policies, Grants)"]
    end

    subgraph Runtime["Application Runtime (Unprivileged)"]
        NestApp["NestJS / Worker API"] -->|"DATABASE_URL (app_runtime)"| Pooler["Session Pooler"]
        Pooler --> TenantDb["TenantDb.runWithTenant(tenantId)"]
        TenantDb -->|"1. SET LOCAL app.tenant_id = ...<br/>2. Execute Query"| PostgresRLS["PostgreSQL RLS Engine<br/>(NOBYPASSRLS Enforced)"]
    end
```

---

## 2. Least-Privilege Database Roles

The initial migration establishes two non-superuser application roles:

1. **`app_runtime`:** For web and API queries.
2. **`app_jobs`:** For asynchronous worker processes and queues.

```sql
CREATE ROLE app_runtime WITH
  LOGIN
  NOSUPERUSER
  NOBYPASSRLS
  NOCREATEDB
  NOCREATEROLE;
```

### Password Bootstrap

Passwords for `app_runtime` and `app_jobs` are never hardcoded in migrations or git. In production, they are configured during automated database provisioning or via session configuration:

```sql
ALTER ROLE app_runtime WITH PASSWORD 'secure_random_production_password';
```

---

## 3. Schema Revocations & Default Privileges

By default in PostgreSQL, the `PUBLIC` pseudo-role has access to the `public` schema. The migration revokes this:

```sql
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;

-- Revoke from Supabase auto-created API roles if present
REVOKE ALL ON SCHEMA public FROM anon, authenticated;

-- Explicitly grant only DML to app_runtime
GRANT USAGE ON SCHEMA public TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_runtime, app_jobs;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_runtime, app_jobs;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_runtime, app_jobs;
```

---

## 4. Multi-Tenancy Invariants

Every tenant-owned table in the platform enforces four non-negotiable database rules:

1. **`tenant_id NOT NULL`:** UUID column referencing `tenants(id)`.
2. **RLS Enabled & Forced:**
   ```sql
   ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
   ALTER TABLE "users" FORCE ROW LEVEL SECURITY;
   ```
   _Note: `FORCE ROW LEVEL SECURITY` ensures that even table owners or internal queries cannot accidentally bypass policies._
3. **Fail-Closed Isolation Policy:**
   ```sql
   CREATE POLICY "users_tenant_isolation_policy" ON "users"
     FOR ALL
     USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
     WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
   ```
   If `app.tenant_id` is missing or empty, `NULLIF` produces `NULL`. In SQL, `tenant_id = NULL` evaluates to `UNKNOWN` (false), returning 0 rows.
4. **Composite Foreign Keys:**
   Composite unique constraints `(tenant_id, id)` and composite foreign keys `(tenant_id, parent_id) REFERENCES parent(tenant_id, id)` guarantee that cross-tenant relationships are structurally impossible at the relational level.
5. **Tenant-First Indexes:**
   Every composite index begins with `tenant_id`.

---

## 5. Checklist: How to Add a New Tenant-Owned Table Safely

When introducing a new domain model to `backend/prisma/schema.prisma`:

- [ ] **1. Schema Definition:**
  - [ ] Include `id String @default(dbgenerated("gen_random_uuid()")) @db.Uuid`.
  - [ ] Include `tenantId String @map("tenant_id") @db.Uuid`.
  - [ ] Include audit timestamps (`createdAt`, `updatedAt`) and actors (`createdBy`, `updatedBy`).
  - [ ] Add `@@id([id])`.
  - [ ] Add `@@unique([tenantId, id])`.
  - [ ] Define composite foreign keys to related tenant models:
    ```prisma
    @@relation(fields: [tenantId, studentId], references: [tenantId, id], onDelete: Cascade)
    ```
  - [ ] Ensure all custom indexes start with `tenantId`:
    ```prisma
    @@index([tenantId, ...])
    ```
- [ ] **2. Migration Generation:**
  - [ ] Run `pnpm db:migrate:dev` to create a blank migration SQL file (`--create-only`).
- [ ] **3. Hand-Edit Migration SQL:**
  - [ ] Add `ALTER TABLE "<new_table>" ENABLE ROW LEVEL SECURITY;`.
  - [ ] Add `ALTER TABLE "<new_table>" FORCE ROW LEVEL SECURITY;`.
  - [ ] Add the tenant policy:
    ```sql
    CREATE POLICY "<new_table>_tenant_isolation_policy" ON "<new_table>"
      FOR ALL
      USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
      WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
    ```
  - [ ] Grant DML permissions to `app_runtime` and `app_jobs`:
    ```sql
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "<new_table>" TO app_runtime, app_jobs;
    ```
- [ ] **4. Verification & Testing:**
  - [ ] Run `pnpm run verify:rls` to verify that the scanner confirms RLS enabled and forced.
  - [ ] Write a negative unit test attempting cross-tenant access to verify 0 rows returned.
