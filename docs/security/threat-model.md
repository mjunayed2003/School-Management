# Threat Model: Smart Campus Management Platform

**Document Version**: 1.0.0  
**Effective Date**: 2026-11-22  
**Target System**: Smart Campus Management Platform (Multi-Tenant SaaS)  
**Security Standard**: `AGENTS.md` Permanent Multi-Tenant Architecture & Security Rules  
**Methodology**: STRIDE (Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege) + PASTA Threat Modeling

---

## 1. System Overview & Architecture Context

The **Smart Campus Management Platform** is a multi-tenant Software-as-a-Service (SaaS) platform engineered for Bangladeshi educational institutions, including Kindergarten (KG), primary/secondary schools, madrasas, colleges, and polytechnic institutes.

Because the system stores, processes, and manages sensitive personal, academic, financial, transit, and medical data belonging to **minor children and their families**, security, strict tenant isolation, and child privacy are the platform's highest operational priorities.

### 1.1 High-Level System Context Diagram

```mermaid
flowchart TD
    subgraph Clients["Untrusted Client Tier"]
        Browser["Next.js Web Client<br/>(Admin, Teacher, Portal)"]
        PWA["Mobile PWA Portal<br/>(Students & Guardians)"]
        Terminals["ZKTeco Biometric Devices<br/>(On-Premise School Campus)"]
        Bridge["On-Premise Bridge Agent<br/>(Local Linux/Windows Service)"]
    end

    subgraph Perimeter["Perimeter & Ingress Tier"]
        WAF["Reverse Proxy / WAF / Cloudflare<br/>(TLS 1.3, Rate Limiting, DDoS)"]
    end

    subgraph Backend["Trusted Application Core (NestJS Modular Monolith)"]
        API["REST API & Controller Tier<br/>(Zod Validation, RateLimiterGuard)"]
        AuthGuard["Security & Tenancy Guards<br/>(JwtAuthGuard, TenantAuthGuard, RBAC)"]
        DomainServices["Domain Services Layer<br/>(Finance, Academic, Welfare, HR, AI)"]
        TenantDB["TenantDbService Wrapper<br/>(set_config('app.tenant_id', ...))"]
        Workers["BullMQ Background Workers<br/>(Notifications, Reports, Billing, Dunning)"]
    end

    subgraph DataStorage["Persistence & State Tier"]
        PG[("PostgreSQL 16 Cluster<br/>(Forced RLS, Least-Privilege app_runtime)")]
        Redis[("Redis Cluster (TLS)<br/>(Rate Limits, Token Revocation, Queues)")]
        Storage[("Cloudflare R2 / AWS S3<br/>(Private Encrypted Object Storage)")]
    end

    subgraph ExternalServices["External Partner Integrations"]
        SMS["SMS Gateways<br/>(SSLWireless, Infobip)"]
        Payments["Payment Gateways<br/>(bKash, Nagad, SSLCommerz)"]
        AI["External AI Provider<br/>(Anthropic Claude API - PII Guarded)"]
        GovEMIS["Gov Education Boards<br/>(EMIS & Board Submission Exports)"]
    end

    Browser -->|HTTPS / TLS 1.3| WAF
    PWA -->|HTTPS / TLS 1.3| WAF
    Bridge -->|HTTPS / Port 443 Only| WAF
    Terminals -->|Local ZK Protocol / VLAN| Bridge

    WAF --> API
    API --> AuthGuard
    AuthGuard --> DomainServices
    DomainServices --> TenantDB
    DomainServices --> Workers
    Workers --> TenantDB
    Workers --> Redis
    Workers --> Storage

    TenantDB -->|TCP TLS Pooler / app_runtime| PG
    DomainServices -->|TLS| Redis
    DomainServices -->|Signed URLs| Storage

    DomainServices -->|HMAC Outbound Webhooks| SMS
    DomainServices -->|REST API / Signature| Payments
    DomainServices -->|Scanned Prompts (PiiGuard)| AI
    DomainServices -->|Encrypted Export Archives| GovEMIS

    Payments -.->|Async Webhooks| WAF
    SMS -.->|Delivery Callbacks| WAF
```

---

## 2. Detailed Data-Flow Diagram (Level-1 DFD) & Trust Boundaries

The system is partitioned into discrete trust zones separated by cryptographic and logical barriers.

```mermaid
flowchart LR
    subgraph TB1["Trust Boundary 1: Client Environment"]
        UserBrowser["Web Browser / PWA"]
        LocalBridge["On-Premise Bridge Agent"]
        BiometricTerm["Campus Hardware Terminal"]
    end

    subgraph TB2["Trust Boundary 2: Network Perimeter"]
        IngressProxy["TLS Terminator / Ingress Proxy"]
    end

    subgraph TB3["Trust Boundary 3: Application Runtime (NestJS)"]
        Controllers["NestJS Controllers"]
        PiiGuard["PiiGuard Scanner"]
        EncryptSvc["FieldEncryptionService"]
        TenantSvc["TenantDbService"]
        QueueSvc["BullMQ Queue Workers"]
    end

    subgraph TB4["Trust Boundary 4: Data Layer"]
        PG_DB[("PostgreSQL Database<br/>app_runtime (NOBYPASSRLS)")]
        Redis_DB[("Redis In-Memory<br/>TLS Auth")]
        S3_Storage[("S3 / R2 Bucket<br/>Encrypted at Rest")]
    end

    subgraph TB5["Trust Boundary 5: External Providers"]
        SMS_Gate["SMS Telephony"]
        Pay_Gate["Payment Gateway"]
        LLM_Gate["AI Gateway"]
    end

    UserBrowser -->|JWT over TLS| IngressProxy
    LocalBridge -->|HMAC Signature over TLS| IngressProxy
    BiometricTerm -->|Raw PIN / Card UID (No Biometrics)| LocalBridge

    IngressProxy --> Controllers

    Controllers -->|Sanitized DTO| EncryptSvc
    EncryptSvc -->|Ciphertext Bundle| TenantSvc
    TenantSvc -->|SQL + set_config| PG_DB

    Controllers -->|Async Job| QueueSvc
    QueueSvc --> Redis_DB

    Controllers -->|Signed URL Request| S3_Storage
    Controllers -->|Redacted Payload| SMS_Gate
    Controllers -->|Server-Calculated Amount| Pay_Gate

    Controllers --> PiiGuard
    PiiGuard -->|Zero-PII Prompt| LLM_Gate
```

### 2.1 Enumeration of Trust Boundaries

| ID        | Boundary Name                         | Component A (Higher Trust)                | Component B (Lower Trust)        | Security Transition Controls                                                                                                                                                                                                                |
| :-------- | :------------------------------------ | :---------------------------------------- | :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **TB-01** | **Browser / Client Boundary**         | NestJS Ingress Controllers                | Web Browser / Mobile PWA         | Strict TLS 1.3, Content Security Policy (CSP), HttpOnly/SameSite cookies, Argon2id passwords, Short-lived 15m JWT, Zod input validation schemas.                                                                                            |
| **TB-02** | **On-Premise Campus Boundary**        | Cloud Ingest Endpoint (`/devices/events`) | School LAN / Hardware Terminals  | Outbound-only HTTPS (no inbound school ports), 256-bit HMAC-SHA256 signature, 5-minute clock skew window, single-use nonce tracking, physical PIN/UID only (zero biometric minutiae leaves hardware).                                       |
| **TB-03** | **API Perimeter to Application Core** | Domain Services                           | Controllers & Route Handlers     | Global `RateLimiterGuard`, `JwtAuthGuard`, `TenantAuthGuard`, domain-level `Require*Permission` decorators, parameter scope verification (`assertRouteAccessMatrix`).                                                                       |
| **TB-04** | **Application to Database Layer**     | `TenantDbService` (App Runtime)           | PostgreSQL Engine (Data Store)   | Non-superuser `app_runtime` database role (`NOBYPASSRLS`), mandatory transaction-local `SELECT set_config('app.tenant_id', $1, true)`, hand-reviewed PostgreSQL Row-Level Security on 308 tables, composite foreign keys `(tenant_id, id)`. |
| **TB-05** | **Application to In-Memory Broker**   | Domain Services & BullMQ Workers          | Redis Key-Value Store            | Mandatory TLS encryption (`rediss://`), Redis authentication passwords, key namespacing per tenant/domain, ephemeral TTLs on session tokens and rate-limit counters.                                                                        |
| **TB-06** | **Application to Object Storage**     | Backend File Service                      | Cloudflare R2 / AWS S3           | Private non-public buckets, randomized UUID storage keys (no guessable student/tenant filenames), pre-signed short-lived URLs (max 15 minutes), magic byte MIME validation on upload.                                                       |
| **TB-07** | **Application to Telecom Gateways**   | Notification Module                       | External SMS Aggregators         | TLS API dispatch, strict redaction of student PII (generic notification text only), rate-limited OTP endpoints, SMS wallet balance gating, provider webhook signature validation.                                                           |
| **TB-08** | **Application to Payment Gateways**   | Finance & Subscription Modules            | bKash / Nagad / SSLCommerz       | Server-side integer minor units (poisha), cryptographic signature verification, transaction idempotency keys, dual-signature webhook verification, no client-provided amounts accepted.                                                     |
| **TB-09** | **Application to AI Providers**       | AI Module                                 | External LLMs (Anthropic Claude) | Outbound automated `PiiGuardService` regex/NLP scanner (blocks prompts containing phone, NID, BRN, student codes, or personal names), tenant opt-in switch, zero model fine-tuning or retention agreements.                                 |
| **TB-10** | **Asynchronous Worker Boundary**      | BullMQ Queue Processors                   | Redis Message Broker             | Serialized payload validation, tenant context re-hydration from cryptographically signed jobs, audited background execution context.                                                                                                        |

---

## 3. Asset Classification & Sensitivity Matrix

Every datum ingested, stored, or output by the system is classified under one of four data tiers in accordance with child safeguarding and financial audit requirements.

| Data Class                | Sensitivity Level                             | Examples of Data Assets                                                                                                                                                                                                                                                                                                                         | Cryptographic Protection                                                                                                                                       | Access & Export Rules                                                                                                                                          |
| :------------------------ | :-------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Class 1: Public**       | Lowest                                        | Institutional branding assets, public school notices, public website CMS pages, public admissions prospectus, academic course catalogs, vacancy announcements, certificate/ID card cryptographic verification endpoints.                                                                                                                        | Cleartext in database; TLS in transit; Cache-Control headers applied.                                                                                          | Public read; Admin write. Zero PII allowed.                                                                                                                    |
| **Class 2: Internal**     | Low                                           | Master academic calendar, timetable schedules, grading scale configurations, fee head categories, institutional shift/room lists, public holidays.                                                                                                                                                                                              | Cleartext at rest; TLS in transit; Tenant RLS isolation.                                                                                                       | Authenticated tenant users (teachers, staff, students) within assigned branch.                                                                                 |
| **Class 3: Confidential** | Moderate                                      | Student general enrollments, attendance marks, exam grades, report cards, employee payroll structures, general ledger accounts, platform invoices, vendor purchase orders.                                                                                                                                                                      | Tenant RLS isolation; integer minor poisha math; tamper-evident hash chaining.                                                                                 | Role-scoped RBAC (`accountant`, `teacher`, `admin`). Strict pagination (max 100).                                                                              |
| **Class 4: Restricted**   | **Highest (Critical Child & Financial Data)** | Minor student personal identifiers (NID, Birth Reg No), parent mobile phone numbers, student medical health histories (allergies, chronic illness), disciplinary investigation notes, mental health counseling clinical notes, employee salary details, bank account numbers, biometric terminal shared secrets, GPS live tracking coordinates. | **AES-256-GCM application-level encryption**; HMAC-SHA256 blind indexing; PBKDF2/Argon2id password hashing; zero plaintext logging (`PinoLogger` deep redact). | Principle of least privilege; explicit Break-Glass protocol with permanent audit logging for counseling notes; bulk export prohibited; access reason required. |

---

## 4. STRIDE Threat Analysis per Architecture Component

The STRIDE model assesses six threat categories across all system boundaries:

```
S - Spoofing Identity
T - Tampering with Data
R - Repudiation
I - Information Disclosure
D - Denial of Service
E - Elevation of Privilege
```

| Component                     | Threat Category | Threat Description & Attack Scenario                            | Existing Mitigating Controls                                                                                          | Residual Risk Level |
| :---------------------------- | :-------------: | :-------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- | :-----------------: |
| **Browser Client (Next.js)**  |      **S**      | Attacker impersonates guardian or student via credential theft. | Argon2id hashing, mandatory 2FA for administrative staff, rate-limited login, rotating refresh tokens.                |         Low         |
|                               |      **T**      | Attacker modifies DOM state or intercepts API responses.        | Client state re-validated server-side; Zod allowlist schema validation on all inputs; no trust in client claims.      |      Very Low       |
|                               |      **R**      | User denies performing an action in the UI.                     | Immutable audit log records `user_id`, `tenant_id`, `ip_address`, `user_agent`, and `action`.                         |      Very Low       |
|                               |      **I**      | Stored XSS steals session tokens from localStorage.             | Tokens stored in HttpOnly, Secure, SameSite=Strict cookies; strict CSP; banned `dangerouslySetInnerHTML`.             |      Very Low       |
|                               |      **D**      | Malicious script crashes browser through DOM flooding.          | Strict client-side pagination, virtualized tables, UI input length limits.                                            |         Low         |
|                               |      **E**      | Student modifies client state to display Admin UI.              | Server-side authorization (`<Can>` mirrored by NestJS `PermissionsGuard`); client UI changes grant zero API rights.   |        Zero         |
| **API Perimeter & Gateways**  |      **S**      | Attacker forges requests with spoofed `X-Tenant-Id` header.     | `tenant_id` extracted exclusively from cryptographically verified JWT payload; client headers ignored.                |        Zero         |
|                               |      **T**      | Man-in-the-Middle tampers with API payloads in transit.         | Strict Transport Security (`HSTS`), TLS 1.3 / 1.2 with modern AEAD ciphers only.                                      |      Very Low       |
|                               |      **R**      | Client denies submitting a malicious payload.                   | Structured JSON logging with cryptographically unique `X-Request-Id` and client IP logging.                           |      Very Low       |
|                               |      **I**      | Stack traces or database errors leak internal SQL syntax.       | Global `HttpExceptionFilter` sanitizes 500 errors to generic message; raw SQL errors suppressed in clients.           |      Very Low       |
|                               |      **D**      | Attacker floods login or OTP endpoint to exhaust backend.       | Global `RateLimiterGuard` backed by Redis sliding window; IP and user-level throttling.                               |         Low         |
|                               |      **E**      | Attacker invokes `/platform/*` routes using tenant JWT.         | Route group guard separation (`SuperAdminGuard`, `PlatformCorsGuard`); completely separate platform auth realm.       |        Zero         |
| **Core Monolith (NestJS)**    |      **S**      | In-process service spoofs actor identity during execution.      | `AuthenticatedPrincipal` injected strictly via NestJS execution context pipeline; immutable within turn.              |      Very Low       |
|                               |      **T**      | Code modifies in-memory tenant context across requests.         | Context maintained per-request via asynchronous request scoped storage; zero global tenant variables.                 |        Zero         |
|                               |      **R**      | Service modifies data without audit inscription.                | Domain transactions require synchronous `auditService.record()` write in same DB transaction.                         |      Very Low       |
|                               |      **I**      | Service logs sensitive child medical data or phone numbers.     | `PinoLogger` recursive `deepRedact` scans keys against regexes; ciphertexts masked as `[ENCRYPTED_PII]`.              |      Very Low       |
|                               |      **D**      | Heavy reporting query starves API request thread pool.          | CPU-intensive report generation and PDF compilation offloaded to background BullMQ worker queues.                     |         Low         |
|                               |      **E**      | IDOR: User accesses another tenant's record via ID tampering.   | Hand-reviewed PostgreSQL RLS policies; composite primary/foreign keys `(tenant_id, id)` prevent cross-tenant queries. |        Zero         |
| **PostgreSQL Database**       |      **S**      | Attacker connects directly using `app_runtime` credentials.     | Database rejects connection outside VPC/TLS; `app_runtime` has `NOBYPASSRLS` and no superuser powers.                 |         Low         |
|                               |      **T**      | Malicious UPDATE/DELETE alters historical financial ledger.     | Triggers throw exception on `UPDATE`/`DELETE` in `student_ledger_entries`, `journal_entries`, `audit_logs`.           |        Zero         |
|                               |      **R**      | Database administrator alters audit trail records.              | Audit logs protected by cryptographic hash chains (`prev_hash`, `hash`, `sequence_number`); append-only.              |         Low         |
|                               |      **I**      | Stolen database backup exposes student PII and NIDs.            | Sensitive fields encrypted via AES-256-GCM; blind index uses secret HMAC key; backup contains ciphertext only.        |         Low         |
|                               |      **D**      | Connection pool exhaustion via unreleased connections.          | Prisma transactions configured with strict timeouts; connection pool sizing bounded; query timeouts enforced.         |         Low         |
|                               |      **E**      | SQL injection escalates privileges to database owner.           | Zero raw SQL concatenation; `$queryRawUnsafe` strictly forbidden; Prisma parameterized queries only.                  |        Zero         |
| **Redis Cache & Queues**      |      **S**      | Unauthorized process on network injects jobs into queue.        | Redis requires password authentication and TLS (`rediss://`); restricted private subnet access.                       |         Low         |
|                               |      **T**      | Queue job arguments modified to alter report recipient.         | Job payloads contain record UUIDs only; worker re-validates tenant context and user permissions on execution.         |      Very Low       |
|                               |      **R**      | Worker processes job without leaving trace.                     | Completed, failed, and active jobs logged with execution durations and exception stacks.                              |      Very Low       |
|                               |      **I**      | Redis key dumps expose cached session tokens.                   | Refresh tokens hashed with SHA-256 prior to Redis blacklisting; zero plaintext credentials cached.                    |         Low         |
|                               |      **D**      | Queue memory bloat crashes Redis instance.                      | Redis `maxmemory` eviction policy; automatic job pruning on completion/failure; message size caps (64 KB).            |         Low         |
|                               |      **E**      | Worker gains elevated access through untrusted payload.         | Workers operate under audited background system context; permissions enforced against database records.               |      Very Low       |
| **Hardware Devices & Bridge** |      **S**      | Attacker connects fake biometric device to school LAN.          | Cloud endpoint verifies HMAC-SHA256 signature using 256-bit secret shared only between terminal and cloud.            |         Low         |
|                               |      **T**      | Attacker modifies punches stored in offline queue on disk.      | Offline queue encrypted using AES-256-GCM; tampered files fail authentication and are quarantined.                    |         Low         |
|                               |      **R**      | School denies employee attendance event originated locally.     | Event records device hardware ID, punch timestamp, sequence number, and cryptographically verified nonce.             |      Very Low       |
|                               |      **I**      | Biometric templates stolen from school terminal.                | Terminals perform 1:1/1:N match locally; zero minutiae or face models transmitted or stored in cloud.                 |      Very Low       |
|                               |      **D**      | Script floods cloud ingest with millions of fake punches.       | Rate limiting (120 req/min per device); maximum batch cap (500 events); idempotent deduplication.                     |         Low         |
|                               |      **E**      | Attacker uses device endpoint to access tenant student data.    | `/devices/events` is strictly write-only ingest; returns only ingestion counts; zero read access.                     |        Zero         |
| **External AI Gateway**       |      **S**      | Attacker spoofs AI provider response.                           | HTTPS TLS CA validation; API keys stored as encrypted environment secrets.                                            |      Very Low       |
|                               |      **T**      | Attacker modifies prompt to exfiltrate student health data.     | `PiiGuardService` scans all outbound text for phone, NID, BRN, student codes, and names; blocks violations.           |         Low         |
|                               |      **R**      | External provider uses school data to train global models.      | Enterprise Zero-Data-Retention (ZDR) agreements; in-process deterministic statistical risk engine.                    |         Low         |
|                               |      **I**      | Sensitive minor records sent to third-party cloud.              | Student performance risk indicators computed 100% in-process without invoking any external LLM.                       |        Zero         |
|                               |      **D**      | Massive prompt generations exhaust tenant AI budget.            | Monthly token and cost caps in `ai_tenant_settings`; hard rate limits on generation endpoints.                        |         Low         |
|                               |      **E**      | AI generates malicious exam questions or answers.               | Human-in-the-loop: all drafts saved as `PENDING_REVIEW` in `ai_drafts`; teacher approval required.                    |      Very Low       |

---

## 5. Top Abuse Cases & Attack Scenarios

### Abuse Case 1: Cross-Tenant Data Access (Multi-Tenancy Breach)

- **Threat Agent**: Malicious administrator of School A or external attacker with compromised account.
- **Attack Vector**: Attacker modifies URL parameters (`/api/v1/students/:id`) or JSON payload attributes (`tenant_id: "school-b-uuid"`) attempting to view or modify School B's students.
- **Impact**: Critical confidentiality breach; violation of Bangladeshi data privacy rules.
- **Mitigation & Existing Controls**:
  1. `tenant_id` is extracted strictly from the validated JWT token by `TenantAuthGuard`, never from client headers or query parameters.
  2. `TenantDbService` wraps every query inside a transaction and executes `SELECT set_config('app.tenant_id', $1, true)`.
  3. PostgreSQL Row-Level Security (RLS) is `FORCE` enabled on all 308 tables.
  4. Composite Foreign Keys `(tenant_id, id)` ensure that foreign entity references across tenants fail database constraint checks.

### Abuse Case 2: Child Welfare & Sensitive Health Data Exposure

- **Threat Agent**: Curious teacher, unauthorized staff member, or external hacker targeting minor medical records.
- **Attack Vector**: Teacher queries `/health/students/:id` or accesses counseling records to view behavioral or mental health notes.
- **Impact**: Psychological harm to minor, severe parental privacy breach, statutory liability.
- **Mitigation & Existing Controls**:
  1. Strict role-based scoping: Subject teachers cannot access full health or counseling records. Class teachers receive only Emergency Summaries (allergies, emergency contacts).
  2. Counseling notes are restricted exclusively to certified counselors. Principals require a formal, time-limited **Break-Glass** emergency override with mandatory written justification.
  3. Diagnostic notes and clinical texts are encrypted at rest using AES-256-GCM.
  4. Every single read operation writes a permanent, synchronous entry into `welfare_access_logs`.
  5. Bulk export of welfare and health records is programmatically banned.

### Abuse Case 3: Payment Fraud & Fee Ledger Tampering

- **Threat Agent**: Dishonest school accountant or parent attempting to mark unpaid tuition as paid.
- **Attack Vector**: Accountant directly inserts false credit into student ledger or parent replays bKash webhook to credit student wallet without paying.
- **Impact**: Institutional revenue loss, accounting fraud, untraceable audit discrepancies.
- **Mitigation & Existing Controls**:
  1. Immutable Ledger: `student_ledger_entries`, `canteen_wallet_ledger`, and `journal_entries` have database triggers rejecting `UPDATE` and `DELETE`.
  2. Separation of duties (Maker-Checker): Invoices and refund requests created by one actor cannot be approved by the same actor (`Maker-Checker Violation`).
  3. Webhook Integrity: Incoming gateway webhooks require HMAC signature validation, timestamp freshness checks, and dual verification against provider APIs.
  4. Server-Side Calculations: Tuition fees and invoice totals are calculated strictly on the backend using integer minor units (poisha); client-provided payment amounts are rejected.

### Abuse Case 4: Biometric Attendance Device Spoofing

- **Threat Agent**: Student or staff member attempting to fake physical campus presence.
- **Attack Vector**: Attacker captures bridge network packets or extracts the device secret from a campus PC to replay punch records.
- **Impact**: Attendance falsification, safeguarding blind spots during school hours.
- **Mitigation & Existing Controls**:
  1. Ingest endpoint (`/devices/events`) enforces HMAC-SHA256 signatures with 5-minute clock skew limits and single-use `device_nonces`.
  2. Idempotent deduplication prevents double-crediting punches.
  3. Physical bridge files are encrypted on local disk via AES-256-GCM.
  4. Biometric minutiae are never sent over the wire; only verified numeric PINs/hashes are transmitted.

### Abuse Case 5: Insider Misuse & Support Agent Overreach

- **Threat Agent**: Platform support technician or rogue Super Admin snooping on school data.
- **Attack Vector**: Support agent browses private school files, exam papers, or guardian phones under the guise of technical support.
- **Impact**: Privacy violations, insider threat, unauthorized data harvesting.
- **Mitigation & Existing Controls**:
  1. Platform support agents hold least-privilege roles without direct tenant database access.
  2. To view tenant data, agents must initiate a **time-bounded, ticket-linked impersonation session** with explicit reason tracking.
  3. Impersonation sessions generate real-time visual banners for the tenant and log immutable entries in `impersonation_sessions` visible to school principals.
  4. Direct SQL database queries by support staff are blocked; `app_runtime` permissions prevent bypassing application controls.

### Abuse Case 6: Account Takeover (ATO) & Credential Stuffing

- **Threat Agent**: Automated botnet executing credential stuffing against teacher/admin accounts.
- **Attack Vector**: Spraying common Bangladeshi passwords against `/auth/login` to hijack high-privilege school accounts.
- **Impact**: Full administrative takeover of educational institution.
- **Mitigation & Existing Controls**:
  1. Argon2id password hashing with server-side pepper and high memory/time costs.
  2. Strict rate limiting on `/auth/login` (5 attempts per minute per IP/account).
  3. Account lockout on repeated failures with exponential backoff.
  4. Mandatory Two-Factor Authentication (TOTP) enforced for all `SUPER_ADMIN`, `ADMIN`, `PRINCIPAL`, and `ACCOUNTANT` roles.
  5. Password reset tokens are single-use, 32-byte cryptographic random strings with 15-minute expiration.

### Abuse Case 7: SMS Wallet Pumping & Telephony Exhaustion

- **Threat Agent**: Malicious user triggering automated notifications or OTPs to drain the school's prepaid SMS balance.
- **Attack Vector**: Scripting continuous password resets or admission status checks to send thousands of SMS messages.
- **Impact**: Financial exhaustion of school communication wallet, denial of critical emergency notifications.
- **Mitigation & Existing Controls**:
  1. Rate limiting on all SMS-triggering endpoints (password reset, OTP, admission verification).
  2. Hard daily SMS quota caps per tenant and per recipient phone number.
  3. Pre-paid SMS wallet check before queueing: if `balance_minor < sms_cost_minor`, the notification is dropped with an `INSUFFICIENT_FUNDS` error.
  4. Automated anomaly detection: sudden SMS velocity spikes trigger immediate queue pausing and administrator alerts.

### Abuse Case 8: Ransomware, Malicious Drop, and Backup Destruction

- **Threat Agent**: Hostile state actor, competitor, or disgruntled IT contractor deploying ransomware.
- **Attack Vector**: Attacker gains shell access to server, attempts to DROP tables, encrypt database files, or delete cloud backups.
- **Impact**: Permanent institutional data loss, operational collapse.
- **Mitigation & Existing Controls**:
  1. Database runtime user (`app_runtime`) has zero DDL privileges (`NOCREATEDB`, `NOCREATEROLE`, no DROP/ALTER table rights).
  2. Append-only tables have explicit database triggers blocking `TRUNCATE`, `DELETE`, and `UPDATE`.
  3. Automated daily backups are written to geographically isolated, immutable (WORM/Object Lock) S3/R2 storage with separate credentials.
  4. WAL archiving enables Point-in-Time Recovery (PITR) to any second within the past 30 days.

---

## 6. Residual Risks, Owners & Mitigation Roadmap

| Threat ID | Threat Summary                                       | Severity | Existing Mitigation Summary                                                            | Residual Risk Description                                                                                                        |       Risk Owner       |                                                Target Resolution                                                 |
| :-------: | :--------------------------------------------------- | :------: | :------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :--------------------: | :--------------------------------------------------------------------------------------------------------------: |
| **RR-01** | **Physical Terminal Theft / Tampering**              |  Medium  | Terminals store PINs/hashes only; zero raw biometric templates stored.                 | Attacker stealing physical terminal could extract cached offline attendance punch buffer from device EEPROM before bridge syncs. |   Campus IT Officer    |                        Deploy tamper-detection switches on physical mounting enclosures.                         |
| **RR-02** | **Compromised Direct DB Credentials (`DIRECT_URL`)** |   High   | `DIRECT_URL` used only during migrations; restricted to CI/CD secrets.                 | If migration pipeline secret leaks, attacker with database owner credentials bypasses PostgreSQL RLS entirely.                   | Head of Infrastructure |  Enforce IP-restricted Bastion host for migration execution; implement KMS-managed short-lived RDS credentials.  |
| **RR-03** | **Unencrypted Client PWA Screenshots / OS Caching**  |   Low    | Sensitive fields masked by default (`01*******78`); session timeout enforced.          | Guardian viewing report card on shared family mobile device leaves cached image in mobile browser preview cache.                 |     Frontend Lead      | Implement `Cache-Control: no-store` on all portal response pages; add screen-blur CSS when app loses visibility. |
| **RR-04** | **DNS Rebinding on Outgoing Webhooks**               |  Medium  | SSRF protection pins IP address, validates URL scheme, blocks private/loopback ranges. | Fast-flux DNS re-resolving between initial check and HTTP socket connection could theoretically hit internal services.           | Backend Security Lead  |                 Connect using pinned IP directly with custom HTTP agent, overriding Host header.                 |
| **RR-05** | **Offline School LAN Network Partition (> 7 Days)**  |  Medium  | Bridge agent queues events in encrypted local SQLite/file storage with tamper tags.    | Extended multi-week internet outage could exhaust local bridge PC disk storage or exceed cloud clock-skew replay allowances.     | Campus Operations Lead |   Implement configurable extended-outage batch synchronization mode requiring administrative dual-key signing.   |

---

## 7. Threat Model Maintenance & Governance

This Threat Model is a living security artifact. It must be formally reviewed, updated, and re-approved by the Security Engineering Lead upon the occurrence of any of the following triggers:

1. Introduction of a new architectural tier (e.g. native mobile app, new external gateway, microservice split).
2. Addition of external integrations handling Class 3 or Class 4 data (e.g. government ministry data sync, new banking provider).
3. Any High or Critical security incident, penetration test vulnerability finding, or red-team assessment.
4. Annual recurring security audit.
