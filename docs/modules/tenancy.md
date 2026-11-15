# Multi-Tenancy Architecture & Tenant Context

## 1. Overview & Core Tenets

The **Smart Campus Management Platform** isolates data across Bangladeshi educational institutions (schools, madrasas, colleges, polytechnics, KGs) at the PostgreSQL database engine layer. Because the platform stores sensitive records of minors, tenant isolation is not left to application `WHERE` clauses.

### Core Security Invariants:

1. **Single Entry Point (`TenantDbService`):** Raw `PrismaClient` is instantiated and kept strictly private inside `backend/src/core/database`. It is never exported, and ESLint architecture rules prevent importing `PrismaClient` anywhere else in the application.
2. **Transaction-Local Context:** Every database operation runs inside an interactive transaction whose very first statement is a parameterized `SELECT set_config('app.tenant_id', $1, true)`. The `true` parameter (`is_local`) guarantees that the setting is discarded immediately upon transaction commit or rollback, preventing leakage across pooled connections.
3. **Fail-Closed RLS:** If `app.tenant_id` is missing or empty, all tenant-owned tables return 0 rows and all inserts fail.
4. **Token-Only Authority:** `tenant_id` is strictly derived from the verified JWT principal. Client input in request bodies, query strings, or headers cannot override or specify a tenant.
5. **Structural Isolation:** Composite unique constraints `(tenant_id, id)` and composite foreign keys `(tenant_id, ref_id) REFERENCES parent(tenant_id, id)` ensure that cross-tenant foreign key links fail at the database level.

---

## 2. Request & Context Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Client as HTTP Client / User
    participant Guard as TenantAuthGuard
    participant Context as AsyncLocalStorage
    participant App as Application Service
    participant TenantDb as TenantDbService
    participant Postgres as PostgreSQL (app_runtime)

    Client->>Guard: Request with Bearer JWT (and potential spoofed body)
    Note over Guard: Extracts token.tenantId (UUID validation)<br/>Rejects any conflicting body/query/header tenant_id (403)
    Guard->>Context: Stores { tenantId, userId, requestId }
    Guard->>App: Proceed to Controller / Service
    App->>TenantDb: TenantDb.run(ctx, operation)
    TenantDb->>Postgres: BEGIN TRANSACTION
    TenantDb->>Postgres: SELECT set_config('app.tenant_id', $1, true)
    TenantDb->>Postgres: Execute query within RLS scope
    Postgres-->>TenantDb: Tenant-isolated rows
    TenantDb->>Postgres: COMMIT (settings automatically discarded)
    TenantDb-->>App: Result
    App-->>Client: HTTP 200 OK Response
```

---

## 3. Pre-Login Host Resolution (`TenantResolverService`)

For public login pages and school branding prior to authentication:

- Host headers (e.g. `dhaka-ideal.smartcampus.edu.bd`) are parsed against a strict allowlist of base domains (`smartcampus.edu.bd`, `localhost`, `127.0.0.1`).
- Requests from unlisted domains are immediately rejected.
- Valid hosts resolve public metadata only (`name`, `slug`, `type`, `status`) via the platform context.
- **Security Boundary:** Pre-login host resolution grants **zero** query access or authentication tokens. All protected routes require a verified authenticated principal.

---

## 4. Background Job Tenancy (`TenantJobWrapper`)

Background queue workers (e.g. BullMQ) enforce the same database isolation:

- Every job payload must carry a valid `tenantId` UUID.
- If a job payload lacks `tenantId` or contains an invalid UUID, `executeTenantJob` immediately aborts and throws `DeadLetterJobError`, preventing untracked job execution and routing the payload to the dead-letter queue.
- Jobs run through `TenantDb.run({ tenantId, requestId: job.id }, handler)`.

---

## 5. Audited Platform Tasks (`runPlatform`)

Certain platform-level maintenance routines (nightly billing sweeps, platform health checks) require cross-tenant operations:

- Must use `TenantDb.runPlatform({ reason, actorId }, operation)`.
- Explicitly sets `app.tenant_id = ''`, ensuring tenant-owned tables cannot be accidentally queried without an explicit tenant scope.
- Automatically records a structured audit warning with the specified reason and actor ID.

---

## 6. Verification & Test Matrix

| Security Test Case                    | Invariant Verified                                                                            | Status |
| :------------------------------------ | :-------------------------------------------------------------------------------------------- | :----- |
| **Cross-Tenant SELECT/UPDATE/DELETE** | Tenant A cannot read, modify, or delete Tenant B rows even with the exact UUID.               | Passed |
| **Cross-Tenant INSERT**               | Tenant A cannot insert a row carrying Tenant B's `tenant_id` (RLS `WITH CHECK` failure).      | Passed |
| **Tenant ID Mutation**                | Attempting to update `tenant_id` to another tenant fails RLS `WITH CHECK`.                    | Passed |
| **Missing Context**                   | Missing or empty `app.tenant_id` yields 0 rows and fails all inserts.                         | Passed |
| **Client Override Protection**        | Spoofed `tenant_id` in body, query, or `X-Tenant-Id` header is rejected with 403 Forbidden.   | Passed |
| **Composite Foreign Keys**            | Creating a relation linking Tenant A's record to Tenant B's parent fails at DB level.         | Passed |
| **Rollback Context Clearing**         | Rolled-back transactions leave zero tenant context in connection pool.                        | Passed |
| **200 Concurrent Requests**           | 200 mixed-tenant requests across a small 5-connection pool exhibit zero cross-tenant leakage. | Passed |
| **Role Least Privilege**              | `app_runtime` cannot alter tables, disable RLS, or create roles.                              | Passed |
| **Supabase Role Revocation**          | `anon` and `authenticated` roles have 0 access to application tables.                         | Passed |
| **Queue Dead-Lettering**              | Background jobs lacking `tenantId` fail immediately to dead-letter queue.                     | Passed |
| **Bad Subdomains Rejected**           | Reserved words, non-RFC 1035 labels, and consecutive hyphens are rejected.                    | Passed |
| **Feature Flag Enforcement**          | Disabled feature blocked with 403 Forbidden even with a valid authenticated token.            | Passed |

---

## 7. Tenant Entity & Subdomain Registration

The `Tenant` entity encapsulates the institutional profile:

- `name_bn`: Institution name in Bengali script (e.g., `'মিরপুর কমার্স কলেজ'`).
- `name_en`: Official institution name in English script.
- `institution_type`: Institutional model configuration (`KG`, `SCHOOL`, `MADRASA`, `COLLEGE`, `POLYTECHNIC`).
- `subdomain`: Unique DNS subdomain label (RFC 1035).
- `plan`: Active tier (`BASIC`, `STANDARD`, `PREMIUM`).
- `status`: Institutional lifecycle state (`ACTIVE`, `SUSPENDED`, `PENDING`).

### Subdomain Validation Rules:

- Length: 3 to 63 characters.
- Characters: Lowercase alphanumeric and hyphens only (`^[a-z0-9-]+$`).
- Disallowed: Cannot begin or end with a hyphen, and cannot contain consecutive hyphens (`--`).
- **Reserved Subdomains Blocked:** Words reserved by the platform infrastructure are strictly prohibited (`admin`, `administrator`, `api`, `app`, `assets`, `auth`, `billing`, `cdn`, `dashboard`, `dev`, `developer`, `docs`, `ftp`, `graphql`, `help`, `imap`, `mail`, `metrics`, `monitor`, `ns`, `ns1`, `ns2`, `oauth`, `payment`, `pop`, `portal`, `root`, `secure`, `security`, `smtp`, `ssl`, `status`, `superadmin`, `support`, `sysadmin`, `system`, `test`, `vpn`, `webmail`, `www`).

---

## 8. Server-Side Feature Flags Engine

Feature entitlements are controlled at the server layer to enforce plan boundaries and commercial licensing:

### Plan Entitlement Matrix:

- **`BASIC`**: Core academics, attendance, student registration, basic homework and syllabus tracking. (Enterprise operations disabled).
- **`STANDARD`**: Basic + examinations & report cards, library management, inventory, statutory reports.
- **`PREMIUM`**: Full double-entry accounting, payroll, bus GPS telematics, hostel management, canteen POS, biometric device turnstiles, LMS online examinations, AI predictive analytics, multi-branch operations.

### Overrides & Route Guard:

- `FeatureFlagsService.isFeatureEnabled(tenantId, featureKey)` evaluates explicit overrides in `feature_flags` before falling back to the active plan tier.
- `@RequiresFeature('FEATURE_KEY')` guard intercepts incoming requests, resolves the authenticated tenant context, and throws `403 Forbidden` (`FEATURE_DISABLED`) if the feature is not active for the institution.
