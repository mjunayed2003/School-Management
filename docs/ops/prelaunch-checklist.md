# Smart Campus Management Platform — Pre-Launch Gated Checklist

**Target Architecture**: Multi-Tenant SaaS for Bangladeshi KG, Schools, Madrasas, Colleges & Polytechnics  
**Status**: ACTIVE PRODUCTION GATEKEEPING SPECIFICATION  
**Version**: 1.0.0-PROD  
**Last Updated**: 2026-11-22  
**Gating Rule**: **Zero Go-Live Approval** until all mandatory gate criteria across all eight (8) domains achieve signed-off status with verifiable evidence attached. Any `BLOCKED` or unverified item halts production deployment.

---

## Executive Gatekeeping Framework & Sign-Off Matrix

```mermaid
flowchart TD
    G1["Gate 1: Security<br/>(Reviews, ASVS L2, Pentest)"] --> G2["Gate 2: Legal<br/>(Counsel Review, Policies, DPA)"]
    G2 --> G3["Gate 3: Data<br/>(PITR, Retention, KMS Escrow)"]
    G3 --> G4["Gate 4: Infrastructure<br/>(3 Environments, TLS, WAF, Sentry)"]
    G4 --> G5["Gate 5: Providers<br/>(Real SMS/MFS, Webhooks, Reconciliation)"]
    G5 --> G6["Gate 6: Product<br/>(School, KG, Madrasa, Polytechnic Pilots)"]
    G6 --> G7["Gate 7: Operations<br/>(Runbooks, 24/7 On-Call, Status Page)"]
    G7 --> G8["Gate 8: Business<br/>(Billing, Demo Tenant, Subscriptions)"]
    G8 --> Launch["🚀 PRODUCTION GO-LIVE"]
```

### Executive Sign-Off Register

| Gate Domain                | Responsible Gatekeeper          | Title / Organization            | Sign-Off Status                    | Date Verified |
| -------------------------- | ------------------------------- | ------------------------------- | ---------------------------------- | ------------- |
| **Gate 1: Security**       | Lead Security Architect         | Platform Security Team          | `[ PENDING INDEPENDENT PENTEST ]`  | _____________ |
| **Gate 2: Legal**          | Retained Legal Counsel          | Bangladesh Supreme Court Bar    | `[ PENDING FORMAL OPINION ]`       | _____________ |
| **Gate 3: Data**           | Principal Database Architect    | Data & Core Infrastructure Team | `[ READY FOR DRILL ]`              | _____________ |
| **Gate 4: Infrastructure** | Lead DevOps / SRE               | Site Reliability Engineering    | `[ STAGING READY ]`                | _____________ |
| **Gate 5: Providers**      | Commercial Integrations Lead    | Operations & Finance Team       | `[ PENDING LIVE TELCO/MFS DRILL ]` | _____________ |
| **Gate 6: Product**        | Head of Product                 | Educational Engineering         | `[ SCRIPT PASSED ]`                | _____________ |
| **Gate 7: Operations**     | Customer Operations Lead        | Support & Safeguarding          | `[ RUNBOOKS COMMITTED ]`           | _____________ |
| **Gate 8: Business**       | Chief Executive / Business Lead | Executive Leadership            | `[ READY FOR PILOT ]`              | _____________ |

---

## Gate 1: Security & Defensive Assurance

**Mandatory Requirement**: All architectural and adversarial review reports closed; OWASP ASVS Level 2 verification 100% compliant; internal and external penetration test findings remediated.

| Item ID    | Check Item Description                                                                                                                                                                                   | Status             | Responsible Owner           | Verifiable Artifact & Evidence Reference                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SEC-01** | **Internal Adversarial Code Reviews Closed**<br>Verify all internal phase reviews (Phases 0 through 6, Auth, RBAC, Devices, Frontend) have zero unresolved critical/high vulnerabilities.                | **PASSED**         | Lead Security Architect     | `docs/security/phase0-config-review.md` through `docs/security/phase6-review.md`. All remediations confirmed in git history.                               |
| **SEC-02** | **OWASP ASVS Level 2 Checklist Verification**<br>Execute full audit across all 14 ASVS categories (V1 to V14); confirm 100% pass rate.                                                                   | **PASSED**         | AppSec Lead                 | [asvs-l2-checklist.md](../security/asvs-l2-checklist.md) (100% Pass across all 14 domains with exact code and test citations).                             |
| **SEC-03** | **Threat Model & Residual Risk Mapping**<br>Formal STRIDE analysis, Level-1 DFD, trust boundary enumeration, and asset sensitivity classification (Class 1 to 4).                                        | **PASSED**         | Threat Modeling Lead        | [threat-model.md](../security/threat-model.md) covering 10 trust boundaries, 8 top abuse cases, and asset classification matrix.                           |
| **SEC-04** | **Internal Red Team Pentest & Remediations**<br>Execute local threat emulation with low-privilege accounts across all 12 attack vectors (IDOR, RLS bypass, XSS, SSRF, race conditions, ReDoS).           | **PASSED**         | Offensive Security Lead     | [redteam-report.md](../security/redteam-report.md) — 3 High findings (Attendance IDOR, Notices fallback, Canteen wallet race) fixed and regression tested. |
| **SEC-05** | **Automated Full-System Verification**<br>Run complete automated test suite (88 test files, 1,018 tests), E2E test suite, and static route permission checklist.                                         | **PASSED**         | Continuous Integration Lead | 88/88 test files passed; `pnpm test:e2e` passed; `pnpm test src/core/access/tests/route-scope-checklist.spec.ts` passed.                                   |
| **SEC-06** | **Third-Party External Penetration Test**<br>Independent black-box / gray-box penetration test conducted by an accredited third-party cybersecurity auditing firm.                                       | **BLOCKED (GATE)** | Chief Technology Officer    | Formal Statement of Attestation & Executive Pentest Report from accredited vendor. _Target: Scheduled 14 days prior to pilot launch._                      |
| **SEC-07** | **PostgreSQL RLS CI Enforcement Script**<br>Automated pipeline check verifying all tenant-owned tables enforce `FORCE ROW LEVEL SECURITY`, tenant isolation policy, and `NOBYPASSRLS` for `app_runtime`. | **PASSED**         | Database Security Lead      | `backend/scripts/verify-rls.ts` executed in CI; zero missing policies or ungranted tables.                                                                 |

---

## Gate 2: Legal, Regulatory & Privacy Compliance

**Mandatory Requirement**: External legal counsel review completed; public policies published in English and Bangla; data processing and master service agreements executed.

| Item ID    | Check Item Description                                                                                                                                                                                                       | Status             | Responsible Owner       | Verifiable Artifact & Evidence Reference                                                                                                |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **LEG-01** | **Legal Counsel Review of Open Questions**<br>Formal legal opinion rendered on [lawyer-questions.md](../legal/lawyer-questions.md) regarding minor data under Contract Act 1872, ICT Act, Cyber Security Act, and draft DPA. | **BLOCKED (GATE)** | Retained Legal Counsel  | Formal signed legal memorandum from Bangladeshi law firm filed in `docs/legal/retained-counsel-opinion.pdf`.                            |
| **LEG-02** | **Public Privacy Policy Published (EN & BN)**<br>Plain-language Privacy Policy deployed at public endpoints (`/privacy`) in both English and Bangla.                                                                         | **PASSED**         | Legal / Frontend Lead   | [privacy-policy-draft.md](../privacy/privacy-policy-draft.md) committed. Deployed to Next.js route `/privacy`.                          |
| **LEG-03** | **Public Terms of Service Published (EN & BN)**<br>Plain-language Terms of Service deployed at public endpoints (`/terms`) in both English and Bangla.                                                                       | **PASSED**         | Legal / Frontend Lead   | [terms-of-service-draft.md](../legal/terms-of-service-draft.md) committed. Deployed to Next.js route `/terms`.                          |
| **LEG-04** | **Data Processing Agreement (DPA) Ready**<br>School-as-Controller and Platform-as-Processor DPA template established with sub-processor listings and 24–48 hour breach notice.                                               | **PASSED**         | Commercial Legal Lead   | [data-processing-agreement-draft.md](../legal/data-processing-agreement-draft.md) ready for execution as Schedule B to pilot contracts. |
| **LEG-05** | **Master Service Agreement (MSA) & SLA Ready**<br>Institutional contract terms, 99.5% uptime commitment, off-peak maintenance rules, and liability cap established.                                                          | **PASSED**         | Commercial Legal Lead   | [service-agreement-outline.md](../legal/service-agreement-outline.md) ready for commercial execution.                                   |
| **LEG-06** | **Guardian Consent Packages Ready**<br>Standardized consent templates (general processing, media release, SMS alerts, bus GPS tracking) ready for school distribution.                                                       | **PASSED**         | Safeguarding Officer    | [consent-templates.md](../privacy/consent-templates.md) printed and PDF versions prepared for pilot school distribution.                |
| **LEG-07** | **BTRC Telecom Compliance Verification**<br>Verification of alpha-numeric SMS masking sender ID procurement and compliance with commercial curfew rules.                                                                     | **IN PROGRESS**    | Telecom Operations Lead | Official approval letter from BTRC / Telco aggregator for institutional sender IDs.                                                     |

---

## Gate 3: Data Integrity, Retention & Key Management

**Mandatory Requirement**: Disaster recovery tested via live drill; retention purges verified; encryption master keys secured in secret manager with a physical sealed recovery envelope.

| Item ID    | Check Item Description                                                                                                                                                                                                    | Status             | Responsible Owner            | Verifiable Artifact & Evidence Reference                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **DAT-01** | **Point-in-Time Recovery (PITR) Live Drill**<br>Execute a live simulated disaster recovery drill: restore production database snapshot to a staging cluster; verify data integrity and row counts.                        | **BLOCKED (GATE)** | Principal DBA / SRE          | Signed Disaster Recovery Drill Log (`docs/ops/evidence/pitr-drill-log-2026.pdf`) verifying recovery time $< 30\text{ min}$ and RPO $< 5\text{ min}$. |
| **DAT-02** | **Automated Backup Integrity & Checksum Verification**<br>Nightly encrypted database backups to Cloudflare R2 / AWS S3 with automated SHA-256 integrity checksum verification.                                            | **PASSED**         | DevOps / SRE                 | Scheduled backup cron configured; backup logs verifying GPG/AES encryption and SHA-256 match.                                                        |
| **DAT-03** | **Data Retention & Auto-Purge Worker Verification**<br>Verify background cron jobs actively purge 7-day vehicle GPS breadcrumbs, 30-day webhook logs, and revoked KG media.                                               | **PASSED**         | Backend Lead                 | [retention-schedule.md](../privacy/retention-schedule.md); verified BullMQ worker tests in `transport.spec.ts` and `kg-security.spec.ts`.            |
| **DAT-04** | **Secret Manager Key Storage (KMS)**<br>Application-level encryption keys (`FIELD_ENCRYPTION_KEY`), JWT secrets, and database credentials stored in a cloud secret manager (Vault / Cloudflare Secrets).                  | **PASSED**         | Security Infrastructure Lead | Zero secrets in `.env` committed to version control; verified via `Phase0ConfigService` and Secret wrapping.                                         |
| **DAT-05** | **Documented Key Rotation Protocol**<br>Documented procedure for annual re-keying and dual-key envelope decryption during key rotation without service downtime.                                                          | **PASSED**         | Cryptography Lead            | Documented in `asvs-l2-checklist.md` Section 6 and `field-encryption.md`.                                                                            |
| **DAT-06** | **Sealed Physical Recovery Key Envelope**<br>Generate an offline, air-gapped master encryption recovery bundle split via Shamir's Secret Sharing (or sealed dual-custody envelopes) deposited in a bank safe deposit box. | **BLOCKED (GATE)** | CEO & CTO Dual Custody       | Dual-signed physical custody receipt and tamper-evident sealed envelope serial number logged in the corporate compliance register.                   |
| **DAT-07** | **Tenant Offboarding & Purge Protocol Tested**<br>Verify automated 30-day freeze, AES-256 export archive, topological cascade purge, and cryptographic deletion certificate.                                              | **PASSED**         | Data Governance Lead         | [tenant-offboarding.md](tenant-offboarding.md); test suite passing in `onboarding-offboarding.spec.ts`.                                              |

---

## Gate 4: Infrastructure, Network & Observability

**Mandatory Requirement**: Complete isolation across development, staging, and production; end-to-end TLS 1.3; WAF enabled; real-time monitoring and alerting active.

| Item ID    | Check Item Description                                                                                                                                                                                  | Status          | Responsible Owner   | Verifiable Artifact & Evidence Reference                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **INF-01** | **Strict Environment Isolation**<br>Separate cloud projects, database clusters, Redis instances, and object storage buckets for `development`, `staging`, and `production`. Zero shared credentials.    | **PASSED**      | Lead SRE            | Cloud IAM project separation matrix; network VPC isolation logs.                                                 |
| **INF-02** | **TLS Everywhere (v1.3 Strict)**<br>Enforce TLS 1.3 across all client-to-WAF, WAF-to-backend, backend-to-PostgreSQL (`sslmode=require`), and backend-to-Redis (`rediss://`). Insecure ciphers disabled. | **PASSED**      | Infrastructure Lead | SSL Labs `A+` rating report; PostgreSQL connection string using `sslmode=require`; Redis TLS handshake verified. |
| **INF-03** | **Cloudflare / Ingress WAF & DDoS Mitigation**<br>Configure edge WAF with rate limiting, geo-fencing (Bangladeshi IP prioritization), anti-bot challenges on public forms, and HTTP request body caps.  | **IN PROGRESS** | SRE / Security Team | Cloudflare WAF configuration audit; simulated bot attack blocked in staging.                                     |
| **INF-04** | **Centralized Structured Log Aggregation**<br>Structured JSON logging via `PinoLogger` streaming to central log sink with automated redaction of passwords, NIDs, phones, and tokens.                   | **PASSED**      | Observability Lead  | `PinoLogger` deep redact configuration; zero PII leakage confirmed in log inspection tests.                      |
| **INF-05** | **Real-Time Error Tracking & Alerts (Sentry / Opsgenie)**<br>Integrate Sentry error tracking and alert routing to on-call engineers for unhandled exceptions, RLS violations, and 5xx spikes.           | **IN PROGRESS** | SRE Lead            | Sentry project live integration; test alert triggered and verified in engineering Slack/Pager channel.           |
| **INF-06** | **Infrastructure Resource Metrics (Prometheus / Grafana)**<br>Real-time dashboards for CPU, memory, database connection pool saturation, Redis memory, and BullMQ queue lag.                            | **PASSED**      | SRE Lead            | Grafana dashboard live in staging; alerting thresholds set at 80% pool utilization.                              |

---

## Gate 5: Third-Party Providers & Financial Integrations

**Mandatory Requirement**: Live telecommunication and payment gateway accounts tested with real minor-unit transactions; webhook signatures verified; automated financial reconciliation operational.

| Item ID    | Check Item Description                                                                                                                                                                                  | Status             | Responsible Owner           | Verifiable Artifact & Evidence Reference                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | --------------------------- | ----------------------------------------------------------------------------------------------------- |
| **PRV-01** | **Live Commercial SMS Gateway Drill**<br>Execute real transactional SMS alert (1.00 BDT) via licensed aggregator (SSL Wireless / Telco API); verify delivery speed $< 10\text{ seconds}$ and sender ID. | **BLOCKED (GATE)** | Telecom Lead                | Live SMS delivery receipt and telecom aggregator billing log attached to pre-launch evidence bundle.  |
| **PRV-02** | **SMS Wallet Exhaustion & Circuit Breaking**<br>Verify system gracefully throttles SMS dispatch when tenant SMS wallet reaches zero, preventing platform financial overrun.                             | **PASSED**         | Backend Lead                | Unit test in `notification-queue.service.ts`; wallet balance check prior to job dispatch.             |
| **PRV-03** | **Live MFS Payment Gateway Drill (bKash & Nagad)**<br>Execute real 10.00 BDT fee payment via live bKash and Nagad payment gateways; confirm status transitions from `PENDING` to `PAID`.                | **BLOCKED (GATE)** | Financial Integrations Lead | Gateway transaction reference ID, bKash Merchant Portal settlement record, and internal ledger entry. |
| **PRV-04** | **Dual-Signature Webhook Verification**<br>Verify incoming payment webhooks cryptographically validate provider HMAC-SHA256 signatures and timestamp freshness ($< 5\text{ min}$).                      | **PASSED**         | Security Engineer           | Regression test in `finance-adversarial.spec.ts`; unsigned webhooks rejected with `401 Unauthorized`. |
| **PRV-05** | **Automated Daily Financial Reconciliation**<br>Verify night-end reconciliation worker compares internal billing ledger sums against MFS gateway settlement reports and flags variance.                 | **PASSED**         | Chief Accountant / Dev      | `billing-reconciliation.service.ts`; zero discrepancy test verified.                                  |
| **PRV-06** | **AI Provider PII-Guard Verification**<br>Verify outbound educational AI prompts pass through `PiiGuardService`; confirm zero student names, phone numbers, or NIDs reach Claude API.                   | **PASSED**         | AI Module Lead              | Unit test in `ai-security.spec.ts`; prompts containing PII throw `BadRequestException`.               |

---

## Gate 6: Product & Multi-Curricular Archetype Pilots

**Mandatory Requirement**: End-to-end user scenario scripts executed and passed for all four institutional types: General School/College, Kindergarten, Madrasa, and Polytechnic.

| Item ID    | Check Item Description                                                                                                                                                                                                           | Status     | Responsible Owner      | Verifiable Artifact & Evidence Reference                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------- | --------------------------------------------------------------------------------------------------------- |
| **PRD-01** | **General School & College Pilot Script**<br>End-to-end execution: Session creation $\to$ Student admission $\to$ Section routine $\to$ Attendance $\to$ Term Exam Marks $\to$ BISE GPA Report Card $\to$ Tuition Invoicing.     | **PASSED** | QA / Product Lead      | QA Execution Report `QA-SCENARIO-SCHOOL-PASS`; verified report card generation in Bangla/English.         |
| **PRD-02** | **Kindergarten (KG) & Early Years Pilot Script**<br>End-to-end execution: Nap/meal daily logs $\to$ Milestone tracking $\to$ Parental media opt-in $\to$ Photo upload with EXIF stripping $\to$ Guardian portal gallery viewing. | **PASSED** | KG Specialist QA       | QA Execution Report `QA-SCENARIO-KG-PASS`; verified EXIF metadata stripped via `KgMediaSanitizer`.        |
| **PRD-03** | **Madrasa Pilot Script (Dakhil / Alim / Qawmi)**<br>End-to-end execution: Arabic typography rendering $\to$ Hifz daily Sabaq/Sabqi/Manzil tracking $\to$ Kitab term exams $\to$ Waqf/Lillah charitable donation accounting.      | **PASSED** | Madrasa QA Lead        | QA Execution Report `QA-SCENARIO-MADRASA-PASS`; verified RTL Arabic script rendering and Hifz milestones. |
| **PRD-04** | **Polytechnic & Technical College Pilot Script**<br>End-to-end execution: Semester credit system $\to$ Prerequisite course enrollment $\to$ Continuous internal vs lab final marks $\to$ BTEB transcript generation.             | **PASSED** | Technical Education QA | QA Execution Report `QA-SCENARIO-POLYTECH-PASS`; verified semester credit calculations.                   |
| **PRD-05** | **Responsive Cross-Device & Mobile PWA Testing**<br>Verify UI usability, Bengali fonts, and navigation across Android Chrome, iOS Safari, and Desktop viewports.                                                                 | **PASSED** | Frontend QA Lead       | Playwright cross-browser test suite passing; zero horizontal scroll or font clipping in Bengali UI.       |

---

## Gate 7: Operations, Runbooks & Support Readiness

**Mandatory Requirement**: Tiered support desk operational; incident response runbooks trained; 24/7 on-call escalation active; public status page online.

| Item ID    | Check Item Description                                                                                                                                                                               | Status             | Responsible Owner   | Verifiable Artifact & Evidence Reference                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------- |
| **OPS-01** | **Incident Response Runbook Trained**<br>Conduct tabletop incident response exercise with Breach Response Team executing [breach-response-plan.md](../legal/breach-response-plan.md).                | **BLOCKED (GATE)** | Incident Commander  | Tabletop Exercise After-Action Report (`docs/ops/evidence/tabletop-aar-2026.pdf`) signed by all participants. |
| **OPS-02** | **24/7 On-Call Engineering Escalation Matrix**<br>Establish primary and secondary on-call engineer schedules with automated phone call escalation (PagerDuty / Opsgenie).                            | **IN PROGRESS**    | Head of Engineering | Live Opsgenie on-call schedule configured; test alert acknowledged within 5 minutes.                          |
| **OPS-03** | **Audited Platform Support Impersonation**<br>Verify platform support agents can only view tenant data via time-limited (max 60m), reason-required, read-only impersonation linked to a ticket.      | **PASSED**         | Security Lead       | `support-impersonation.service.ts` tested; audit log entries verified in tenant view.                         |
| **OPS-04** | **Public Independent Status Page Online**<br>Deploy hosted public status page (e.g., `status.smartcampus.ac.bd` hosted independently on Instatus or Better Uptime) tracking API, DB, and SMS health. | **IN PROGRESS**    | SRE Lead            | Live status page URL verified with automated uptime probes.                                                   |
| **OPS-05** | **Emergency Rollback Runbook**<br>Documented and tested zero-data-loss rollback procedure for application code deployments and database schema migrations.                                           | **PASSED**         | DevOps Lead         | Documented in `docs/ops/deployment-rollback-sop.md`.                                                          |

---

## Gate 8: Business, Subscriptions & Onboarding

**Mandatory Requirement**: Automated billing and dunning operational; demo tenant isolated; onboarding wizard tested with pilot institutions.

| Item ID    | Check Item Description                                                                                                                                                                   | Status             | Responsible Owner         | Verifiable Artifact & Evidence Reference                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------- | ----------------------------------------------------------------------------------- |
| **BIZ-01** | **Subscription Billing & Dunning Tested**<br>Verify monthly automated invoice generation, per-seat calculation in poisha, 14-day grace period, and non-destructive read-only suspension. | **PASSED**         | Commercial Lead           | Unit and integration tests passing in `subscription-billing.spec.ts`.               |
| **BIZ-02** | **Demo Tenant Sandbox Isolation**<br>Verify demo tenant (`demo-campus.smartcampus.ac.bd`) runs in strict isolation with synthetic dummy data, auto-resets, and zero real SMS/MFS egress. | **PASSED**         | Product Manager           | Test suite in `onboarding-demo-tenant.spec.ts`; SMS/Payment calls safely mocked.    |
| **BIZ-03** | **Data Migration & Import Wizard Tested**<br>Verify bulk Excel template import for students, teachers, and opening balances with dry-run validation, duplicate checking, and rollback.   | **PASSED**         | Implementation Lead       | Integration tests in `data-import-security.spec.ts`; verified zero partial commits. |
| **BIZ-04** | **Pilot Institution Service Agreements Executed**<br>Execute formal MSA, DPA, and SLA agreements with designated launch pilot schools in Dhaka.                                          | **BLOCKED (GATE)** | CEO / Commercial Director | Fully executed legal contracts deposited in company document repository.            |

---

## Pre-Launch Gating Verdict & Sign-Off Authorization

> **Final Production Launch Decision**:  
> Current Overall Status: **PRE-LAUNCH VERIFICATION IN PROGRESS (GATE-LOCKED)**  
> **6 Mandatory Blocker Gates Pending Execution Prior to Public Pilot Deployment**:
>
> 1. `SEC-06`: Third-party external penetration test execution and clean report.
> 2. `LEG-01`: Formal signed legal opinion from Bangladeshi legal counsel.
> 3. `DAT-01`: Point-in-Time Recovery (PITR) live drill on staging cluster.
> 4. `DAT-06`: Physical master key recovery envelope sealed in bank vault.
> 5. `PRV-01` & `PRV-03`: Live 1.00 BDT SMS and 10.00 BDT bKash/Nagad production gateway verification.
> 6. `OPS-01`: Tabletop incident response exercise.

**Production Deployment Authorization Signature**:

---

**Chief Executive Officer / Managing Director**  
Date: ______ / ______ / 2026
