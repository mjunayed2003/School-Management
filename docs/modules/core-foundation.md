# Core Runtime Foundation Module

## 1. Overview & Purpose

The **Core Runtime Foundation** in `backend/src/core` provides the shared infrastructural guarantees for the Smart Campus Management Platform. It encapsulates configuration validation, structured logging, global exception handling, application security, health monitoring, input validation, and development provider stubs.

As mandated by [AGENTS.md](file:///D:/Node%20Project/School_Management_System/AGENTS.md), `core` never imports domain modules, and all operational policies are enforced uniformly before any request reaches business logic.

---

## 2. Architectural Components

```mermaid
flowchart TD
    Client["Client / Reverse Proxy"] -->|"HTTP Request (X-Request-Id, IP)"| TrustProxy["Express (Trust Proxy 1 Hop)"]
    TrustProxy --> Helmet["Helmet (Strict CSP & HSTS)"]
    Helmet --> BodyParser["Body Parser (Strict 100kb Limit)"]
    BodyParser --> RequestId["Request ID Middleware (/^[a-zA-Z0-9_-]{8,64}$/)"]
    RequestId --> HttpLogger["Pino HTTP Logger (Excludes Body)"]
    HttpLogger --> RateLimiter["RateLimiterGuard (Redis / In-Memory Fallback)"]
    RateLimiter --> ValidationPipe["Global ValidationPipe (whitelist, forbidNonWhitelisted)"]
    ValidationPipe --> Controllers["Route Handlers (Health, Modules)"]
    Controllers -->|"Exception Thrown"| GlobalFilter["GlobalExceptionsFilter (Sanitized JSON, Stable ErrorCode)"]
```

### 2.1 Configuration & Secret Management (`core/config`)

- **Schema Validation:** Validated at application bootstrap using Zod (`env.schema.ts`). If any required variable is missing or malformed, the process exits immediately with an actionable error list.
- **Secret Wrapping:** Sensitive credentials (`DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ENCRYPTION_KEY`) are encapsulated in `Secret<T>` instances. Their `toString()`, `toJSON()`, and `util.inspect.custom` implementations return `"[REDACTED]"`. Raw values can only be accessed explicitly through `secret.unwrap()`.
- **Forbidden Key Guard:** Startup terminates immediately if any Supabase data API keys (`SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANON_KEY`, `SERVICE_ROLE_KEY`) are detected.
- **Dev Provider Guard:** In development mode (`NODE_ENV === 'development'`), startup terminates immediately if real external provider credentials (e.g. `SENDGRID_API_KEY`, `TWILIO_AUTH_TOKEN`, `BKASH_APP_SECRET`) are configured.
- **Zero Endpoint Exposure:** ConfigService is internal only; no debug endpoints expose runtime configuration.

### 2.2 Structured Logging & Redaction (`core/logging`)

- **Engine:** Pino with ISO 8601 timestamps and newline-delimited JSON format.
- **Request ID Lifecycle:** Incoming `X-Request-Id` headers are accepted only if they match `/^[a-zA-Z0-9_-]{8,64}$/`. If absent or malformed, a cryptographically secure UUID (`crypto.randomUUID()`) is generated and set on the response header.
- **Deep Redaction:** Recursive sanitization automatically redacts passwords, tokens, OTPs, National ID (NID), birth registration numbers, phone numbers, email addresses, cookies, and authorization headers across all logged objects and nested hierarchies.
- **Body Omission:** HTTP request bodies are strictly excluded from request logs by default to prevent accidental data leaks of sensitive student records.

### 2.3 Exception Sanitization (`core/errors`)

- **GlobalExceptionsFilter:** Intercepts all unhandled exceptions, HttpExceptions, and parser errors.
- **Stable Error Codes:** Maps statuses to predictable strings (`INTERNAL_SERVER_ERROR`, `BAD_REQUEST`, `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`, `TOO_MANY_REQUESTS`, `SERVICE_UNAVAILABLE`).
- **Data Protection Invariant:** Clients receive generic messages, stable error codes, and the request ID. SQL statements, database error codes, file paths, and stack traces are never sent to clients. Full details are recorded in internal server logs with the matching request ID.

### 2.4 Security & Rate Limiting (`core/security`)

- **Helmet:** Enforces strict Content Security Policy (CSP), HTTP Strict Transport Security (HSTS) with 1-year max age and preload, `X-Frame-Options: DENY`, and `X-Content-Type-Options: nosniff`.
- **Safe Trust Proxy:** Configured with explicit hop counts (`trust proxy = 1`), preventing attackers from evading IP-based controls by injecting spoofed `X-Forwarded-For` prefixes.
- **Rate Limiting:** Redis-backed rate limiter (`RateLimiterGuard`) using client IP derived from trusted proxy. Sensitive routes (`@RateLimit({ isSensitive: true })`) enforce stricter thresholds (default 10 req/min) compared to standard routes (default 100 req/min).

### 2.5 Health Probes (`core/health`)

- **`/api/v1/health/live`:** Liveness probe returning HTTP 200 `{ status: "ok" }`.
- **`/api/v1/health/ready`:** Readiness probe testing active PostgreSQL (`SELECT 1`) and Redis (`PING`) connectivity. Returns HTTP 200 `{ status: "ok" }` or HTTP 503 `{ status: "degraded" }` without leaking connection strings, server IPs, or internal error text.

### 2.6 Input Validation & Pagination (`core/validation`, `core/pagination`)

- **Global ValidationPipe:** Enforces `whitelist: true` and `forbidNonWhitelisted: true`. Any request with extraneous or unmapped properties is rejected with HTTP 400.
- **Pagination Helper:** `PaginationQueryDto` enforces integer parameters with a default of 20 and a hard ceiling of 100 items per page (`HARD_MAX_PAGE_SIZE = 100`).

### 2.7 Fake Development Providers (`core/providers`)

- **Mail:** `FakeMailProvider` outputs email dispatch notifications to Pino logs.
- **SMS:** `FakeSmsProvider` outputs SMS dispatch notifications to Pino logs.
- **Payment:** `FakePaymentProvider` returns sandbox transaction tokens and mock success callback URLs.

---

## 3. Test Coverage Summary

| Test Suite               | Assertions                                                                                                              | Status       |
| :----------------------- | :---------------------------------------------------------------------------------------------------------------------- | :----------- |
| `config.spec.ts`         | Validates schema, secret wrapping, Supabase key rejection, host allowlist, dev real-credential refusal                  | Passed (8/8) |
| `env.validator.spec.ts`  | Validates hostname extraction and dev host allowlist enforcement                                                        | Passed (5/5) |
| `logging.spec.ts`        | Validates safe Request ID pattern and recursive PII redaction (password, token, NID, phone, email)                      | Passed (3/3) |
| `error-filter.spec.ts`   | Validates that client responses contain no stack traces, SQL queries, or file paths                                     | Passed (1/1) |
| `rate-limiter.spec.ts`   | Validates rate limit exhaustion, sensitive route limits, and spoofed `X-Forwarded-For` mitigation                       | Passed (3/3) |
| `validation.spec.ts`     | Validates rejection of unknown properties (HTTP 400) and pagination hard limits (max 100)                               | Passed (3/3) |
| `app.controller.spec.ts` | Validates controller baseline routes                                                                                    | Passed (2/2) |
| `app.e2e-spec.ts`        | Supertest integration tests for liveness, readiness, 413 payload limits, 400 unknown fields, and 500 error sanitization | Passed (6/6) |
