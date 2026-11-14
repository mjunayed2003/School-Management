# ADR 0003: Queue and Asynchronous Task Processing Technology

- **Status:** Accepted
- **Date:** 2026-11-15
- **Author:** System Architecture Team

---

## 1. Context and Problem Statement

The Smart Campus Management Platform relies extensively on asynchronous background processing to handle bursty educational workloads:

- Rapid dispatch of morning attendance absentee SMS messages (up to 50,000 messages in 15 minutes).
- Heavy computation and PDF rendering of academic report cards during term-end periods.
- Ingestion and deduplication of high-frequency biometric and RFID punches from hardware bridge agents.
- Automated monthly recurring tuition fee invoice generation on the 1st of every month.
- Delayed tasks, such as reminder notifications, session timeout evaluations, and payment reconciliation retries.

We need a battle-tested queue technology that integrates natively with our NestJS/TypeScript stack, delivers sub-millisecond job enqueue latencies, supports delayed/scheduled jobs and rate-limited queues, and minimizes operational infrastructure overhead.

---

## 2. Considered Options

### Option 1: Apache Kafka

- _Description:_ Distributed event streaming platform designed for high-throughput, partitioned event logs.
- _Pros:_
  - Massive throughput capabilities (millions of events per second).
  - Long-term event retention and replayability.
- _Cons:_
  - Substantial operational footprint (requires ZooKeeper/KRaft cluster, high memory requirements, complex partition management).
  - Lacks native support for arbitrary delayed or scheduled execution (e.g., "send this SMS in exactly 45 minutes").
  - Excessive operational complexity for our projected 500-tenant scale.

### Option 2: RabbitMQ (AMQP)

- _Description:_ Traditional enterprise message broker supporting complex exchange routing and queue topologies.
- _Pros:_
  - Mature AMQP routing paradigms (topic, fanout, direct).
  - Strong message delivery acknowledgments and dead-letter exchanges.
- _Cons:_
  - Erlang runtime introduces distinct monitoring and operational requirements.
  - Delayed message exchanges require specialized plugins.
  - Lacks a first-class, type-safe TypeScript/NestJS management ecosystem comparable to BullMQ.

### Option 3: PostgreSQL-Based Queues (e.g., pg-boss, Graphile Worker)

- _Description:_ Leverage PostgreSQL tables with `SKIP LOCKED` rows to simulate message queues.
- _Pros:_
  - Zero additional infrastructure (uses the existing database).
  - Enqueueing jobs can participate in the same ACID transaction as the business entity update.
- _Cons:_
  - Severe database write amplification: high-frequency queue activity (hundreds of punches per second, tens of thousands of SMS jobs) generates heavy table bloat and WAL volume, degrading relational query performance.
  - Limited real-time pub/sub capabilities compared to in-memory brokers.

### Option 4: Redis with BullMQ (Selected)

- _Description:_ In-memory data store leveraging BullMQ, a modern TypeScript/Node.js distributed queue library built on Redis streams and Lua scripts.
- _Pros:_
  - **Unified Stack:** Reuses the existing Redis infrastructure already deployed for session management and distributed caching.
  - **First-Class NestJS Ecosystem:** Native `@nestjs/bullmq` integration with strongly typed job processors, event listeners, and lifecycle hooks.
  - **Advanced Queue Primitives:** Native support for delayed jobs, exponential backoff retries, rate-limiting (e.g., throttling SMS jobs to match telco gateway rate limits), job priority tiers, and parent-child job workflows.
  - **Ultra-Low Latency:** In-memory queue operations execute in sub-millisecond times, comfortably sustaining morning attendance bursts.
- _Cons:_
  - Volatile memory: requires properly configured Redis persistence (AOF with `appendfsync everysec` and RDB snapshots) to prevent job loss during unexpected Redis crashes.

---

## 3. Decision Outcome

**Chosen Option:** **Option 4: Redis with BullMQ**.

We select **BullMQ on Redis** as the standardized asynchronous queue and background worker technology for the platform. Multiple named queues will be established to isolate workloads:

1. `queue.critical`: Biometric punches and urgent emergency notices.
2. `queue.communication`: Standard SMS and push notifications with telco rate-limiting.
3. `queue.billing`: Automated fee generation and payment reconciliation.
4. `queue.reports`: Long-running PDF transcript and government export compilation.

---

## 4. Consequences and Mitigations

### Positive Consequences

- **Operational Simplicity:** Avoids introducing new infrastructure daemons; Redis serves caching, session locking, and queuing simultaneously.
- **Developer Productivity:** Full TypeScript typing across job payloads and worker processors with seamless DTO serialization.
- **Graceful Degradation:** Worker concurrency can be tuned dynamically per queue without affecting API server response times.

### Negative Consequences & Mitigations

- **Memory Exhaustion on Redis:**
  - _Mitigation:_ Completed and failed jobs are configured with aggressive retention limits (`removeOnComplete: 1000`, `removeOnFail: 5000`). Large payload blobs (such as report PDFs or CSV files) are never passed in the job payload; the job payload contains only metadata and S3 storage keys.
- **Persistence & Reliability:**
  - _Mitigation:_ Redis is configured with Append-Only File (`AOF`) logging with `appendfsync everysec` alongside regular RDB backups, ensuring maximum potential job loss during an abrupt crash is bounded to < 1 second of enqueued data.

---

## 5. Explicit Assumptions

1. Redis 7.0 or higher is deployed in a high-availability configuration (Redis Sentinel or Redis Cluster) with sufficient RAM allocated for peak queue spikes.
2. Background workers run in dedicated worker containers decoupled from the user-facing HTTP NestJS API servers to ensure CPU-intensive jobs do not starve incoming HTTP requests.
3. Every job payload contains `tenant_id` to allow the worker wrapper to re-establish the appropriate PostgreSQL Row-Level Security context before executing database interactions.
