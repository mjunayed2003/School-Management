# ADR 0001: Modular Monolith vs Microservices Architecture

- **Status:** Accepted
- **Date:** 2026-11-15
- **Author:** System Architecture Team

---

## 1. Context and Problem Statement

The Smart Campus Management Platform is a multi-tenant SaaS application catering to 500+ Bangladeshi educational institutions (Kindergartens, General Schools, Madrasas, Colleges, and Polytechnics) with up to 500,000 students. The platform encompasses 34 diverse domain modules, ranging from core academics, admissions, and examinations to double-entry financial accounting, payroll, IoT biometric integrations, and government compliance reporting.

We need to choose an architectural topology that enables:

- Rapid feature velocity and unified domain modeling.
- Clean domain separation and strict access controls.
- High transactional integrity across tightly coupled workflows (e.g., student admissions converting to active enrollment, fee payments posting immediately to general ledger accounts).
- Low operational overhead and manageable DevOps complexity suitable for the engineering team.
- Strict tenant data isolation under PostgreSQL Row-Level Security (RLS).

---

## 2. Considered Options

### Option 1: Microservices Architecture

- _Description:_ Decompose the 34 modules into 10–15 independently deployable microservices (e.g., Auth Service, Academic Service, Finance Service, Attendance Service, IoT Service), each owning its separate database. Communication via gRPC, REST, and Apache Kafka.
- _Pros:_
  - Independent scaling and deployment of individual services.
  - Polyglot capability (different technologies for different services).
  - Isolated failure domains (a crash in Canteen POS does not affect Admissions).
- _Cons:_
  - Extreme operational complexity (service mesh, distributed tracing, Kubernetes cluster management).
  - Distributed data management: cross-service transactions require complex Saga patterns or 2-phase commits, leading to eventual consistency issues in double-entry financial accounting and fee collection.
  - Inability to utilize unified PostgreSQL Row-Level Security (RLS) across a single connection pool.
  - High network latency and serialisation overhead across internal RPC calls.
  - Massive infrastructure cost overhead for small and medium deployments.

### Option 2: Traditional Monolith (Unstructured)

- _Description:_ Single codebase where all controllers, services, and database models are co-located in a single application directory without formal internal boundaries. Modules can freely query and mutate any database table.
- _Pros:_
  - Easiest to bootstrap initially.
  - Zero network latency between domain operations.
- _Cons:_
  - Becomes a "Big Ball of Mud" rapidly as developer count and module count grow.
  - Hidden coupling between modules prevents refactoring and testing.
  - Breaches the architectural invariants in [AGENTS.md](file:///D:/Node%20Project/School_Management_System/backend/AGENTS.md).

### Option 3: Modular Monolith (Selected)

- _Description:_ Single deployable application (NestJS) structured into isolated domain modules. Each module maintains its own directory, DTOs, domain models, public service interfaces, and tests. Modules are forbidden from directly querying tables of other modules; they interact strictly via typed public service interfaces and asynchronous domain events.
- _Pros:_
  - High cohesion and loose coupling with strict compile-time boundaries.
  - Single database instance enabling unified PostgreSQL Row-Level Security (RLS) policies and ACID transactions across related operations (e.g., fee collection and ledger journal entries).
  - Extremely low operational overhead: single container artifact, simple CI/CD pipeline, and unified monitoring.
  - Low latency: in-process method calls instead of inter-service network hops.
  - Future-proof: cleanly delineated modules can be extracted into standalone microservices in the future if specific domains (e.g., IoT Device Processing) demand independent scaling.
- _Cons:_
  - Requires strict code reviews and linting rules to prevent developers from bypassing module boundaries or creating cyclic dependencies.
  - Shared process memory: a memory leak in one module (e.g., high-memory PDF generation) can degrade the entire application process if not properly sandboxed.

---

## 3. Decision Outcome

**Chosen Option:** **Option 3: Modular Monolith**.

We select the Modular Monolith pattern as the foundational architecture for the Smart Campus Management Platform. The platform will be deployed as a single unified NestJS application cluster backed by a shared PostgreSQL database with RLS and a shared Redis instance for caching and queuing.

---

## 4. Consequences and Mitigations

### Positive Consequences

- **Architectural Simplicity:** Drastically reduces infrastructure, networking, and deployment maintenance burdens.
- **Guaranteed Financial Consistency:** Allows atomic ACID transactions when recording fee payments and posting balancing journal vouchers to the General Ledger.
- **RLS Uniformity:** PostgreSQL RLS is uniformly applied across all tables using a single database role (`app_user`) and a single connection pool.
- **Fast Developer Onboarding:** Developers can run the entire system locally with `docker-compose up` without running dozens of distributed containers.

### Negative Consequences & Mitigations

- **Risk of Boundary Degradation:**
  - _Mitigation:_ Enforce ESLint boundary rules and TypeScript project references forbidding imports from internal module directories (`src/modules/*/[internal]`). Modules may only import from another module's `index.ts` public interface or `packages/shared`.
- **Resource Contention on Compute-Intensive Tasks:**
  - _Mitigation:_ Heavy CPU-bound or memory-bound tasks (e.g., Puppeteer PDF generation, bulk government Excel exports, and raw biometric punch streams) are offloaded to dedicated asynchronous BullMQ worker processes running in separate worker containers.

---

## 5. Explicit Assumptions

1. The development and DevOps teams maintain a single unified deployment pipeline using Docker and modern container registries.
2. The operational scale of 500 tenants and 500,000 students can be comfortably serviced by 8 to 12 stateless NestJS container instances behind an Nginx/Cloudflare reverse proxy when paired with read-replicas and Redis caching.
3. If an individual module (such as the IoT Device Ingestion service) experiences extreme traffic spikes exceeding monolith capacity, its modular boundaries are clean enough to extract it into a standalone microservice without modifying the core domain logic.
