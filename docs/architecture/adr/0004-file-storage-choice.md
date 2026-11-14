# ADR 0004: File and Object Storage Architecture

- **Status:** Accepted
- **Date:** 2026-11-15
- **Author:** System Architecture Team

---

## 1. Context and Problem Statement

The Smart Campus Management Platform manages large volumes of binary files:

- Sensitive documents: birth certificates, parent National IDs (NID), teacher employment contracts.
- Photos of minors: student profile pictures and ID card images.
- Academic deliverables: teacher lecture notes, student homework worksheet uploads (photos/PDFs).
- Generated artifacts: bilingual report card transcripts, payment vouchers, thermal receipt PDFs, and statutory government export files.

We must select an object storage architecture that guarantees:

- Strict tenant data isolation.
- Secure access controls (photos of minors and legal documents must never be publicly indexable).
- Zero storage bottleneck on application servers (stateless app servers).
- High bandwidth efficiency (preventing heavy file uploads and downloads from consuming application server RAM and CPU).
- Portability across cloud environments (AWS, Cloudflare R2) and local Bangladeshi on-premise / private cloud deployments (MinIO).

---

## 2. Considered Options

### Option 1: Local Filesystem Storage (Server Disk / NFS Mount)

- _Description:_ Upload files directly through the NestJS application server and write them to a local directory or shared Network File System (NFS) mount.
- _Pros:_
  - Simple to understand during early development.
  - No external storage service dependencies.
- _Cons:_
  - Breaks application server statelessness: prevents simple auto-scaling across multiple container instances unless complex NFS/CIFS mounts are managed.
  - Heavy resource consumption: file streams pass through Node.js process memory, risking event-loop blocking and memory leaks under concurrent file uploads.
  - Severe backup complexity: synchronizing and snapshotting millions of small files on a shared disk is error-prone.

### Option 2: Database BLOB Storage (PostgreSQL `BYTEA` / Large Objects)

- _Description:_ Store binary files directly inside PostgreSQL database tables as `BYTEA` columns.
- _Pros:_
  - Unified backups: files and metadata are backed up in the same database snapshot.
  - Direct protection under PostgreSQL Row-Level Security (RLS) policies.
- _Cons:_
  - Massive database bloat: database size explodes into terabytes rapidly, degrading buffer pool caching, vacuuming, and replication performance.
  - High latency: streaming large binary files through database connections consumes scarce connection pool slots.

### Option 3: S3-Compatible Object Storage with Direct Presigned URLs (Selected)

- _Description:_ Deploy an S3-compatible object storage layer (MinIO for self-hosted / private cloud, Cloudflare R2 or AWS S3 for public cloud). The application server never handles file streams; instead, it generates short-lived, cryptographically signed presigned URLs for both uploads (`PUT`) and downloads (`GET`).
- _Pros:_
  - **Stateless API Cluster:** Files stream directly between the client browser/PWA and the S3 storage endpoint, completely bypassing application server memory and network interfaces.
  - **Zero Egress Costs (with Cloudflare R2 / MinIO):** Cost-effective distribution of high-volume student homework photos and report card PDFs.
  - **Strict Access Control:** All buckets are private. Access is mediated exclusively through time-limited (10–15 minute) presigned URLs issued only after RBAC and object-ownership validation.
  - **Tenant Namespace Partitioning:** Object keys enforce tenant partitioning:
    `tenants/{tenant_id}/{module}/{year}/{uuid}.{ext}`
  - **Standardized S3 API:** Seamless portability between local private clouds (using MinIO) and hyperscalers (AWS S3, Google Cloud Storage, Cloudflare R2).
- _Cons:_
  - Presigned upload workflows require client coordination (client requests upload URL -> client uploads directly to S3 -> client confirms upload completion to API).
  - Storage-level RLS does not exist natively; security depends on the application's presigned URL generation logic.

---

## 3. Decision Outcome

**Chosen Option:** **Option 3: S3-Compatible Object Storage with Presigned URLs**.

We adopt an S3-compatible storage strategy using **MinIO** for local/on-premise deployments and **Cloudflare R2 / AWS S3** for managed cloud deployments.

Files are organized in private buckets with tenant-prefixed storage keys. Direct client uploads and downloads are mediated via presigned URLs. Asynchronous BullMQ workers handle MIME-type verification, ClamAV antivirus scanning, EXIF stripping, and WebP thumbnail optimization.

---

## 4. Consequences and Mitigations

### Positive Consequences

- **API Performance & Scalability:** Application servers remain ultra-lightweight and stateless, focusing strictly on business logic and JSON APIs.
- **Security for Minors:** Student photos and legal identification records are inaccessible from the public internet without an active, audited, signed URL.
- **Storage Cost Control:** Object storage pricing is an order of magnitude cheaper than database or SSD block storage.

### Negative Consequences & Mitigations

- **Orphaned File Accumulation:** If a user requests a presigned upload URL and uploads a file to S3 but fails to complete the form submission in the application:
  - _Mitigation:_ S3 lifecycle rules automatically delete files in the `uploads/temporary/` prefix if they are not confirmed and moved to the permanent `tenants/{tenant_id}/` prefix within 24 hours.
- **Malicious File Uploads:**
  - _Mitigation:_ Before marking an uploaded file as confirmed, a background worker inspects file magic bytes (preventing executable masquerading as a JPEG/PDF) and scans the file using ClamAV.

---

## 5. Explicit Assumptions

1. The client browser and mobile PWA have direct network access to the S3 storage endpoint (or S3 storage is proxied through the edge CDN/domain).
2. The system clock across application servers and the S3 storage service is synchronized via NTP to ensure presigned URL cryptographic signatures do not fail prematurely.
3. Every file metadata record in PostgreSQL contains `tenant_id` and is protected under Row-Level Security.
