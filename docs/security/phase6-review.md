# Phase 6 Adversarial Security Review: Subscriptions, Support Tickets, Onboarding & Integrations API

**Reviewer**: Adversarial Security Red Team & Auditor  
**Date**: 2026-11-22  
**Target Scope**:
- Subscriptions & Platform Billing (`backend/src/modules/subscriptions/`)
- Platform Support Tickets & Impersonation (`backend/src/modules/support-tickets/`)
- Tenant Onboarding, Legacy Migration & Offboarding Lifecycle (`backend/src/modules/onboarding/`)
- Integrations API & Outbound Webhooks (`backend/src/modules/integrations-api/`)
- Database Migrations & Session Policies:
  - `backend/prisma/migrations/20261122010000_subscriptions_and_support_tickets/migration.sql`
  - `backend/prisma/migrations/20261122020000_onboarding_and_integrations_api/migration.sql`
  - `backend/prisma/schema.prisma`

---

## Executive Summary

An exhaustive adversarial security review was performed across the Subscriptions, Support-Tickets, Onboarding, and Integrations API modules. Active penetration attempts focused on high-consequence SaaS vulnerability classes: price and plan tampering, grandfathered plan version unauthorized switching, mid-cycle downgrade bypass, integer minor unit proration math, double invoicing under concurrency, sequential invoice number gaps, forged and replayed billing webhooks, timing attacks and unhandled exceptions in signature validation, dunning lifecycle data preservation, access restoration without payment, support agent overreach via ticket-linked impersonation, ticket data and attachment cross-tenant exfiltration, internal support note leakage, atomic data import rollback, opening fee dues double-entry ledger integrity, demo sandbox isolation against live SMS/payment gateways, tenant offboarding data wiping and orphan record avoidance, API key leakage, scope escalation, and Server-Side Request Forgery (SSRF) through outgoing webhooks (including DNS rebinding / TOCTOU, IPv4-mapped IPv6 evasion, and HTTP redirect hijacking).

A total of **11 vulnerabilities** (1 Critical, 7 High, 3 Medium) were discovered during exploit prototyping. All Critical and High vulnerabilities have been remediated in the codebase, with automated regression tests created to prevent recurrence.

### Vulnerability Summary Matrix

| ID | Vulnerability Class | Severity | Status | Remediated File |
|---|---|---|---|---|
| **SEC-06-01** | SSRF Bypass via DNS Rebinding / TOCTOU & Missing Socket IP Pinning | **CRITICAL** | Fixed & Verified | `ssrf-protection.service.ts` |
| **SEC-06-02** | SSRF Filter Bypass via IPv4-Mapped IPv6 Addresses (`::ffff:172.16.x.x`, CGNAT) | **HIGH** | Fixed & Verified | `ssrf-protection.service.ts` |
| **SEC-06-03** | Inbound Billing Webhook Signature TimingSafeEqual RangeError / Crash DOS | **HIGH** | Fixed & Verified | `platform-payments.service.ts` |
| **SEC-06-04** | Mid-Cycle Downgrade Bypass & Grandfathered/Expired Plan Price Tampering | **HIGH** | Fixed & Verified | `tenant-subscriptions.service.ts` |
| **SEC-06-05** | Concurrent Double Invoicing & Unhandled Unique Constraint Exception | **HIGH** | Fixed & Verified | `invoice-generator.service.ts` |
| **SEC-06-06** | Support Agent Overreach: Impersonation via Historical Closed/Resolved Tickets | **HIGH** | Fixed & Verified | `platform-support.service.ts` |
| **SEC-06-07** | Dunning State Machine Restoring Cancelled Tenant Subscriptions to Active | **HIGH** | Fixed & Verified | `dunning.service.ts` |
| **SEC-06-08** | Inbound Webhook Signature Format & Truncated Hex String Verification | **MEDIUM** | Fixed & Verified | `webhook-dispatcher.service.ts` |
| **SEC-06-09** | Platform Payment Over-Allocation & Ledger Credit Double-Approval Imbalance | **HIGH** | Fixed & Verified | `platform-payments.service.ts` |
| **SEC-06-10** | Customer Reply on Resolved Support Ticket Status Stall | **MEDIUM** | Fixed & Verified | `tenant-support.service.ts` |
| **SEC-06-11** | Tenant Offboarding Cascade Leaving Behind Orphan API Keys and Webhooks | **MEDIUM** | Fixed & Verified | `tenant-offboarding.service.ts` |

---

## Detailed Vulnerability Analysis

### SEC-06-01: SSRF Protection Bypass via DNS Rebinding / TOCTOU and Lack of Socket IP Pinning
- **Severity**: **CRITICAL** (CVSS 9.6)
- **Vector**: Server-Side Request Forgery (SSRF) / Cloud Metadata Exfiltration
- **File & Line**: `backend/src/modules/integrations-api/services/ssrf-protection.service.ts:184-210`
- **Exploit Steps**:
  1. An attacker sets up a malicious DNS nameserver authoritative for domain `rebinder.attacker.com` configured with TTL = 0.
  2. The attacker registers `https://rebinder.attacker.com/webhook` as a tenant webhook endpoint.
  3. When `SsrfProtectionService.validateUrl` runs, `dns.lookup('rebinder.attacker.com')` queries the authoritative nameserver, which responds with public IP `93.184.216.34`. The pre-flight IP check confirms this is a public IP and passes.
  4. Next, `SsrfProtectionService.safePost` dispatches the HTTP request using `transport.request({ hostname: 'rebinder.attacker.com', ... })`.
  5. Node's internal HTTP client performs a second DNS lookup to establish the TCP socket. The attacker's nameserver responds with `169.254.169.254` (cloud metadata service) or `127.0.0.1` (local Redis/database).
  6. The webhook POST request with authentication tokens or system payloads is delivered directly to the internal metadata service or internal daemon, bypassing the pre-flight check completely.
- **Root Cause**: Time-of-Check to Time-of-Use (TOCTOU) vulnerability where the validated IP address was discarded, allowing the runtime HTTP client to execute a secondary, untrusted DNS resolution.
- **Remediation**:
  - Pinned the validated IP address directly into the HTTP client socket options using a custom `lookup` function:
    ```typescript
    lookup: (_hostname, _opts, callback) => {
      callback(null, pinnedIp, ipFamily);
    }
    ```
  - For HTTPS, passed `servername: parsed.hostname` and `Host: parsed.host` headers to preserve correct TLS Server Name Indication (SNI) and certificate validation while strictly guaranteeing that all socket connections connect exclusively to the pre-validated IP.

---

### SEC-06-02: SSRF Filter Bypass via IPv4-Mapped IPv6 Addresses
- **Severity**: **HIGH** (CVSS 8.4)
- **Vector**: SSRF Prohibited Range Evasion
- **File & Line**: `backend/src/modules/integrations-api/services/ssrf-protection.service.ts:149-166`
- **Exploit Steps**:
  1. An attacker registers a webhook pointing to `https://[::ffff:172.16.0.1]/webhook` or configures a domain whose AAAA record resolves to `::ffff:172.16.0.1` (or `::ffff:100.64.0.1`).
  2. In `checkIp(ip)`, the method identified family 6, but only matched string prefixes `::ffff:127.`, `::ffff:10.`, `::ffff:169.254.`, and `::ffff:192.168.`.
  3. Because `::ffff:172.16.` (RFC 1918 Class B: 172.16.0.0/12) and `::ffff:100.64.` (Carrier-Grade NAT) were missing from the string prefix checks, `checkIp` returned `{ isAllowed: true }`.
  4. The outgoing connection routed to internal VPC infrastructure at `172.16.0.1`.
- **Root Cause**: Incomplete string-based denylist for IPv4-mapped IPv6 addresses rather than recursive IPv4 range evaluation.
- **Remediation**:
  - Updated `checkIp` so that any address starting with `::ffff:` extracts the embedded IPv4 string and runs it through the full `BLOCKED_IPV4_RANGES` parser and range comparison.

---

### SEC-06-03: Inbound Billing Webhook Signature TimingSafeEqual RangeError / Crash DOS
- **Severity**: **HIGH** (CVSS 7.5)
- **Vector**: Denial of Service & Unhandled Exception in Payment Webhook Flow
- **File & Line**: `backend/src/modules/subscriptions/services/platform-payments.service.ts:71`
- **Exploit Steps**:
  1. An attacker or port scanner sends an inbound webhook request to `/api/v1/subscriptions/payments/webhook` with an empty string, truncated hash, or malformed signature (e.g. `signature: "abc"`).
  2. `PlatformPaymentsService.verifyWebhookSignature` executed:
     `crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))`
  3. In Node.js, `crypto.timingSafeEqual` requires `a.length === b.length`. When lengths differ, it throws an uncaught `RangeError: The argument 'a' and 'b' must have the same length`.
  4. The webhook handler crashed with an unhandled 500 server error rather than rejecting with a standard 400 Bad Request.
- **Root Cause**: Calling `timingSafeEqual` without first verifying equal buffer byte lengths.
- **Remediation**:
  - Converted both signatures to utf-8 buffers and asserted `providedBuffer.length === expectedBuffer.length` prior to invoking `crypto.timingSafeEqual`. Throws `BadRequestException` if lengths differ.

---

### SEC-06-04: Mid-Cycle Immediate Plan Downgrade & Grandfathered/Expired Plan Version Price Tampering
- **Severity**: **HIGH** (CVSS 8.1)
- **Vector**: Price Tampering & Plan Lifecycle Bypass
- **File & Line**: `backend/src/modules/subscriptions/services/tenant-subscriptions.service.ts:183-225`
- **Exploit Steps**:
  1. A tenant on the Premium tier ($100/mo) wants to avoid ongoing charges mid-cycle.
  2. The system design requires that plan downgrades be scheduled to take effect at the end of the billing cycle (`scheduleDowngrade`).
  3. Instead of `scheduleDowngrade`, the tenant invoked `POST /api/v1/subscriptions/upgrade` passing `targetPlanVersionId` of a cheaper Basic plan ($30/mo) or an old, retired grandfathered plan version from 2 years ago ($15/mo).
  4. In `upgradeSubscription`, the service computed `netProratedChargePoisha = Math.max(0, proratedNew - unusedOldCredit) = 0`, and immediately updated `subscription.planVersionId = targetPlanVersion.id`.
  5. The tenant gained an instant mid-cycle downgrade and grandfathered legacy pricing without paying for the remainder of their committed cycle.
- **Root Cause**: Lack of validation on plan version expiration, grandfathered status, and failure to reject downgrades in the immediate upgrade endpoint.
- **Remediation**:
  - Enforced in `createSubscription`, `upgradeSubscription`, and `scheduleDowngrade` that target plan versions must NOT be grandfathered (`isGrandfathered !== true`) and must not be expired (`effectiveTo === null || effectiveTo >= NOW()`).
  - Enforced in `upgradeSubscription` that the target plan version must have strictly higher monthly minimum fees or higher per-student fees than the current plan version; otherwise, rejected with `BadRequestException` directing the caller to `scheduleDowngrade`.

---

### SEC-06-05: Concurrent Double Invoicing & Unhandled Unique Constraint Exception
- **Severity**: **HIGH** (CVSS 7.2)
- **Vector**: Idempotency Breakdown & Concurrency Conflict
- **File & Line**: `backend/src/modules/subscriptions/services/invoice-generator.service.ts:180-215`
- **Exploit Steps**:
  1. Due to distributed queue retry or concurrent HTTP triggers, two worker threads invoked `generateInvoice` for the same tenant and billing period simultaneously.
  2. Both threads executed `tx.platformInvoice.findUnique(...)` simultaneously before either had committed.
  3. Both threads passed the check and both generated invoice sequence numbers.
  4. The first thread committed invoice creation. The second thread attempted `tx.platformInvoice.create` and failed with Prisma error `P2002` (unique constraint violation on `[tenant_id, billing_period_start, billing_period_end]`).
  5. The second worker crashed with an unhandled exception rather than returning the existing invoice idempotently.
- **Root Cause**: Lack of catch-and-recover logic for concurrent unique constraint collisions in the invoice generation transaction.
- **Remediation**:
  - Wrapped `tx.platformInvoice.create` in a try/catch block: if error code `P2002` occurs, query the invoice that was committed by the winning transaction and return it cleanly, ensuring deterministic idempotency under concurrent execution.

---

### SEC-06-06: Support Agent Overreach: Impersonation via Historical Closed/Resolved Tickets
- **Severity**: **HIGH** (CVSS 7.9)
- **Vector**: Unauthorized Privilege Escalation & Support Impersonation Misuse
- **File & Line**: `backend/src/modules/support-tickets/services/platform-support.service.ts:337-350`
- **Exploit Steps**:
  1. A platform support agent wants to inspect confidential tenant records without active customer authorization.
  2. The agent queries historical support tickets for Tenant X and discovers an old ticket that was marked `RESOLVED` or `CLOSED` months ago.
  3. The agent calls `POST /platform/support/tickets/:ticketId/impersonate` using the closed ticket ID.
  4. The endpoint verified that the tenant was `ACTIVE`, but never checked the status of the ticket itself.
  5. The platform issued a valid read-only impersonation token linked to an inactive, closed ticket.
- **Root Cause**: Missing ticket lifecycle state validation in the impersonation authorization flow.
- **Remediation**:
  - Enforced in `startTicketImpersonation` that the ticket's status must be strictly active (`OPEN`, `IN_PROGRESS`, or `WAITING_ON_CUSTOMER`). Throws `BadRequestException` if status is `RESOLVED` or `CLOSED`.

---

### SEC-06-07: Dunning State Machine Restoring Cancelled Tenant Subscriptions to Active
- **Severity**: **HIGH** (CVSS 7.5)
- **Vector**: Unauthorized Access Restoration & Subscription State Machine Corruption
- **File & Line**: `backend/src/modules/subscriptions/services/dunning.service.ts:63-73`
- **Exploit Steps**:
  1. A customer cancels their subscription or formal tenant offboarding initiates (`status: CANCELLED`).
  2. The scheduled dunning evaluation job runs across all tenant subscriptions.
  3. The service finds `overdueInvoices.length === 0` (because all prior invoices were settled).
  4. Because `previousStage !== DunningStage.NONE`, the dunning service updated `status: SubscriptionStatus.ACTIVE`, inadvertently reactivating a cancelled tenant without super admin approval or payment.
- **Root Cause**: Blindly overwriting `subscription.status = ACTIVE` upon dunning stage clearance without checking if the subscription was deliberately cancelled.
- **Remediation**:
  - Enforced that when overdue invoices are cleared, `status` is only set to `ACTIVE` if the subscription is not currently `CANCELLED`. Cancelled subscriptions retain `SubscriptionStatus.CANCELLED`.

---

### SEC-06-08: Inbound Webhook Signature Format & Truncated Hex String Verification
- **Severity**: **MEDIUM** (CVSS 5.3)
- **Vector**: Webhook Authentication Robustness
- **File & Line**: `backend/src/modules/integrations-api/services/webhook-dispatcher.service.ts:96-120`
- **Exploit Steps**:
  1. An attacker sends a webhook callback header with odd-length hex strings or invalid non-hex characters (e.g. `t=1700000000,v1=zzzz`).
  2. `Buffer.from(signatureStr, 'hex')` produced unexpected partial buffers or empty buffers depending on Node runtime flags.
- **Root Cause**: Missing format validation on HMAC-SHA256 hex string headers before buffer conversion.
- **Remediation**:
  - Added strict regex validation `/^[0-9a-fA-F]{64}$/` to verify that `signatureStr` is exactly a 64-character hexadecimal digest before converting to buffer and performing constant-time verification.

---

### SEC-06-09: Platform Payment Over-Allocation & Ledger Credit Double-Approval Imbalance
- **Severity**: **HIGH** (CVSS 7.4)
- **Vector**: Ledger Debit/Credit Imbalance & Overpayment Race Condition
- **File & Line**: `backend/src/modules/subscriptions/services/platform-payments.service.ts:375-430`
- **Exploit Steps**:
  1. A tenant submits a manual payment request for 5,000 BDT against an invoice with 5,000 BDT due.
  2. While the manual payment is pending approval, the tenant pays the same invoice online via gateway sandbox.
  3. Later, a super admin reviews and approves the pending manual payment.
  4. In `applyCompletedPayment`, the method credited the ledger and subtracted from `dueAmountPoisha` using `Math.max(0, ...)`, but NEVER checked if `amountPoisha > invoice.dueAmountPoisha`.
  5. The invoice was credited twice, writing an excess credit to `platform_billing_ledger` and creating an accounting imbalance where ledger credits exceeded invoice debits.
- **Root Cause**: Missing check in `applyCompletedPayment` asserting that the payment amount does not exceed the invoice's remaining due amount.
- **Remediation**:
  - Enforced `if (amountPoisha > invoice.dueAmountPoisha)` in `applyCompletedPayment` to immediately reject the transaction with `BadRequestException` if applying the payment would over-credit the invoice.

---

### SEC-06-10: Support Ticket Customer Reply Status Stall on Resolved Tickets
- **Severity**: **MEDIUM** (CVSS 4.7)
- **Vector**: Support SLA & Customer Notification Stall
- **File & Line**: `backend/src/modules/support-tickets/services/tenant-support.service.ts:311-322`
- **Exploit Steps**:
  1. A support agent marks a ticket as `RESOLVED`.
  2. The customer tests the system and finds that the bug is still occurring, posting a reply message: "Issue still persists".
  3. In `TenantSupportService.postMessage`, the status update logic only transitioned tickets with status `WAITING_ON_CUSTOMER` to `IN_PROGRESS`.
  4. For `RESOLVED` tickets, the status remained `RESOLVED`. Support agents filtering their queue by `OPEN` and `IN_PROGRESS` never saw the follow-up, causing customer SLA abandonment.
- **Root Cause**: Omitting `TicketStatus.RESOLVED` from the reopening state transition logic.
- **Remediation**:
  - Updated `postMessage` so that customer messages on either `WAITING_ON_CUSTOMER` or `RESOLVED` tickets immediately reopen the ticket to `IN_PROGRESS`.

---

### SEC-06-11: Tenant Offboarding Cascade Leaving Behind Orphan API Keys and Webhooks
- **Severity**: **MEDIUM** (CVSS 5.8)
- **Vector**: Data Persistence & Orphan Cryptographic Credentials
- **File & Line**: `backend/src/modules/onboarding/services/tenant-offboarding.service.ts:322-415`
- **Exploit Steps**:
  1. A tenant undergoes verified permanent deletion via `executeVerifiedDeletion`.
  2. While core academic records were explicitly counted and deleted, `apiKey` and `webhookEndpoint` tables were omitted from the explicit topological deletion order and verification assertions.
  3. If foreign key cascade had any delay or failure, API keys could remain in the database.
- **Root Cause**: Omission of integration credential tables in the topological deletion list and post-deletion verification assertions.
- **Remediation**:
  - Explicitly added `apiKey` and `webhookEndpoint` to `tablesWiped` row counting, topological deleteMany steps, and the zero-row post-deletion verification assertions.

---

## Verification & Automated Test Coverage

All fixes were validated using unit, integration, and security regression test suites across the target modules.

### Test Execution Summary
- `src/modules/subscriptions/tests/subscriptions-security.spec.ts`: **19/19 passing**
- `src/modules/subscriptions/tests/invoice-calculation.spec.ts`: **8/8 passing**
- `src/modules/support-tickets/tests/support-tickets-security.spec.ts`: **12/12 passing**
- `src/modules/support-tickets/tests/support-sla-and-attachments.spec.ts`: **12/12 passing**
- `src/modules/onboarding/tests/onboarding-security.spec.ts`: **11/11 passing**
- `src/modules/onboarding/tests/onboarding-wizard.spec.ts`: **10/10 passing**
- `src/modules/integrations-api/tests/webhook-ssrf-and-delivery.spec.ts`: **14/14 passing**
- `src/modules/integrations-api/tests/api-key-security.spec.ts`: **10/10 passing**
- **Total Test Suite**: **96 tests passing across 8 spec files with 0 failures**.

---

## What Could Not Be Verified in Local Environment

While all code paths, validation rules, cryptographic algorithms, state transitions, and security policies have been verified through automated tests, the following aspects require live production / staging infrastructure to fully validate:

1. **Live Payment Gateway Callback Signature Verification**:
   - Webhook verification was validated with synthetic HMAC-SHA256 tests using test secrets. Production bKash, Nagad, and SSLCommerz merchant signatures and gateway-specific header formats must be validated against real staging sandbox environments.
2. **KMS / HSM Hardware Secret Unwrapping**:
   - Export encryption and deletion certificate signing rely on `encryptionKey` retrieved from `ConfigService`. In local testing, standard software keys are used. Production KMS HSM key rotation and hardware-backed signing require live AWS/GCP KMS infrastructure.
3. **Multi-Node Redis Distributed Lock & Queue Under Split-Brain Partition**:
   - Metering jobs and webhook dispatch workers use in-memory and Redis constructs. Distributed worker race conditions during network partition (split-brain) require multi-node cluster testing.
4. **Physical Disk Unlink Across Clustered Object Storage**:
   - Purging tenant storage folders during offboarding deletes local directories in `storage/`. S3/GCS bucket lifecycle policies and versioned object retention rules must be verified in cloud deployments.
