# ADR 0002: Shared Database with Row-Level Security vs Schema-per-Tenant

- **Status:** Accepted
- **Date:** 2026-11-15
- **Author:** System Architecture Team

---

## 1. Context and Problem Statement

A fundamental architectural choice for a multi-tenant SaaS platform is the data partitioning and tenant isolation model. The Smart Campus Management Platform is designed to support 500+ educational institutions in Bangladesh, ranging from small rural kindergartens with 150 students to elite intermediate colleges with 6,000+ students, encompassing 500,000 total students.

The data tier must satisfy:

- Complete, tamper-proof data isolation between competing institutions (preventing cross-tenant data leaks and IDOR vulnerabilities).
- High operational maintainability for schema migrations across 500+ tenants.
- Efficient hardware resource and database connection pool utilization.
- Flexibility to support future dedicated hosting for enterprise/premium institutional groups.
- Compatibility with PostgreSQL connection pooling utilities (PgBouncer).

---

## 2. Considered Options

### Option 1: Database-per-Tenant

- _Description:_ Provision an isolated physical or logical PostgreSQL database for each customer tenant.
- _Pros:_
  - Maximum physical data isolation; near-zero risk of cross-tenant leakage.
  - Individual backup and restore capabilities per institution.
  - Easy hardware scaling and relocation for specific large clients.
- _Cons:_
  - Prohibitive operational overhead: running schema migrations requires connecting to and executing DDL across 500 distinct databases sequentially or in parallel.
  - Excessive hardware idle overhead: dozens of smaller schools would consume dedicated database resources and connection slots.
  - Connection pool exhaustion: each database requires its own connection pool, overwhelming server memory.

### Option 2: Schema-per-Tenant (Isolated PostgreSQL Schemas)

- _Description:_ Single PostgreSQL database instance with a separate schema (namespace) created for each tenant (e.g., `tenant_scholars`, `tenant_ideal`). Queries dynamically set `search_path`.
- _Pros:_
  - Logical isolation at the database dictionary level.
  - Cleaner data separation than a shared table.
- _Cons:_
  - Migration nightmare: PostgreSQL schema migrations must iterate through 500+ schemas. A failed migration midway leaves the database in an inconsistent state across tenants.
  - Catalog bloat: PostgreSQL internal catalog tables (`pg_class`, `pg_attribute`) swell to hundreds of thousands of entries, degrading query planner and optimizer performance.
  - Connection pooling friction: PgBouncer transaction-level pooling resets or conflicts with session-level `search_path` commands.

### Option 3: Shared Database with Shared Tables and Row-Level Security (Selected)

- _Description:_ Single unified database schema where every tenant-owned table contains a non-nullable `tenant_id UUID` column. PostgreSQL Row-Level Security (RLS) is enabled and forced (`FORCE ROW LEVEL SECURITY`) on all tables, filtering records automatically based on `current_setting('app.current_tenant_id')`.
- _Pros:_
  - Efficient resource utilization: 500 tenants share a unified connection pool via PgBouncer.
  - Instant schema migrations: a single DDL migration script upgrades all 500 tenants atomically in a single transaction.
  - Native engine-level security: PostgreSQL RLS enforces tenant isolation at the kernel level; even if an application developer forgets a `WHERE tenant_id = ...` clause, the database engine guarantees that unauthorized rows are neither visible nor mutable.
  - Simplified cross-tenant aggregation for platform billing and government reporting.
  - Clean path for dedicated databases: a routing abstraction layer can route high-tier enterprise tenants to a dedicated database when requested.
- _Cons:_
  - Inadvertent table scans if indexes do not incorporate `tenant_id` as the leading or key index column.
  - Backup/restore of a single tenant's data requires selective dump/restore rather than point-in-time database snapshot restores.

---

## 3. Decision Outcome

**Chosen Option:** **Option 3: Shared Database with Shared Tables and PostgreSQL Row-Level Security (RLS)**.

We choose a pooled multi-tenancy model backed by PostgreSQL RLS. Every tenant-owned table will include `tenant_id UUID NOT NULL` and enforce an RLS policy checking `current_setting('app.current_tenant_id', true)::uuid`.

An application-level tenant connection resolver will maintain a routing table in Redis to allow routing designated enterprise tenants to dedicated databases if contracted in the future.

---

## 4. Consequences and Mitigations

### Positive Consequences

- **Simplicity of Schema Evolution:** Migrations execute in seconds across the entire multi-tenant fleet using standard migration tools.
- **Cost Efficiency:** Dramatically lower hosting costs, allowing competitive pricing for rural Bangladeshi schools and madrasas.
- **Security Assurances:** The database engine acts as a second defense line behind the application layer, permanently eliminating IDOR and cross-tenant data leak risks.

### Negative Consequences & Mitigations

- **Single Tenant Point-in-Time Restore:**
  - _Mitigation:_ In addition to daily full database cluster backups and continuous WAL archiving, an automated scheduled worker generates logical tenant-specific SQL dumps (`COPY (SELECT * FROM ... WHERE tenant_id = ...)`) nightly into encrypted object storage.
- **Query Performance & Index Sizing:**
  - _Mitigation:_ Composite indexes on high-volume tables (e.g., `daily_attendance`, `student_mark_entries`) always lead with `tenant_id` (e.g., `CREATE INDEX idx_att_tenant_date ON daily_attendance(tenant_id, date)`). Large tables are partitioned by range or hash.

---

## 5. Explicit Assumptions

1. The underlying database engine is PostgreSQL 15 or higher, which contains robust, production-tested Row-Level Security optimizations.
2. The application database user (`app_user`) does not have the `SUPERUSER` or `BYPASSRLS` attributes, ensuring that RLS policies can never be bypassed during application queries.
3. Every database query checks out a connection and sets the session configuration `app.current_tenant_id` within a transaction boundary before executing any DML statements.
