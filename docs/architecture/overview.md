# Smart Campus Management Platform: System Architecture & Technical Blueprint

## 1. Executive Summary & Architectural Invariants

The **Smart Campus Management Platform** is architected as an enterprise-grade, multi-tenant SaaS application operating under a **Modular Monolith** paradigm. Built to serve educational institutions across Bangladesh—from Kindergartens and General Schools (Classes 1–10/SSC) to Madrasas (Alia/Qawmi), Colleges (HSC/Degree), and Polytechnic Institutes (BTEB TVET)—the system unifies academic administration, financial operations, human resources, facilities, IoT telematics, and compliance reporting into a secure, single-deployment software topology.

### Non-Negotiable System Invariants (Derived from [AGENTS.md](file:///D:/Node%20Project/School_Management_System/backend/AGENTS.md))

1. **Zero-Trust Multi-Tenancy:** Shared PostgreSQL database where every tenant-owned table enforces `tenant_id UUID NOT NULL` secured by PostgreSQL Row-Level Security (RLS) policies. Direct cross-module SQL joins are strictly prohibited.
2. **Domain Encapsulation:** Modules communicate exclusively through strongly typed Public Service Interfaces and asynchronous Domain Events distributed via Redis.
3. **Monetary Precision:** All currency figures are stored as 64-bit integer minor units (Poisha, where 100 Poisha = 1 BDT) to eliminate floating-point rounding errors.
4. **Temporal Consistency:** System timestamps are persisted in UTC and converted to `Asia/Dhaka` (UTC+6) in presentation, notification, and PDF compilation layers.
5. **Defense-in-Depth for Minors:** Strict field-level AES-256-GCM encryption at rest for sensitive data (National ID, Birth Registration Number, health records, phone numbers). Passwords hashed using Argon2id. Mandatory TOTP 2FA for privileged roles.
6. **Bilingual Primacy:** Native Unicode Bangla collation, rendering, and SMS support, with Arabic typography for madrasa theological tracks.

---

## 2. System Context and Component Diagrams

### 2.1 System Context Diagram (C4 Level 1)

The system context illustrates the boundary of the Smart Campus Management Platform and its integration with external actors, hardware devices, payment networks, and government aggregators.

```mermaid
flowchart TD
    subgraph Users["Campus Stakeholders & Public"]
        Admin["Super Admin & Owners"]
        Faculty["Principals & Teachers"]
        Staff["Accountants, Librarians, Staff"]
        Families["Students & Guardians"]
        Drivers["Bus & Van Drivers"]
    end

    subgraph Platform["Smart Campus Management Platform"]
        WebPWA["Next.js Responsive Web & PWA Client"]
        CoreAPI["NestJS Modular Monolith API Cluster"]
        RedisCluster["Redis (Cache, Queues, PubSub)"]
        PostgresDB["PostgreSQL (RLS, GIN Indexes, Audit Logs)"]
        Storage["S3-Compatible Object Store (MinIO / R2)"]
    end

    subgraph Hardware["On-Premises Campus Hardware"]
        Turnstiles["Biometric Terminals & Turnstiles"]
        BusGPS["Vehicle GPS Telematics"]
        Gateways["Local Hardware Bridge Agents"]
    end

    subgraph External["External Services & Gateways"]
        MFS["Payment Gateways (bKash, Nagad, Rocket, SSL)"]
        SMS["Bangladeshi Telco SMS Aggregators"]
        Govt["Government Portals (BANBEIS, EMIS, BTEB)"]
    end

    Admin -->|HTTPS / WSS| WebPWA
    Faculty -->|HTTPS / WSS| WebPWA
    Staff -->|HTTPS / WSS| WebPWA
    Families -->|HTTPS / WSS| WebPWA
    Drivers -->|HTTPS / Telemetry| WebPWA

    Turnstiles -->|Raw Punches| Gateways
    BusGPS -->|MQTT / HTTPS| CoreAPI
    Gateways -->|mTLS / REST| CoreAPI

    WebPWA -->|REST / GraphQL / SSE| CoreAPI
    CoreAPI -->|Sessions & PubSub| RedisCluster
    CoreAPI -->|SQL with RLS| PostgresDB
    CoreAPI -->|Encrypted Documents| Storage

    CoreAPI -->|Webhooks / MFS APIs| MFS
    CoreAPI -->|HTTP REST API| SMS
    CoreAPI -->|Standardized XML / Excel| Govt
```

### 2.2 Container / Component Diagram (C4 Level 2)

The internal structure decouples presentation, API orchestration, asynchronous worker queues, and persistence layers.

```mermaid
flowchart TD
    subgraph ClientLayer["Edge & Client Layer"]
        CDN["Cloudflare CDN & WAF (DDoS, SSL Termination)"]
        WebClient["Next.js App (Web Portal & Offline PWA)"]
    end

    subgraph Ingress["Ingress & Routing"]
        Nginx["Reverse Proxy / Ingress Controller"]
    end

    subgraph ApplicationCluster["NestJS Modular Monolith Application"]
        Guard["Auth & Tenant Context Interceptor"]
        Router["Internal Domain Event Router"]

        subgraph CoreModules["Core Modules"]
            ModCore["Platform Core"]
            ModAuth["Auth & RBAC"]
            ModTenant["Tenant & Subscriptions"]
        end

        subgraph AcademicModules["Academic Modules"]
            ModAcad["Academic Structure"]
            ModStud["Student Information & Lifecycle"]
            ModAtt["Attendance"]
            ModExam["Exams & Results"]
        end

        subgraph OperationalModules["Operations & Finance"]
            ModFee["Fees & Finance"]
            ModAcc["Full Accounting"]
            ModHR["HR & Payroll"]
            ModLogistics["Transport, Hostel, Library"]
        end

        subgraph IntegrationModules["Integrations & Async"]
            ModDev["Device Integration"]
            ModCom["Communication"]
            ModGov["Statutory Reporting"]
        end
    end

    subgraph AsyncWorkers["Background Worker Cluster"]
        WorkerSMS["SMS Dispatcher Worker"]
        WorkerBilling["Fee Billing & Invoicing Worker"]
        WorkerPunch["Device Punch Processing Worker"]
        WorkerReports["PDF & Report Compilation Worker"]
    end

    subgraph DataStorage["Data & State Tier"]
        PgPrimary[("PostgreSQL Primary (Writes)")]
        PgReplica[("PostgreSQL Read Replica (Queries)")]
        RedisInstance[("Redis (Pub/Sub, BullMQ, Cache)")]
        S3Bucket[("Object Storage (Encrypted Files)")]
    end

    CDN --> Nginx
    Nginx --> WebClient
    Nginx --> Guard

    Guard --> CoreModules
    Guard --> AcademicModules
    Guard --> OperationalModules
    Guard --> IntegrationModules

    CoreModules --> Router
    AcademicModules --> Router
    OperationalModules --> Router
    IntegrationModules --> Router

    Router --> RedisInstance
    RedisInstance --> AsyncWorkers

    CoreModules --> PgPrimary
    AcademicModules --> PgPrimary
    OperationalModules --> PgPrimary
    IntegrationModules --> PgPrimary

    AsyncWorkers --> PgPrimary
    AcademicModules -.-> PgReplica
    OperationalModules -.-> PgReplica

    AsyncWorkers --> S3Bucket
    IntegrationModules --> S3Bucket
```

---

## 3. Module Boundary Map & Domain Events

To enforce strict modular decoupling, modules interact via two sanctioned channels:

1. **Synchronous Contracts:** Calling typed public service interfaces exported in `packages/shared` or domain interfaces (no database access).
2. **Asynchronous Contracts:** Publishing and consuming strongly-typed domain events via Redis.

### 3.1 Data Ownership & Allowed Module Dependencies

```mermaid
flowchart LR
    Core["Platform Core"] --> Auth["Auth & RBAC"]
    Core --> Tenant["Tenant / Billing"]

    Auth --> Acad["Academic Structure"]
    Acad --> Student["Student Info & Lifecycle"]

    Student --> Att["Attendance"]
    Student --> Exam["Exams & Results"]
    Student --> Welfare["Student Welfare"]
    Student --> Fee["Fees & Finance"]

    Device["Device Integration"] --> Att
    Device --> Transport["Transport & GPS"]
    Device --> Canteen["Canteen POS"]

    Fee --> Acc["Full Accounting"]
    Fee --> Exam

    HR["HR"] --> Payroll["Payroll"]
    HR --> Timetable["Timetable"]
    Payroll --> Acc

    Inventory["Inventory"] --> Acc
    Assets["Assets & Maintenance"] --> Acc

    Att --> Comms["Communication"]
    Exam --> Comms
    Fee --> Comms
    Welfare --> Comms

    Acad --> Report["Govt & Reporting"]
    Student --> Report
    Att --> Report
    Exam --> Report
```

### 3.2 Domain Event Catalog

The table below specifies the authoritative event catalog published by each domain module:

| Module Name           | Domain Event Published           | Payload Summary                                        | Consuming Modules & Purpose                                                                          |
| :-------------------- | :------------------------------- | :----------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| **Platform Core**     | `TenantProvisionedEvent`         | `tenant_id`, `plan_tier`, `institution_type`           | **Auth, Academic, Accounting:** Seeds initial roles, academic templates, and chart of accounts.      |
|                       | `TenantSuspendedEvent`           | `tenant_id`, `reason`, `timestamp`                     | **Auth, Device Integration:** Invalidates active JWT sessions and disconnects IoT sync.              |
| **Auth and RBAC**     | `UserLockedEvent`                | `tenant_id`, `user_id`, `ip_address`, `reason`         | **Communication:** Sends security alert to user phone; logs to AuditLog.                             |
|                       | `PasswordResetRequestedEvent`    | `tenant_id`, `user_id`, `reset_token_hash`             | **Communication:** Dispatches password reset SMS / email.                                            |
| **Admissions**        | `ApplicationSubmittedEvent`      | `tenant_id`, `application_id`, `applicant_phone`       | **Communication:** Sends SMS confirmation with application tracking ID.                              |
|                       | `ApplicantAdmittedEvent`         | `tenant_id`, `application_id`, `admitted_class_id`     | **Student Information:** Auto-provisions `Student` record, assigns roll, and creates parent profile. |
| **Student Info**      | `StudentProfileUpdatedEvent`     | `tenant_id`, `student_id`, `changed_fields`            | **Platform Core:** Appends encrypted audit record; synchronizes ID card generators.                  |
|                       | `StudentStatusChangedEvent`      | `tenant_id`, `student_id`, `old_status`, `new_status`  | **Fees & Finance, Transport, Hostel:** Pauses recurring billing if student is suspended/withdrawn.   |
| **Student Lifecycle** | `StudentPromotedEvent`           | `tenant_id`, `student_id`, `from_class`, `to_class`    | **Academic Structure, Fees:** Generates next session enrollment and updates base fee structure.      |
|                       | `TransferCertificateIssuedEvent` | `tenant_id`, `student_id`, `certificate_serial`        | **Student Info, Library, Hostel:** Marks student as departed; verifies all clearances.               |
| **Attendance**        | `StudentAbsenteeEvent`           | `tenant_id`, `student_id`, `shift_id`, `timestamp`     | **Communication:** Dispatches automated absenteeism SMS to guardians within 15 minutes.              |
|                       | `StaffCheckInLateEvent`          | `tenant_id`, `staff_id`, `late_minutes`                | **HR, Payroll:** Records late penalty for month-end payroll deduction.                               |
| **Exams & Results**   | `MarksEntryLockedEvent`          | `tenant_id`, `exam_schedule_id`, `teacher_id`          | **Exams & Results:** Freezes marks entry; notifies department head for moderation.                   |
|                       | `ReportCardPublishedEvent`       | `tenant_id`, `exam_term_id`, `class_id`                | **Communication:** Dispatches push notification and SMS to guardians with report download link.      |
| **Homework**          | `HomeworkAssignedEvent`          | `tenant_id`, `assignment_id`, `class_section_id`       | **Communication:** Sends push notification to enrolled students and guardians.                       |
| **Fees & Finance**    | `InvoiceGeneratedEvent`          | `tenant_id`, `invoice_id`, `student_id`, `amount`      | **Communication:** Sends monthly billing SMS and PWA notification to guardian.                       |
|                       | `FeePaymentCollectedEvent`       | `tenant_id`, `invoice_id`, `amount_poisha`, `method`   | **Full Accounting:** Generates balanced double-entry journal voucher in General Ledger.              |
|                       | `FeeOverdueTriggeredEvent`       | `tenant_id`, `invoice_id`, `student_id`, `fine_poisha` | **Communication, Exams:** Sends reminder; flags admit card generation if configured.                 |
| **Full Accounting**   | `JournalVoucherPostedEvent`      | `tenant_id`, `voucher_id`, `voucher_number`            | **Reporting:** Recalculates trial balance and financial dashboard caches.                            |
| **Payroll**           | `PayrollDisbursedEvent`          | `tenant_id`, `payroll_run_id`, `total_net_poisha`      | **Full Accounting:** Debits Staff Salary Expense and credits Bank Disbursing Account.                |
| **HR**                | `StaffLeaveApprovedEvent`        | `tenant_id`, `employee_id`, `leave_dates`              | **Timetable:** Automatically flags substitute teacher allocation workflow.                           |
| **Library**           | `BookOverdueEvent`               | `tenant_id`, `circulation_id`, `student_id`, `fine`    | **Fees & Finance:** Adds library overdue fine line item to upcoming monthly student invoice.         |
| **Transport & GPS**   | `StudentBoardedVehicleEvent`     | `tenant_id`, `student_id`, `vehicle_id`, `stop_id`     | **Communication:** Sends real-time PWA push notification to guardian.                                |
|                       | `VehicleDelayBroadcastEvent`     | `tenant_id`, `route_id`, `delay_minutes`, `reason`     | **Communication:** Dispatches batch push notification to all route guardians.                        |
| **Hostel**            | `HostelGatePassApprovedEvent`    | `tenant_id`, `gate_pass_id`, `student_id`              | **Visitor / Security Gate:** Authorizes resident departure at security checkpoint terminal.          |
| **Canteen POS**       | `CanteenTransactionEvent`        | `tenant_id`, `student_id`, `amount_poisha`, `items`    | **Inventory, Accounting:** Depletes canteen inventory; credits canteen revenue ledger.               |
| **Device Integr.**    | `DevicePunchReceivedEvent`       | `tenant_id`, `device_id`, `card_rfid`, `timestamp`     | **Attendance, Device:** Deduplicates raw punch and passes to student/staff attendance engine.        |
| **Subscription**      | `SaaSInvoiceDueEvent`            | `tenant_id`, `amount_poisha`, `due_date`               | **Platform Core:** Sends billing reminder to institutional owner; checks quota lockouts.             |

---

## 4. Multi-Tenancy Architecture

The platform implements a **Pooled Multi-Tenant Architecture with Row-Level Security (RLS)** as the default, engineered with an abstraction layer that permits seamless migration of enterprise/premium tenants to dedicated databases.

```mermaid
flowchart TD
    subgraph RequestContext["HTTP Request Context"]
        Req["Incoming Request (Host: scholars.campus.edu.bd)"]
        ExtractTenant["Tenant Context Middleware"]
        ALS["Node.js AsyncLocalStorage"]
    end

    subgraph PoolManagement["Database Connection Pool (PgBouncer)"]
        AppUser["DB Role: app_user (RLS Forced)"]
        SetContext["SET LOCAL app.current_tenant_id = 'tenant-uuid'"]
        QueryExec["Execute Application Query"]
    end

    subgraph PostgreSQLRLS["PostgreSQL RLS Engine"]
        PolicyCheck{"RLS Policy Check: tenant_id = current_setting()"}
        Allow["Allow Read / Write"]
        Deny["Deny / Return Empty"]
    end

    Req --> ExtractTenant
    ExtractTenant -->|Resolve via Subdomain/Host/JWT| ALS
    ALS --> AppUser
    AppUser --> SetContext
    SetContext --> QueryExec
    QueryExec --> PolicyCheck
    PolicyCheck -->|Tenant Matches| Allow
    PolicyCheck -->|Cross-Tenant Mismatch| Deny
```

### 4.1 Tenant Resolution Pipeline

The tenant resolution interceptor operates before request routing:

1. **Resolution Priority:**
   - _Custom Domain:_ Checked against verified custom domains in Redis cache (e.g., `portal.scholarschool.edu.bd`).
   - _Subdomain:_ Extracted from host header (e.g., `scholars.smartcampus.com.bd` -> `scholars`).
   - _JWT Claims:_ For mobile API/PWA clients, the signed `tenant_id` claim in the verified access token is matched against the resolved host context.
   - _System Scope:_ Super Admin operations use a dedicated system-level host with explicit tenant targeting parameters.
2. **Context Storage:** Stored in Node.js `AsyncLocalStorage`, providing non-leaking contextual access to `tenant_id`, `institution_type`, and `plan_tier` throughout the call stack without passing parameters.

### 4.2 Row-Level Security (RLS) Strategy & Database Roles

The database utilizes three dedicated PostgreSQL roles:

- `migration_user`: Used solely during deployment migrations. Holds DDL permissions; bypasses RLS (`BYPASSRLS`).
- `app_user`: Used by the NestJS application pool. DML permissions only (`SELECT`, `INSERT`, `UPDATE`, `DELETE`); RLS is strictly enforced (`NOBYPASSRLS`).
- `readonly_user`: Used for analytical querying and reporting replicas; RLS strictly enforced.

#### Standard RLS Policy Implementation Pattern

Every tenant-owned table is configured with:

```sql
-- Enforce RLS
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE students FORCE ROW LEVEL SECURITY;

-- Security Policy
CREATE POLICY tenant_isolation_policy ON students
    FOR ALL
    TO app_user
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

### 4.3 Safe Tenant Context in Background Workers

Background workers (BullMQ) operate outside the HTTP request lifecycle. To prevent cross-tenant data pollution:

1. Every job payload **must** include `tenant_id` as a mandatory envelope field.
2. The BullMQ Worker wrapper initializes `AsyncLocalStorage` with the job's `tenant_id`.
3. Before executing job logic, the database transaction runner checks out a connection and sets:
   `SELECT set_config('app.current_tenant_id', :tenantId, true);`
4. The transaction executes in a localized `SERIALIZABLE` or `READ COMMITTED` boundary, and the connection is reset upon release back to the pool.

### 4.4 Enterprise Tenant Migration to Dedicated Database

When a Premium institution reaches enterprise scale (e.g., 10,000+ students, heavy CCTV/biometric load) and contracts for a dedicated database:

1. **Dynamic Tenant Connection Resolver:** The application data source layer checks a Redis routing table:
   `tenant:{tenant_id}:db_routing -> { host: "db-dedicated-01.internal", db: "campus_scholars" }`
   If unassigned, it defaults to the shared pool.
2. **Extraction & Migration Routine:**
   - Put tenant into read-only maintenance mode (`tenant.status = 'MAINTENANCE'`).
   - Execute selective dump using PostgreSQL `COPY`:
     `COPY (SELECT * FROM table WHERE tenant_id = '...') TO STDOUT;`
   - Restore dumped dataset into dedicated database schema.
   - Update Redis routing table to point to the dedicated database cluster.
   - Clear maintenance flag and resume traffic. Zero code changes required in domain modules.

---

## 5. Authentication, Authorization & Identity

Security and authorization enforce a **Deny-by-Default** posture across all API endpoints.

```mermaid
sequenceDiagram
    autonumber
    actor User as User (Staff / Guardian)
    participant Client as Next.js PWA Client
    participant API as NestJS Auth Guard
    participant Redis as Redis Token Store
    participant DB as PostgreSQL (Users Table)

    User->>Client: Enter Email/Phone & Argon2id Password
    Client->>API: POST /api/v1/auth/login (with Device Fingerprint)
    API->>DB: Query User by identifier (RLS Context: System/Tenant)
    DB-->>API: Return User Hash & MFA Status
    API->>API: Verify Password with Argon2id

    alt MFA Enabled (Admin / Accountant / Super Admin)
        API-->>Client: HTTP 403 (MFA Challenge Required + Temp Token)
        User->>Client: Enter 6-digit TOTP Code
        Client->>API: POST /api/v1/auth/mfa-verify (Temp Token + TOTP)
        API->>API: Validate TOTP against encrypted secret
    end

    API->>API: Generate Access Token (JWT - 15 min lifetime)
    API->>API: Generate Cryptographic Refresh Token (UUID v4)
    API->>Redis: Store Refresh Token Hash + Device Fingerprint
    API-->>Client: Set HttpOnly, Secure, SameSite=Strict Cookie (Refresh Token)<br/>JSON Body: Access Token
```

### 5.1 Token Lifecycle & Refresh Token Rotation

- **Access Tokens (JWT):** Short-lived (15 minutes). Contains `sub` (user_id), `tenant_id`, `roles`, `permissions`, and `session_id`. Signed with asymmetric RSA-256 (RS256) or Ed25519.
- **Refresh Tokens:** Long-lived (7 days). Stored exclusively in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie.
- **Automatic Reuse Detection:** Each refresh token can be exchanged exactly once. When used, it is revoked, and a new token pair is issued. If a revoked refresh token is presented, the system treats it as token theft, immediately revoking **all** sessions for that user and dispatching an emergency security alert.

### 5.2 Permission Model & Object-Level Access Control

Authorization operates in two successive validation layers:

```
[ Incoming Request ]
         │
         ▼
[ Layer 1: RBAC Guard ] ──▶ Evaluates: Does user have 'exams.marks.update'?
         │ (Pass)
         ▼
[ Layer 2: Object-Level Guard ] ──▶ Evaluates Ownership & Domain Context:
                                     - Is this Teacher assigned to this Subject & Section?
                                     - Is this Guardian linked to this specific Student ID?
         │ (Pass)
         ▼
[ Controller Execution ]
```

1. **Role-Based Access Control (RBAC):** Every route is annotated with granular permissions (e.g., `@RequirePermissions(Permission.ATTENDANCE_MARK)`). Permissions are bound to tenant-defined or system roles.
2. **Object-Level Access Rules (ABAC / Ownership):**
   - _Class Teacher Rule:_ A teacher can only submit attendance or enter marks for class sections explicitly mapped in `ClassSubjectAllocation` or `Section.class_teacher_id`.
   - _Guardian Scoping:_ Guardians can only retrieve records where `StudentGuardianMap` explicitly links their `guardian_id` to the requested `student_id`.
   - _IDOR Defense:_ Object IDs passed in request parameters are always queried in conjunction with `tenant_id` and authorized user relationships.

### 5.3 Secure Staff Impersonation

For customer support and troubleshooting, Super Admins and Principals may impersonate users under strict governance:

- **Authorization:** Only users with `system.impersonate` permission can initiate impersonation.
- **Token Characteristics:** Emits a short-lived (10-minute) impersonation token containing:
  `{ sub: target_user_id, impersonator_id: admin_user_id, is_impersonation: true }`
- **Safeguards:**
  - Financial disbursement, password resets, and audit log deletions are disabled during impersonation.
  - Every API request executed under impersonation logs both `actor_id` (the impersonator) and `target_id` to the immutable audit log.
  - Visual banner displayed continuously in the client UI indicating an active impersonation session.

---

## 6. Data Classification & Security Controls

Because the platform processes sensitive data of minors, data is categorized into four distinct classification tiers with rigid protection controls:

| Classification   | Examples of Data Types                                                                                                                                                  | Storage Protection                                                                                                     | In-Transit Protection                                        | Masking & UI Redaction                                                                                                                                                                 | Access & Audit Rules                                                                                                                               |
| :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Public**       | Public school notices, website CMS articles, public exam routines, school location.                                                                                     | Standard PostgreSQL tables; cached on public CDN edge.                                                                 | TLS 1.3                                                      | None.                                                                                                                                                                                  | Public read; write restricted to authorized staff. Standard web access logs.                                                                       |
| **Internal**     | Classroom timetables, syllabus units, inventory stationery counts, bus route stop lists.                                                                                | Standard PostgreSQL tables with tenant RLS isolation.                                                                  | TLS 1.3                                                      | None.                                                                                                                                                                                  | Authenticated tenant users only. Monitored via standard operational logging.                                                                       |
| **Confidential** | Student exam marks, report cards, fee invoices, teacher payroll slips, staff leave logs.                                                                                | Encrypted at rest via PostgreSQL tablespace encryption (LUKS / EBS KMS).                                               | TLS 1.3                                                      | Partially masked in summary views (e.g., salary slip download requires re-auth).                                                                                                       | Restricted by RBAC and object-ownership guards. Logged in standard tenant audit logs.                                                              |
| **Restricted**   | **Student health/allergy records, psychological counseling notes, Birth Registration Number (BRN), National ID (NID), phone numbers, bank accounts, photos of minors.** | **Application-level envelope encryption (AES-256-GCM) with tenant-isolated KMS keys.** Passwords hashed with Argon2id. | TLS 1.3 with strict HSTS, Certificate Pinning on mobile PWA. | **Full masking:** Phone: `017****1234`, NID: `************5678`. Unmasking requires audited click with explicit permission. Photos accessed only via short-lived signed URLs (15 min). | **Strict zero-trust:** Super Admins cannot view unmasked without audited tenant sign-off. Every read/decrypt event logged to immutable `AuditLog`. |

---

## 7. Storage, Caching, Search, & Operational Pipelines

```mermaid
flowchart LR
    subgraph StoragePipeline["Object Storage Pipeline"]
        UploadReq["Upload Request"] --> PreSign["Presigned S3 URL (PUT)"]
        PreSign --> Antivirus["ClamAV & MIME Validation"]
        Antivirus --> StorageBucket["Encrypted S3 Bucket"]
    end

    subgraph CachingPipeline["Redis Caching Pipeline"]
        ReadReq["Read Request"] --> CacheCheck{"Cache Hit?"}
        CacheCheck -->|Yes| FastReturn["Return JSON (0.5ms)"]
        CacheCheck -->|No| DBQuery["Execute DB Query with RLS"]
        DBQuery --> SetCache["Set Tenant-Scoped Key (TTL)"]
    end

    subgraph PaymentPipeline["Payment Processing Pipeline"]
        MFSWebhook["bKash / Nagad Webhook"] --> SigCheck{"Signature Valid?"}
        SigCheck -->|Yes| IdempCheck{"Already Processed?"}
        IdempCheck -->|No| Settle["Mark Paid (Integer Minor Units)"]
        Settle --> Journal["Post Balanced GL Journal"]
    end
```

### 7.1 Object Storage Architecture

- **Technology:** S3-compatible object storage (MinIO for on-premise/hybrid, Cloudflare R2 / AWS S3 for cloud).
- **Key Hierarchy:** All object keys enforce tenant partitioning:
  `tenants/{tenant_id}/{module_name}/{year}/{uuid}.{ext}`
- **Upload Pattern:** Direct-to-storage presigned URLs. The application server issues an authorized `PUT` presigned URL with an expiry of 10 minutes. Files never stream through the application cluster memory.
- **Validation & Security:** Asynchronous background worker verifies file headers (magic bytes), runs antivirus scanning (ClamAV), strips EXIF metadata from uploaded images of minors, and resizes photos into optimized WebP formats.
- **Download Pattern:** Private buckets only. File access is granted solely via presigned `GET` URLs with a maximum 15-minute time-to-live (TTL).

### 7.2 Caching Strategy

- **Technology:** Redis cluster with persistent storage (AOF + RDB).
- **Namespace Isolation:** All cache keys strictly encapsulate the tenant identifier:
  `tenant:{tenant_id}:{module}:{entity}:{id}` (e.g., `tenant:4a12:academics:subjects:all`).
- **Cache Invalidation:** Event-driven invalidation. When a domain event occurs (e.g., `ClassSubjectAllocatedEvent`), the corresponding Redis namespace is purged using Redis scan/unlink patterns.
- **Session Cache:** Active user JWT permissions and tenant configuration snapshots cached with a 15-minute TTL to ensure permission revocations propagate rapidly.

### 7.3 Search Strategy

- **Technology:** PostgreSQL Full-Text Search (FTS) utilizing `tsvector`, `tsquery`, and Trigram (`pg_trgm`) indexes.
- **Bangla Localization:** Standard database UTF-8 encoding paired with a custom Unicode normalization dictionary for Bangla text, enabling fuzzy searching across student names in Bangla script and English transliteration.
- **Isolation Guarantee:** Search queries always append `WHERE tenant_id = current_setting('app.current_tenant_id')::uuid` to ensure complete cross-tenant search isolation at index level without requiring an external multi-tenant search cluster (e.g., Elasticsearch).

### 7.4 Notification Pipeline

- **Multi-Channel Dispatch:** Ingests domain events and routes across SMS (primary channel for Bangladesh), WebPush / Mobile PWA push notifications, and Email.
- **SMS Gateway Abstraction:** Unified adapter supporting major Bangladeshi telco aggregators (Teletalk, Grameenphone, Banglalink, Robi) with automatic failover routing if an aggregator experiences gateway latency > 5 seconds.
- **Rate Limiting & DND Enforcement:** Restricts non-emergency SMS dispatches between 10:00 PM and 7:00 AM (Asia/Dhaka). Emergency closure notices bypass DND via explicit Principal overrides.
- **Bangla Encoding:** Auto-detects Unicode character sets, calculates multi-part SMS concatenation costs accurately, and stores charges in integer Poisha.

### 7.5 Payment Processing Pipeline

- **Supported Rails:** Direct API integration with Bangladeshi Mobile Financial Services (MFS): bKash Checkout, Nagad, Rocket, and SSLCommerz payment gateway.
- **Cryptographic Verification:** Inbound payment webhooks verify HMAC-SHA256 signatures against registered gateway secrets before processing.
- **Idempotency Guarantee:** Every transaction enforces a unique `gateway_transaction_id` unique constraint in PostgreSQL. Duplicate webhook deliveries are acknowledged with HTTP 200 without executing secondary balance adjustments.
- **Server-Side Financial Authority:** Invoices cannot be settled based on client-supplied amounts; payment verification queries the gateway's server-to-server inquiry endpoint to verify exact minor-unit currency amounts.
- **Automated Accounting Bridge:** Upon verification, the `FeePaymentCollectedEvent` automatically posts a balanced double-entry journal voucher to the Full Accounting module.

---

## 8. Offline & Device Sync Architecture for IoT Hardware

Campus environments in Bangladesh experience recurring power outages and intermittent internet connectivity. The platform deploys a resilient **Local Bridge Agent** topology for biometric turnstiles, fingerprint readers, and RFID scanners.

```mermaid
flowchart TD
    subgraph CampusSite["Physical Campus Network (Local LAN)"]
        HardwareTerminals["ZKTeco / Hikvision Terminals (Biometric & RFID)"]

        subgraph BridgeAgent["Campus IoT Bridge Daemon (Go / Node.js)"]
            ProtocolDriver["Hardware Driver (ZKTeco SDK / ISAPI)"]
            LocalQueue[("Encrypted Local SQLite Store")]
            SyncEngine["Bi-Directional Sync Engine"]
        end
    end

    subgraph CloudPlatform["Cloud Application Platform"]
        DeviceAPI["Device Integration Ingress (mTLS)"]
        RawPunchTable["PostgreSQL Raw Punch Buffer"]
        AttendanceEngine["Attendance Domain Processor"]
    end

    HardwareTerminals -->|Raw TCP / Wiegand / RS485| ProtocolDriver
    ProtocolDriver -->|Buffer Punches| LocalQueue
    LocalQueue --> SyncEngine

    SyncEngine -->|HTTPS POST Batch / mTLS| DeviceAPI
    DeviceAPI --> RawPunchTable
    RawPunchTable --> AttendanceEngine

    DeviceAPI -.->|Downlink: User RFID & Whitelist Updates| SyncEngine
    SyncEngine -.->|Upload Credentials to Memory| HardwareTerminals
```

### 8.1 Local Campus Bridge Agent Design

- **Form Factor:** Lightweight daemon (written in Go or Node.js) packaged as a Docker container or standalone service deployed on an on-campus gateway PC or Raspberry Pi connected to the biometric device LAN.
- **Hardware Protocol Drivers:** Communicates with physical terminals via manufacturer SDKs (e.g., ZKTeco standalone SDK, Hikvision ISAPI, Dahua, or generic Wiegand/RS485-to-IP bridges).
- **Local Persistence Buffer:** Raw punch events are immediately written to an encrypted, local SQLite database on the bridge agent with monotonic sequence numbers.

### 8.2 Bi-Directional Synchronization Protocol

1. **Uplink (Punches to Cloud):**
   - Bridge agent batches un-synced punches (up to 100 per payload) and dispatches them via HTTPS POST to the cloud platform using mutual TLS (mTLS) and an authorized device token.
   - If internet connectivity is interrupted, the bridge agent continues logging punches to the local SQLite database for up to 30 days of offline operation.
   - Once internet connectivity is restored, the sync engine executes exponential-backoff batch transmission without dropping a single event.
2. **Downlink (Card & Biometric Provisioning):**
   - When a student or staff member is issued a new RFID card or biometric credential, the cloud registers the update.
   - The bridge agent polls the downlink queue (or listens via WebSockets/SSE), retrieves the credential payload, and flashes the terminal memory over the local LAN.

### 8.3 Ingestion Idempotency & Clock Drift Mitigation

- **Idempotent Deduplication:** The cloud `RawPunchLog` table enforces a composite uniqueness constraint:
  `UNIQUE(tenant_id, device_id, card_rfid, punch_timestamp)`. Duplicate or replayed punches within a 60-second window are discarded gracefully.
- **Clock Drift Correction:** Hardware terminals are vulnerable to RTC clock drift. The bridge agent synchronizes device clocks against cloud NTP servers hourly. Any punch payload transmits both the raw terminal timestamp and the bridge agent's monotonic ingestion timestamp to resolve discrepancies.

---

## 9. Scalability Engineering: 500 Tenants & 500,000 Students

To comfortably sustain 500 institutional tenants and 500,000 active students, the system is engineered around realistic traffic patterns in Bangladeshi education.

### 9.1 Workload Profile & Peak Traffic Metrics

- **Morning Attendance Spike (8:00 AM – 9:30 AM):** 500,000 students arriving over 90 minutes results in approximately **95 to 150 punch transactions per second (TPS)**, peaking at 400 TPS during morning bell rushes.
- **SMS Dispatch Burst:** 20,000 to 50,000 absentee SMS alerts queued and dispatched within a 15-minute window following the start of classes.
- **Term Report Card Publication Day:** Up to 150,000 concurrent guardians accessing the portal and downloading 1.5 MB PDF transcripts over a 4-hour window.

### 9.2 Database Scaling & Table Partitioning

1. **Connection Pooling:** PgBouncer deployed in transaction-pooling mode in front of PostgreSQL, keeping active database connection counts under 300 while serving thousands of application worker threads.
2. **Read/Write Splitting:**
   - Primary PostgreSQL instance handles transactional writes (`INSERT`, `UPDATE`, `DELETE`).
   - Two Read Replicas serve read-heavy workloads (report card generation, guardian dashboard views, historical audit queries).
3. **Declarative PostgreSQL Table Partitioning:** Massive tables are partitioned natively by range (monthly) or hash:
   - `daily_attendance`: Partitioned by `academic_year_id` and monthly ranges.
   - `student_mark_entries`: Partitioned by `academic_year_id`.
   - `raw_punch_logs`: Partitioned monthly; historical partitions older than 90 days are archived to object storage cold tiers.
   - `audit_logs`: Partitioned quarterly.

### 9.3 Compute & Queue Sizing

- **NestJS API Cluster:** 8 to 12 stateless API container instances running across Docker / Kubernetes nodes with horizontal auto-scaling (HPA) based on CPU utilization and HTTP request latency (> 250ms triggers scale-out).
- **BullMQ Queue Sharding:** Dedicated Redis queue instances partitioned by workload type:
  - _Queue 1 (High Priority):_ Real-time device punches and emergency SMS.
  - _Queue 2 (Standard):_ Monthly billing runs, push notifications.
  - _Queue 3 (Compute Intensive):_ PDF report card rendering and government compliance aggregation.
- **Report Card Offloading:** Headless Chrome PDF generation (Puppeteer) runs in dedicated, auto-scaling worker pools with ephemeral memory recycling to prevent memory leak degradation.

---

## 10. Architecture Decision Records (ADR) Summary

Comprehensive Architecture Decision Records have been authored and archived in the [docs/architecture/adr/](file:///D:/Node%20Project/School_Management_System/docs/architecture/adr/) directory:

1. [0001-modular-monolith-vs-microservices.md](file:///D:/Node%20Project/School_Management_System/docs/architecture/adr/0001-modular-monolith-vs-microservices.md): Decision to adopt a Modular Monolith over Microservices to minimize operational complexity, eliminate distributed transaction overhead, and simplify tenant RLS boundary enforcement while maintaining strict domain encapsulation.
2. [0002-shared-database-vs-schema-per-tenant.md](file:///D:/Node%20Project/School_Management_System/docs/architecture/adr/0002-shared-database-vs-schema-per-tenant.md): Decision to implement a Shared Database with PostgreSQL Row-Level Security (RLS) rather than a Schema-per-Tenant or Database-per-Tenant approach, maximizing resource utilization across 500+ tenants while avoiding database migration connection pool exhaustion.
3. [0003-queue-technology.md](file:///D:/Node%20Project/School_Management_System/docs/architecture/adr/0003-queue-technology.md): Decision to leverage Redis with BullMQ instead of Kafka or RabbitMQ, reducing infrastructural footprint and enabling native TypeScript job serialization, delayed jobs, and priority queues.
4. [0004-file-storage-choice.md](file:///D:/Node%20Project/School_Management_System/docs/architecture/adr/0004-file-storage-choice.md): Decision to utilize S3-Compatible Object Storage (MinIO / Cloudflare R2) with presigned URLs rather than local disk storage or database BLOBs, ensuring secure, tenant-scoped storage and unburdening application servers.
5. [0005-search-approach.md](file:///D:/Node%20Project/School_Management_System/docs/architecture/adr/0005-search-approach.md): Decision to leverage PostgreSQL Full-Text Search with Trigram (`pg_trgm`) and Bangla Unicode support instead of an external Elasticsearch cluster, eliminating data synchronization pipelines and upholding database RLS search security.

---

## 11. Explicit Architectural Assumptions

1. **Database Platform:** PostgreSQL 16+ is assumed as the core relational engine to take full advantage of native declarative table partitioning improvements, optimized RLS query plans, and parallel index builds.
2. **Hosting Infrastructure:** The system is assumed to run within containerized environments (Docker Compose / Kubernetes) on infrastructure with low-latency network interconnects (< 2ms) between the application servers, Redis cluster, and PostgreSQL primary.
3. **Bangla Text Representation:** It is assumed that all student names, guardian details, and circular text are transmitted and stored in normalized Unicode (UTF-8), requiring application-level normalization (NFC) prior to database insertion.
4. **Telecom Gateway Latency:** It is assumed that local Bangladeshi SMS gateways may experience unpredictable queue latencies (10 to 60 seconds during peak hours); therefore, all SMS calls are asynchronous, non-blocking background queue tasks.
5. **Physical Hardware Diversity:** It is assumed that schools utilize heterogeneous biometric hardware from diverse vendors (predominantly ZKTeco and Hikvision), mandating an abstracted, protocol-agnostic local bridge agent architecture.
