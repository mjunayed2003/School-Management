# ADR 0005: Search Architecture & Text Retrieval Strategy

- **Status:** Accepted
- **Date:** 2026-11-15
- **Author:** System Architecture Team

---

## 1. Context and Problem Statement

Search is an essential daily capability across the Smart Campus Management Platform:

- Administrators need to instantly find students by Student ID, English name, Bangla Unicode name, roll number, or guardian mobile number.
- Teachers search for subjects, syllabus units, and lesson plans.
- Accountants look up invoices by student roll, receipt number, or bKash transaction ID.
- Librarians search book titles by author, Dewey Decimal Classification (DDC) code, and ISBN.

The search architecture must:

- Support **Bangla Unicode** text and English transliteration, including fuzzy matching and typo tolerance.
- Maintain **strict tenant isolation** without risk of cross-tenant search leakage.
- Avoid the operational overhead of running external synchronization pipelines.
- Deliver sub-50ms response times for autocomplete and search queries across 500,000 total students.

---

## 2. Considered Options

### Option 1: External Search Engine (Elasticsearch / OpenSearch)

- _Description:_ Maintain a separate Elasticsearch or OpenSearch cluster. Sync data from PostgreSQL to Elasticsearch using Change Data Capture (Debezium/Kafka) or application-level dual-writes.
- _Pros:_
  - Industry standard for high-volume, complex full-text and analytical search.
  - Rich tokenizers, stemming, and typo-tolerance algorithms.
- _Cons:_
  - Substantial operational complexity: managing a multi-node Elasticsearch cluster, JVM tuning, index lifecycle management, and shard allocation.
  - Eventual consistency lag and synchronization bugs: CDC pipelines frequently fall out of sync, leading to phantom search results or missing records.
  - Complex multi-tenant security: enforcing tenant filtering inside Elasticsearch requires careful filter queries or index-per-tenant strategies that degrade cluster health.
  - Expensive infrastructure footprint.

### Option 2: Embedded Third-Party Search SaaS / Engine (Algolia / Meilisearch)

- _Description:_ Push searchable documents to a managed cloud search service (Algolia) or self-host Meilisearch.
- _Pros:_
  - Outstanding out-of-the-box typo tolerance and search-as-you-type UX.
  - Low initial development effort.
- _Cons:_
  - High recurring subscription cost (Algolia) when indexing hundreds of thousands of student and financial records.
  - Third-party data residency concern: storing personal data of Bangladeshi minors on foreign third-party search cloud infrastructure breaches privacy and regulatory constraints.
  - Self-hosted Meilisearch adds another persistent database daemon to monitor and back up.

### Option 3: PostgreSQL Native Full-Text Search (FTS) with `pg_trgm` (Selected)

- _Description:_ Utilize PostgreSQL's built-in Full-Text Search engine (`tsvector`, `tsquery`, GIN indexes) combined with the Trigram extension (`pg_trgm`) and Unicode normalization for Bangla text.
- _Pros:_
  - **Zero Operational Overhead:** Uses the existing PostgreSQL database; no extra servers, clusters, or synchronization daemons to manage.
  - **Strict RLS Security:** Search queries automatically run through PostgreSQL Row-Level Security (`tenant_id = current_setting('app.current_tenant_id')`), guaranteeing that cross-tenant search leaks are physically impossible.
  - **Strong ACID Consistency:** Updates, insertions, and deletions are reflected in search results immediately without replication lag.
  - **Bangla & Fuzzy Support:** Trigram indexes (`gin (column gin_trgm_ops)`) provide high-performance substring and similarity searching across Bangla Unicode characters and English text alike (e.g., matching partial names or phone suffixes).
  - **Scalability Match:** In a multi-tenant system with 500,000 total students partitioned across 500 tenants, an individual tenant search operates over only 1,000 to 5,000 rows. Trigram GIN indexes over this dataset return results in under **5 milliseconds**.
- _Cons:_
  - Write penalty on GIN indexes: frequent updates to indexed text columns incur slightly higher write latency and index maintenance (mitigated by asynchronous index vacuuming).
  - Natural language stemming for complex Bangla grammatical inflections is less mature than English, requiring custom normalization functions.

---

## 3. Decision Outcome

**Chosen Option:** **Option 3: PostgreSQL Native Full-Text Search with `pg_trgm`**.

We select **PostgreSQL Full-Text Search and Trigram Indexes (`pg_trgm`)** as the primary search strategy for the platform.

All searchable entity tables will include generated `tsvector` columns and Trigram GIN indexes. Search queries will execute directly against the PostgreSQL database within the tenant's authenticated RLS session context.

---

## 4. Consequences and Mitigations

### Positive Consequences

- **Guaranteed Security:** Search results are strictly bounded by PostgreSQL RLS policies; no risk of leaking student records between institutions.
- **Instant Consistency:** When a new student is admitted or an invoice is paid, they are immediately searchable.
- **Zero Additional Infrastructure Costs:** Eliminates the need for dedicated Elasticsearch or OpenSearch infrastructure, saving thousands of dollars in hosting expenses.

### Negative Consequences & Mitigations

- **Index Sizing and Buffer Cache:**
  - _Mitigation:_ GIN indexes are applied selectively to core search fields (`first_name`, `last_name`, `student_id_number`, `phone_encrypted` search hashes, `admission_number`) rather than indexing every text column indiscriminately.
- **Bangla Normalization Discrepancies:**
  - _Mitigation:_ A standardized Unicode normalization function (`NFC`) is applied at the application DTO validation layer prior to persisting text, ensuring consistent character representation during trigram indexing and matching.

---

## 5. Explicit Assumptions

1. The PostgreSQL instance has the `pg_trgm` extension installed and enabled (`CREATE EXTENSION IF NOT EXISTS pg_trgm;`).
2. Individual tenants typically have between 200 and 10,000 students; searching within an RLS-scoped tenant dataset will comfortably complete in single-digit milliseconds.
3. Complex analytical or cross-tenant aggregations (such as platform-wide reporting by Super Admins) will execute against dedicated PostgreSQL Read Replicas during off-peak hours rather than impacting live search performance.
