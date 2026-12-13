# Onboarding & Legacy Data Migration Module

## 1. Overview

The Onboarding Module provides an end-to-end platform-assisted and self-service onboarding wizard for newly provisioned educational institutions (schools, colleges, madrasas, polytechnics, and kindergartens) on the Smart Campus Management Platform. It orchestrates initial school branding, idempotent academic template instantiation, grading policy configuration, fee structure creation, legacy data import with financial ledger balancing, sandbox demo operations, and final go-live gating.

## 2. Onboarding Workflow & Checklist

Every newly provisioned tenant begins with status `ONBOARDING` and is assigned a `TenantOnboardingChecklist` record tracked across 8 structured steps:

```
  1. BRANDING
       ↓
  2. ACADEMIC_TEMPLATE (Idempotent Level/Shift/Department/Group/Subject Application)
       ↓
  3. GRADING_SYSTEM (GPA Scales & Pass Rules)
       ↓
  4. FEE_STRUCTURE (Fee Heads & Tuition Rules)
       ↓
  5. DATA_IMPORT (Bilingual Migration: Students, Teachers, Guardians, Opening Arrears)
       ↓
  6. SMS_WALLET (Wallet Top-Up & Gateway Association)
       ↓
  7. TEST_NOTIFICATION (Live / Simulated Outbound Verification)
       ↓
  8. GO_LIVE_REVIEW (Mandatory Prerequisite Gate & Super Admin Approval)
       ↓
    ACTIVE TENANT & LIVE BILLING
```

### Steps Detail

| Step Key            | Title (English / Bengali)                                        | Domain Description                                                                                                               |
| ------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `BRANDING`          | School Branding & Identity / লোগো এবং পরিচিতি                    | Configures official school name in Bengali/English/Arabic, contact details, motto, and logo assets.                              |
| `ACADEMIC_TEMPLATE` | Academic Structure Template / একাডেমিক কাঠামো টেমপ্লেট            | Applies standardized templates (`school`, `madrasa`, `college`, `polytechnic`, `kg`) idempotently via `AcademicTemplateService`. |
| `GRADING_SYSTEM`    | Grading Policies & GPA Scale / গ্রেডিং পলিসি ও জিপিএ স্কেল         | Sets default grading scale (e.g. Bangladesh NCTB / Madrasa Board 5.00 GPA).                                                      |
| `FEE_STRUCTURE`     | Fee Heads & Tuition Rules / ফি কাঠামো ও টিউশন ফি                 | Establishes standard fee categories (tuition, examination, lab, session fee).                                                    |
| `DATA_IMPORT`       | Data Migration & Opening Balances / তথ্য মাইগ্রেশন ও প্রাথমিক বকেয়া | Uploads legacy spreadsheet records with dry-run, column mapping, and opening arrears ledger debiting.                            |
| `SMS_WALLET`        | SMS Gateway & Top-up / এসএমএস গেটওয়ে ও টপ-আপ                     | Connects notification ledger, verifying initial prepaid SMS credit.                                                              |
| `TEST_NOTIFICATION` | Test Notification Dispatch / টেস্ট নোটিফিকেশন প্রদান               | Sends test notification to verify delivery (simulated for sandbox tenants).                                                      |
| `GO_LIVE_REVIEW`    | Final Go-Live Review / চূড়ান্ত পর্যালোচনা ও লাইভ অনুমোদন             | Submits checklist for super admin review; unlocks full production platform features and subscription.                            |

---

## 3. Legacy Data Migration Engine

The legacy migration tool allows schools transitioning from spreadsheets or legacy offline software to import historical records safely and accurately.

### 1. Bilingual Excel Templates

Downloadable Excel templates provide parallel headers in English and Bengali with built-in validation metadata and sample rows:

- `STUDENTS`: Name (En/Bn), institutional Student ID, gender, date of birth, guardian mobile, BRN/NID.
- `TEACHERS`: Name (En/Bn), Teacher code, designation, official email, mobile, NID.
- `GUARDIANS`: Name (En/Bn), relationship, mobile, linked student ID.
- `OPENING_FEES`: Student ID, opening arrears in integer poisha (`100 poisha = 1 BDT`), carryover reason.
- `PREVIOUS_RESULTS`: Student ID, exam title, subject, marks, grade/GPA.

### 2. Validation & Dry-Run Pipeline

1. **Header Normalization & Custom Column Mapping**: Operators map irregular spreadsheet column headers to standard platform fields.
2. **Field Format Validation**: Enforces strict format rules (e.g., Bangladeshi 11-digit mobile regex `^(\+?880\|0)1[3-9]\d{8}$`, integer poisha for currency, valid ISO birth dates).
3. **Duplicate Detection**: Detects collisions within the uploaded batch and queries existing database records for student codes, staff codes, and phones.
4. **Dry-Run Output**: Produces row-by-row error details (`rowNumber`, `field`, `messageEn`, `messageBn`, `code`) without modifying database tables.

### 3. Financial Opening Balances (Ledger Balance Guarantee)

Carried-over student fee arrears are **never** inserted as arbitrary table values. Instead:

- Each opening fee balance is posted through `StudentLedgerService.recordEntry` with `direction: 'DEBIT'`, `entryType: 'INVOICE_CHARGE'`, and the precise poisha amount.
- This creates an immutable, balanced ledger record that is completely auditable and integrates seamlessly with student billing, receipts, and accounting cost centers.

### 4. Rollback Window

- Every successful commit records created entity IDs and sets a 24-hour rollback window (`rollbackWindowExpiresAt`).
- Executing rollback within this window deletes created entities or, in the case of opening balances, posts compensating `CREDIT` entries with `entryType: 'REVERSAL'`, preserving double-entry integrity.

---

## 4. Sandbox / Demo Mode Architecture

Sales demonstrations and staff onboarding require fully operational tenants that mirror real production environments without posing operational risks.

1. **Flagged Tenant**: Demo tenants have `isDemo: true` set at provisioning.
2. **Outbound SMS Interception**: Real SMS gateways are strictly blocked. Test dispatches and notification attempts are intercepted and routed to simulated logging.
3. **Payment Interception**: Real payment gateways (e.g. bKash, Nagad, SSLCommerz) are blocked.
4. **Automated Reset**: Authorized operators can invoke `resetDemoTenant` at any time to wipe dynamic test entries and re-seed clean standardized Class 6 sections, dummy students, and sample attendance/fee records. Real production tenants (`isDemo: false`) strictly reject reset requests with `403 Forbidden`.

---

## 5. Security & Authorization

- Tenant Operations: Gated by `OnboardingPermissionGuard` requiring `onboarding.manage` (or roles `PRINCIPAL`, `ADMIN`, `SUPER_ADMIN`). Students and guardians are blocked.
- Platform Operations: Gated by `PlatformProvisionGuard` requiring `platform.tenant.provision` (or role `SUPER_ADMIN`).
- Row-Level Security: Both `tenant_onboarding_checklists` and `legacy_migration_batches` enforce forced RLS policies matching `tenant_id = current_setting('app.tenant_id', true)::uuid`.

## 6. Hardened Staged Migration & Validation Guarantees

- **Tenant Guard & Strict Validation**: `TenantOnboardingController` runs `JwtAuthGuard`, `TenantAuthGuard`, and `OnboardingPermissionGuard` in order. All request payloads and `GET /template/preview` query params are validated against `.strict()` Zod schemas (`parseOrBadRequest`), converting schema violations into `400 BadRequestException` instead of leaked validation stack traces.
- **Staged CSV Commit (`LegacyMigrationService`)**: `validateAndDryRun` persists `{ mapping, stagedRows }` inside `columnMapping` upon dry-run pass. `commitBatch` reads those real staged rows to create `STUDENTS`, `TEACHERS`, or `OPENING_FEES` (`StudentLedgerService.recordEntry` with `BigInt` minor units) with fail-closed `FieldEncryptionService` PII encryption (`encryptField`/`blindIndex`), and `rollbackBatch` deletes created teacher/student records or posts ledger reversals.
- **No Test Notification Fallback**: `OnboardingWizardService.sendTestNotification` requires explicit `recipientPhone` (`SMS`) or `recipientEmail` (`EMAIL`) and throws `400 BadRequestException` when missing.
