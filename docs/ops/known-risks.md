# Smart Campus Management Platform — Comprehensive Known Risks Register

**Status**: ACTIVE PRODUCTION RISK REGISTER  
**Version**: 1.0.0-PROD  
**Last Updated**: 2026-11-22  
**Framework**: ISO 31000 / OWASP Risk Rating Methodology  
**Review Frequency**: Monthly by Engineering & Executive Leadership

---

## Executive Risk Overview

This register documents all identified open technical, legal, operational, and commercial risks associated with the Smart Campus Management Platform prior to pilot school rollout. Every open risk is assigned a severity rating, evaluated against existing mitigations, and classified under one of three governance decisions:

1. `[Accept]`: The risk is understood, residual impact is acceptable, and current technical/operational controls are sufficient for commercial operation.
2. `[Fix Before Launch]`: Mandatory blocker that must be resolved, verified, and closed prior to pilot school onboarding.
3. `[Fix Later]`: Acceptable for initial gated pilot deployment (controlled small cohort); scheduled for remediation in the subsequent quarterly release milestone.

```mermaid
pie title Risk Decision Distribution
    "Accept (Controlled Residual)" : 6
    "Fix Before Launch (Mandatory Gates)" : 3
    "Fix Later (Post-Pilot Roadmap)" : 3
```

---

## 1. Security & Cryptographic Risks

### RISK-SEC-01: Physical RFID Card Hardware Cloning (Mifare Classic 1K)

- **Category**: Security / Physical Hardware
- **Severity**: **MEDIUM**
- **Threat Scenario & Failure Mode**:
  Campus cafeteria point-of-sale (POS) and attendance terminals support 13.56MHz RFID cards. If a school utilizes legacy Mifare Classic 1K cards with factory default keys, a student armed with a handheld RFID cloning device (e.g., Flipper Zero, Proxmark) could clone a classmate’s card UID and execute unauthorized cafeteria meal purchases.
- **Current Technical Controls & Mitigations**:
  1. Card UIDs are hashed at the database layer (`cardUidHash: SHA-256`) and never stored in plaintext.
  2. Guardians can configure mandatory daily spending limits (`dailySpendingLimitMinorUnits`) through the portal.
  3. POS transactions above 200 BDT require cashier confirmation and student photo verification on the POS screen.
  4. Platform natively supports dynamic QR token tokens (`qrCodeToken`) with 60-second rotating validity as a secure, clone-proof alternative to physical RFID cards.
- **Decision**: **`[Accept]`**
- **Action Plan & Owner**:
  - _Owner_: Hardware & Security Lead.
  - _Action_: Include explicit hardware recommendation in the School Onboarding Manual advising institutions to issue NXP MIFARE DESFire EV2/EV3 cards or utilize dynamic QR tokens on student ID cards.

---

### RISK-SEC-02: Cellular SS7 & Telecom-Level SMS Eavesdropping

- **Category**: Security / Telecommunications
- **Severity**: **MEDIUM**
- **Threat Scenario & Failure Mode**:
  SMS messages traversing public cellular networks across Bangladeshi mobile operators (Grameenphone, Banglalink, Robi, Teletalk) are vulnerable to telecom-level SS7 signaling interception or fraudulent SIM-swap attacks by sophisticated threat actors seeking to intercept one-time passwords (OTP).
- **Current Technical Controls & Mitigations**:
  1. Administrative accounts (Super Admin, Principal, Accountant) are **strictly forbidden** from using SMS for two-factor authentication; mandatory Time-Based One-Time Passwords (TOTP via Google Authenticator / Authy) are enforced.
  2. SMS is utilized solely for non-privileged guardian notifications: student absence alerts, fee payment receipts, and emergency closure notices.
  3. SMS notification payloads never contain sensitive student health, counseling, or financial bank details.
- **Decision**: **`[Accept]`**
- **Action Plan & Owner**:
  - _Owner_: Platform Security Architect.
  - _Action_: Enforce mandatory TOTP enrollment policy across all tenant staff roles. SMS OTP remains confined to low-privilege guardian portal lookups.

---

### RISK-SEC-03: Social Engineering & Credential Phishing of Non-Technical Faculty

- **Category**: Security / Human Factors
- **Severity**: **MEDIUM**
- **Threat Scenario & Failure Mode**:
  School teachers or staff members unfamiliar with cybersecurity hygiene may fall victim to deceptive phishing links or social engineering by students seeking to obtain credentials to alter exam marks or attendance logs.
- **Current Technical Controls & Mitigations**:
  1. Published exam marks are cryptographically locked and immutable; any post-publication grade amendment requires a formal maker-checker change request approved by the Principal.
  2. User sessions enforce a 15-minute inactivity timeout with single-use rotating refresh tokens and token family revocation upon replay detection.
  3. All data modifications are permanently recorded in an immutable, append-only audit log with IP address, user agent, and timestamp.
  4. Object-level access control restricts teachers to their assigned class sections and subjects; teachers cannot view other sections, counseling notes, or payroll data.
- **Decision**: **`[Accept]`**
- **Action Plan & Owner**:
  - _Owner_: Customer Operations / Training Lead.
  - _Action_: Deliver mandatory 30-minute security hygiene training and distribute teacher password guidelines during initial school onboarding.

---

## 2. Legal, Regulatory & Governance Risks

### RISK-LEG-01: Minor Legal Incompetence to Contract (Contract Act 1872)

- **Category**: Legal & Regulatory
- **Severity**: **HIGH**
- **Threat Scenario & Failure Mode**:
  Under Section 11 of the Bangladesh Contract Act 1872, minors are incompetent to contract. If a disgruntled parent challenges the validity of digital Terms of Service or online enrollment agreements, claiming an electronic clickwrap does not satisfy formal legal requirements for processing minor student data, the school and platform could face legal disputes.
- **Current Technical Controls & Mitigations**:
  1. The platform model establishes the Educational Institution as the primary Data Controller and legal custodian; the platform acts strictly as a technical Data Processor.
  2. Modular, standardized Guardian Consent Form templates (English and Bangla) are provided in `docs/privacy/consent-templates.md` for schools to collect physical, ink-signed consents during student admission.
- **Decision**: **`[Fix Before Launch]`**
- **Action Plan & Owner**:
  - _Owner_: Retained Legal Counsel.
  - _Action_: Pre-Launch Gate `LEG-01`: Secure formal written legal opinion from retained Bangladeshi advocate confirming digital guardian clickwrap enforceability and establishing whether schools must archive ink-signed paper consent forms.

---

### RISK-LEG-02: Pending Bangladesh Data Protection Act (DPA) Localization Mandate

- **Category**: Legal & Regulatory
- **Severity**: **HIGH**
- **Threat Scenario & Failure Mode**:
  The forthcoming enactment of the draft Bangladesh Data Protection Act (DPA) may introduce strict data localization requirements mandating that sensitive personal data of Bangladeshi citizens (specifically minor health records, NIDs, and 17-digit birth certificates) reside on servers physically located within Bangladesh. Currently, the platform utilizes global cloud infrastructure (AWS / Cloudflare / Neon / Upstash) hosted primarily in Singapore.
- **Current Technical Controls & Mitigations**:
  1. Zero cloud vendor lock-in: The backend is a standard NestJS application and PostgreSQL database running without proprietary cloud dependencies.
  2. Automated full-database encrypted export tools are operational (`tenant-offboarding.md`).
  3. The entire containerized platform can be redeployed to domestic sovereign cloud infrastructure (e.g., Bangladesh National Data Center in Kaliakoir or domestic tier-3 data centers like Felicity IDC) in under 24 hours.
- **Decision**: **`[Fix Later]`** (Acceptable for initial pilot phase; monitor legislative passage).
- **Action Plan & Owner**:
  - _Owner_: CTO & Legal Counsel.
  - _Action_: Track parliamentary progress of the DPA; develop a formal domestic sovereign cloud migration playbook targeted for Q3 2027.

---

### RISK-LEG-03: Statutory Record Retention vs. "Right to be Forgotten" Friction

- **Category**: Legal & Compliance
- **Severity**: **LOW**
- **Threat Scenario & Failure Mode**:
  A parent or graduating student demands complete deletion ("Right to Erasure") of their child's records, but Bangladesh Education Board regulations (BISE / BTEB) require institutions to permanently preserve student admission registers, tabulation sheets, and expulsion records for lifelong credential verification.
- **Current Technical Controls & Mitigations**:
  1. The platform's [retention-schedule.md](../privacy/retention-schedule.md) strictly bifurcates data tiers: Class 4 sensitive welfare/health data is purged upon graduation, whereas Class 3 academic marks and graduation certificates are preserved in cold storage archives.
  2. Documented in [privacy-policy-draft.md](../privacy/privacy-policy-draft.md) that statutory record preservation duties under Education Board regulations supersede individual erasure requests for academic credentials.
- **Decision**: **`[Accept]`**
- **Action Plan & Owner**:
  - _Owner_: Legal Counsel.
  - _Action_: Formally confirm statutory retention periods in legal opinion.

---

## 3. Providers, Telecommunications & Financial Risks

### RISK-PRV-01: Payment Gateway Intermediary Licensing Exposure (PSP / PSO)

- **Category**: Financial Regulatory / Bangladesh Bank
- **Severity**: **HIGH**
- **Threat Scenario & Failure Mode**:
  If the platform collects and aggregates student tuition fees into a centralized corporate transit bank account before disbursing payouts to schools, Bangladesh Bank could classify the platform as an unlicensed Payment Service Provider (PSP) or Payment System Operator (PSO) under the Bangladesh Payment and Settlement Systems Regulations 2014, exposing the platform to severe regulatory penalties.
- **Current Technical Controls & Mitigations**:
  1. The platform architecture strictly supports direct school-owned merchant accounts (bKash/Nagad merchant IDs configured per tenant).
  2. Student fee payments settle **directly** from the parent’s MFS wallet into the educational institution's verified merchant bank account. The platform never pools, holds, or escrows school funds.
- **Decision**: **`[Fix Before Launch]`**
- **Action Plan & Owner**:
  - _Owner_: Commercial & Finance Director.
  - _Action_: Verify that for all pilot schools, merchant gateway credentials belong exclusively to the registered educational institution; eliminate any pooled transit collection models from production onboarding.

---

### RISK-PRV-02: Third-Party SMS Gateway Congestion & Delivery Delays

- **Category**: Telecommunications / Providers
- **Severity**: **MEDIUM**
- **Threat Scenario & Failure Mode**:
  During major public school events (e.g., morning attendance rush between 08:00 and 08:30 AM or nationwide exam result publication days), domestic telecom aggregators in Bangladesh often experience high queuing latencies, causing critical attendance SMS alerts to arrive hours late, generating parental anxiety and support complaints.
- **Current Technical Controls & Mitigations**:
  1. Asynchronous queue worker architecture (`notification-queue.service.ts`) running on Redis with automated rate limiting and exponential backoff retries.
  2. Messages prioritize emergency alerts ahead of routine billing notices.
  3. Parent portal displays real-time attendance status instantly via web/PWA push notifications, providing an independent real-time channel that does not rely on cellular SMS delivery.
- **Decision**: **`[Fix Before Launch]`**
- **Action Plan & Owner**:
  - _Owner_: Lead Telecommunications Engineer.
  - _Action_: Implement automated multi-aggregator failover in `NotificationModule` (e.g., primary dispatch via SSL Wireless with automatic failover to Banglalink/Grameenphone direct API upon delivery latency $> 30\text{ seconds}$).

---

### RISK-PRV-03: Tenant SMS Wallet Exhaustion Causing Drop in Safety Alerts

- **Category**: Financial & Operational
- **Severity**: **MEDIUM**
- **Threat Scenario & Failure Mode**:
  A school runs out of prepaid SMS credits in their platform wallet mid-month. The background worker halts SMS dispatch, resulting in parents failing to receive absence alerts when a child skips school.
- **Current Technical Controls & Mitigations**:
  1. The notification engine includes low-balance alerts dispatched to the Principal when wallet balance drops below 20% and 5% of monthly average consumption.
  2. Emergency campus closure notices bypass normal wallet gates under an emergency administrative overdraft allowance (up to 1,000 SMS).
- **Decision**: **`[Accept]`**
- **Action Plan & Owner**:
  - _Owner_: Customer Success Lead.
  - _Action_: Configure auto-top-up invoice generation and WhatsApp notifications for school accountants when SMS wallet balance is low.

---

## 4. Infrastructure, Availability & Disaster Recovery

### RISK-INF-01: Single-Region Cloud Data Center Outage (PostgreSQL / Redis)

- **Category**: Infrastructure & Reliability
- **Severity**: **MEDIUM**
- **Threat Scenario & Failure Mode**:
  A catastrophic power or fiber severance affecting the primary cloud hosting data center in Singapore could cause extended platform downtime during Bangladeshi school hours.
- **Current Technical Controls & Mitigations**:
  1. Automated hourly encrypted database backups streamed to geographically independent object storage (Cloudflare R2 multi-region).
  2. Point-in-Time Recovery (PITR) enables restoring database state to any minute within the preceding 7 days.
  3. Infrastructure-as-Code scripts enable spinning up a replacement NestJS and PostgreSQL cluster in an alternate region (e.g., India or EU) within 2 hours.
- **Decision**: **`[Fix Later]`** (Acceptable for initial 5-school pilot; 99.5% SLA provides necessary operational headroom).
- **Action Plan & Owner**:
  - _Owner_: Lead SRE.
  - _Action_: Schedule deployment of active-passive cross-region read replicas for Q4 2027 enterprise tier.

---

### RISK-INF-02: Volumetric Layer 3/4 Distributed Denial of Service (DDoS)

- **Category**: Infrastructure / Availability
- **Severity**: **MEDIUM**
- **Threat Scenario & Failure Mode**:
  An external threat actor or rival commercial entity launches a massive volumetric SYN flood or UDP reflection attack exceeding 50 Gbps targeting the platform’s public ingress IP, exhausting server bandwidth and causing service disruption.
- **Current Technical Controls & Mitigations**:
  1. Origin IP addresses are strictly hidden behind Cloudflare’s global Anycast edge proxy.
  2. Cloudflare automatic DDoS mitigation absorbs volumetric L3/L4 floods at the edge before traffic reaches application origin droplets.
  3. Strict WAF rate-limiting rules are enforced at the application layer (`RateLimiterGuard` backed by Redis).
- **Decision**: **`[Accept]`**
- **Action Plan & Owner**:
  - _Owner_: SRE Team.
  - _Action_: Verify Cloudflare "I'm Under Attack" emergency toggle procedures in operational runbooks.

---

## 5. Product & Operational Governance

### RISK-PRD-01: Large-Scale Legacy Excel Migration Inaccuracies

- **Category**: Product / Data Integrity
- **Severity**: **MEDIUM**
- **Threat Scenario & Failure Mode**:
  A school migrating from legacy desktop software or messy Excel sheets uploads corrupted data containing inconsistent student roll numbers, invalid birthdates, duplicate guardian phones, or unbalanced opening fee balances.
- **Current Technical Controls & Mitigations**:
  1. The `data-import` module enforces a mandatory dry-run validation step with detailed line-by-line error reports before committing any rows.
  2. Opening fee balances are posted through the `finance` module's public API to ensure proper double-entry accounting ledger entries rather than executing raw database inserts.
  3. All imports run inside an atomic database transaction with a rollback window; partial imports are programmatically rejected.
- **Decision**: **`[Accept]`**
- **Action Plan & Owner**:
  - _Owner_: Implementation & Onboarding Lead.
  - _Action_: Assign a dedicated platform technical specialist to supervise legacy data migrations for the first 10 pilot institutions.

---

### RISK-PRD-02: Node.js V8 Heap Memory Exhaustion During Monolithic Builds

- **Category**: Operations / Engineering Build
- **Severity**: **LOW**
- **Threat Scenario & Failure Mode**:
  Simultaneous TypeScript static analysis (`tsc --noEmit`) and bundling of the large modular monolith backend (spanning 88+ test files and 300+ Prisma models) exhausts the default 2GB V8 heap ceiling on local developer machines or CI runners, causing build abort errors (code 134).
- **Current Technical Controls & Mitigations**:
  1. Verified that setting `NODE_OPTIONS=--max-old-space-size=4096` in build scripts cleanly resolves heap allocation, enabling full typechecking to complete in under 20 seconds.
  2. CI runners are provisioned with 8GB dedicated RAM.
- **Decision**: **`[Accept]`**
- **Action Plan & Owner**:
  - _Owner_: DevOps Lead.
  - _Action_: Ensure `package.json` build and test scripts include `--max-old-space-size=4096` in standard pipeline environment definitions.

---

## Master Risk Classification & Resolution Summary

| Risk ID         | Title                                 | Category   | Severity | Decision                  | Action Target Milestone                               |
| --------------- | ------------------------------------- | ---------- | -------- | ------------------------- | ----------------------------------------------------- |
| **RISK-SEC-01** | Physical RFID Card Cloning            | Security   | Medium   | **`[Accept]`**            | Documented hardware advisory (DESFire/QR)             |
| **RISK-SEC-02** | Cellular SS7 / SMS Eavesdropping      | Security   | Medium   | **`[Accept]`**            | Mandatory TOTP for privileged staff                   |
| **RISK-SEC-03** | Faculty Social Engineering / Phishing | Security   | Medium   | **`[Accept]`**            | Onboarding cybersecurity training module              |
| **RISK-LEG-01** | Minor Capacity to Contract            | Legal      | **HIGH** | **`[Fix Before Launch]`** | **Gate LEG-01: Retained Counsel Opinion**             |
| **RISK-LEG-02** | Future DPA Data Localization          | Legal      | **HIGH** | **`[Fix Later]`**         | Post-pilot Q3 2027 sovereign cloud plan               |
| **RISK-LEG-03** | Retention vs. Right to Erasure        | Legal      | Low      | **`[Accept]`**            | Schedule ratified in `retention-schedule.md`          |
| **RISK-PRV-01** | Payment Intermediary Licensing        | Financial  | **HIGH** | **`[Fix Before Launch]`** | **Direct school merchant accounts strictly enforced** |
| **RISK-PRV-02** | SMS Gateway Delivery Latency          | Providers  | Medium   | **`[Fix Before Launch]`** | **Dual-aggregator automatic failover**                |
| **RISK-PRV-03** | Tenant SMS Wallet Depletion           | Operations | Medium   | **`[Accept]`**            | Auto-invoicing & emergency overdraft                  |
| **RISK-INF-01** | Single-Region Cloud Outage            | Infra      | Medium   | **`[Fix Later]`**         | Active-passive read-replica in Q4 2027                |
| **RISK-INF-02** | Volumetric L3/L4 DDoS                 | Infra      | Medium   | **`[Accept]`**            | Cloudflare edge proxy scrubbing                       |
| **RISK-PRD-01** | Legacy Excel Migration Inaccuracies   | Product    | Medium   | **`[Accept]`**            | Atomic dry-run & supervised onboarding                |
| **RISK-PRD-02** | Node.js Monolith Heap Exhaustion      | Build/Ops  | Low      | **`[Accept]`**            | `--max-old-space-size=4096` standard                  |

---

## Risk Governance & Sign-Off Authorization

> **Risk Assessment Conclusion**:  
> The Smart Campus Management Platform demonstrates robust, defense-in-depth architectural safeguards. Three (3) items are designated as mandatory **`Fix Before Launch`** gates (Retained counsel legal opinion on minor clickwrap, strict enforcement of direct school merchant accounts, and dual-aggregator SMS failover). All other risks are managed with effective technical controls and acceptable residual impact for pilot school onboarding.

**Risk Review Board Authorization**:

---

**Chief Technology Officer / Head of Security**  
Date: ______ / ______ / 2026

---

**Managing Director / Chief Executive Officer**  
Date: ______ / ______ / 2026
