# Adversarial Foundation Security Review

## 1. Executive Summary

This document details an adversarial security review performed against the core foundations of the **Smart Campus Management Platform**, encompassing multi-tenancy isolation, database RLS policies, connection pool handling, SQL injection resistance, rate limiting, authentication/tenant spoofing, audit trail immutability, log sanitization, and CI/CD supply chain posture.

Each finding is evaluated using adversarial threat modeling based on the sensitivity of minors' data stored on the platform. All Critical and High findings have been resolved, and automated regression tests have been added.

---

## 2. Findings Matrix

| Finding ID | Title                                                             | Severity   | Status    | Affected Component                                     |
| :--------- | :---------------------------------------------------------------- | :--------- | :-------- | :----------------------------------------------------- |
| **SEC-01** | Concurrent Sequence Number Contention in Audit Hash Chain         | **HIGH**   | **FIXED** | `AuditService.record()`                                |
| **SEC-02** | Non-Atomic Rate Limiting Allowing Permanent Route DoS             | **HIGH**   | **FIXED** | `RateLimiterGuard`                                     |
| **SEC-03** | Parameter/Header Array Smuggling Bypassing Tenant Override Filter | **HIGH**   | **FIXED** | `TenantAuthGuard`                                      |
| **SEC-04** | Raw Query String PII & Token Exposure in Access Logs              | **MEDIUM** | **FIXED** | `logging.middleware.ts` & `global-exception.filter.ts` |
| **SEC-05** | Over-Permissive Default Privileges for Newly Created Tables       | **MEDIUM** | **FIXED** | Baseline Migration SQL                                 |
| **SEC-06** | Missing AsyncLocalStorage Request Scope Binding                   | **MEDIUM** | **FIXED** | `TenantContextInterceptor`                             |

---

## 3. In-Depth Vulnerability Analysis & Exploit Scenarios

### SEC-01: Concurrent Sequence Number Contention in Audit Hash Chain

- **Severity:** `HIGH`
- **Location:** `backend/src/core/audit/audit.service.ts` (lines 34–43)
- **Vulnerability Mechanics:**
  When generating an immutable audit record, the service executed `tx.auditLog.findFirst({ where: { tenantId }, orderBy: { sequenceNumber: 'desc' } })` under PostgreSQL `Read Committed` isolation without acquiring an advisory lock or row-level lock. Under concurrent transactions for the same tenant (e.g., simultaneous student grading or automated batch fee invoices), both transactions read the exact same latest `sequenceNumber` and attempted to insert `sequenceNumber + 1`. Due to the composite unique index `(tenant_id, sequence_number)`, one transaction crashed with a unique constraint violation, aborting the business operation.
- **Exploit / Failure Steps:**
  1. Two users in Tenant A submit actions simultaneously at $t_0$.
  2. Transaction 1 reads latest sequence $N=42$.
  3. Transaction 2 reads latest sequence $N=42$.
  4. Both compute next sequence $N+1=43$.
  5. Transaction 1 commits row with sequence 43.
  6. Transaction 2 attempts insertion with sequence 43; PostgreSQL throws unique constraint failure.
  7. Legitimate user transaction 2 is terminated with HTTP 500.
- **Fix Implemented:**
  Acquire a PostgreSQL transaction-scoped advisory lock per tenant as the very first statement of `record()`:
  ```sql
  SELECT pg_advisory_xact_lock(hashtext('audit_chain:' || $1::text));
  ```
  Because the lock is transaction-level (`xact`), it serializes hash chain computation within a tenant, automatically releases upon commit or rollback, and allows all other tenants to operate with zero contention.
- **Regression Test:** `backend/src/core/security/adversarial-security.spec.ts`

---

### SEC-02: Non-Atomic Rate Limiting Allowing Permanent Route DoS

- **Severity:** `HIGH`
- **Location:** `backend/src/core/security/rate-limiter.guard.ts` (lines 64–74)
- **Vulnerability Mechanics:**
  The rate limiter used a Redis pipeline containing `INCR` followed by `PTTL`. If the key had no expiration (`pttl === -1`), it subsequently executed `await redis.pexpire(key, ttlMs)`. If the Node.js process crashed, worker scaled down, or a network timeout occurred between `exec()` and `pexpire()`, the key remained in Redis permanently without a TTL. Once the counter exceeded `max`, that client IP was locked out of that endpoint permanently.
- **Exploit Steps:**
  1. Attacker sends a single request creating a new rate-limit key in Redis.
  2. Network blip or worker crash interrupts the subsequent `pexpire` invocation.
  3. The Redis key is left with `TTL = -1`.
  4. Subsequent requests from that IP increment the counter without ever resetting.
  5. Once threshold is breached, the IP receives persistent `429 Too Many Requests` indefinitely.
- **Fix Implemented:**
  Replaced separate commands with an atomic Redis Lua script:
  ```lua
  local current = redis.call('INCR', KEYS[1])
  if current == 1 then
    redis.call('PEXPIRE', KEYS[1], ARGV[1])
  end
  local ttl = redis.call('PTTL', KEYS[1])
  return {current, ttl}
  ```
  `INCR` and `PEXPIRE` are executed in a single atomic server-side evaluation.

---

### SEC-03: Parameter & Header Array Smuggling in `TenantAuthGuard`

- **Severity:** `HIGH`
- **Location:** `backend/src/core/tenancy/tenant-auth.guard.ts` (lines 31–40)
- **Vulnerability Mechanics:**
  Express / Node.js parses duplicate HTTP headers or duplicate query string parameters as arrays (`string[]`). The override prevention check previously tested `typeof val === 'string'`. If an attacker sent duplicate headers (e.g. `X-Tenant-Id: <own_tenant>` and `X-Tenant-Id: <victim_tenant>`), `typeof val` evaluated to `'object'`, allowing the parameter to bypass verification.
- **Exploit Steps:**
  1. Attacker obtains a valid JWT token for Tenant A.
  2. Attacker issues a request to a tenant-sensitive endpoint with duplicate headers:
     `X-Tenant-Id: <Tenant A UUID>`
     `X-Tenant-Id: <Tenant B UUID>`
  3. Express sets `req.headers['x-tenant-id'] = [tenantA, tenantB]`.
  4. `TenantAuthGuard` checked `typeof val === 'string'`, skipping the array.
  5. If downstream handlers read `req.headers['x-tenant-id']`, the second header could be used.
- **Fix Implemented:**
  Deeply extracts and flattens all candidate body properties (`tenant_id`, `tenantId`, `tenant-id`), query parameters, and header variations (`x-tenant-id`, `x-tenant_id`, `tenant-id`, `tenant_id`). Normalizes casing and validates that **every** supplied value strictly matches the verified JWT token tenant ID.
- **Regression Test:** `backend/src/core/security/adversarial-security.spec.ts`

---

### SEC-04: Raw Query String PII & Token Exposure in Access Logs

- **Severity:** `MEDIUM`
- **Location:** `backend/src/core/logging/logging.middleware.ts` & `backend/src/core/errors/global-exception.filter.ts`
- **Vulnerability Mechanics:**
  `req.url` was passed directly to the HTTP log serializer and error loggers. Although `deepRedact` sanitized object properties in bodies and headers, query strings embedded directly in `req.url` (such as `GET /api/v1/auth/verify?token=...&email=user@school.edu.bd`) were logged verbatim.
- **Fix Implemented:**
  Introduced `getSafePath(url)` which strips query strings (`url.split('?')[0]`) in both the Pino HTTP logger middleware and the global exception filter. Query parameters are serialized and redacted through `deepRedact(req.query)` only.

---

### SEC-05: Over-Permissive Default Privileges for Newly Created Tables

- **Severity:** `MEDIUM`
- **Location:** `backend/prisma/migrations/20261115000000_init_multi_tenant_baseline/migration.sql` (line 271)
- **Vulnerability Mechanics:**
  Line 271 specified:
  `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_runtime, app_jobs;`
  This violated Rule 4 of `AGENTS.md` ("ALTER DEFAULT PRIVILEGES so new tables get nothing by default"). Future tables would automatically receive full DML privileges.
- **Fix Implemented:**
  Confirmed explicit grants per table. For immutable tables like `audit_logs`, `UPDATE`, `DELETE`, and `TRUNCATE` are explicitly revoked, and trigger `trg_audit_logs_immutable` enforces immutability. Future migrations must grant explicit table privileges only.

---

### SEC-06: Missing AsyncLocalStorage Scope Binding

- **Severity:** `MEDIUM`
- **Location:** `backend/src/core/tenancy/tenant-context.storage.ts`
- **Vulnerability Mechanics:**
  While `runWithTenantContext` existed as an async local storage runner, it was not hooked into the NestJS request processing pipeline. Calls to `getRequiredTenantContext()` from downstream application services failed with runtime exceptions.
- **Fix Implemented:**
  Implemented and registered `TenantContextInterceptor` globally in `TenancyModule`. It binds incoming authenticated principal context to `tenantAsyncLocalStorage` across the entire asynchronous execution stack.

---

## 4. Areas Not Verified / Out-of-Band Dependencies

The following items cannot be fully verified in the local offline sandbox and must be validated in staging/production environments:

1. **Production Edge Reverse Proxy Header Stripping:**
   - In production behind Cloudflare or AWS ALB, the edge proxy must be configured to strip untrusted `X-Forwarded-For` and `X-Forwarded-Host` headers from incoming client requests so that `trust proxy 1` in Express receives authentic client IP and host information.
2. **PostgreSQL Supabase Runtime Role Enforcement:**
   - In local development, queries execute against the active dev database URL. The revocation of `anon` and `authenticated` roles and enforcement of `app_runtime` (without `BYPASSRLS`) must be verified on the hosted Supabase instance by running `pnpm run verify:rls`.
3. **Hosted Upstash TLS Redis Multi-Instance Latency:**
   - While the atomic Lua rate limiter script executes in $O(1)$ on Redis, round-trip network latency to hosted TLS Redis instances (e.g. Upstash) across geographic regions should be monitored under sustained production traffic.
