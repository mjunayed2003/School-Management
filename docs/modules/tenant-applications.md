# Tenant Applications Module

## 1. Overview

The Tenant Applications module handles the prospective institutional customer intake pipeline for Smart Campus Management Platform. Educational institutions in Bangladesh (schools, colleges, madrasas, polytechnics, and kindergartens) submit applications without requiring initial user authentication.

Because the intake endpoint is public and collects contact details of institutional representatives, security and anti-abuse safeguards are top priorities. The module resides entirely at the platform layer (not tenant-owned) and operates in the platform database context.

---

## 2. Public Endpoints (`/public/v1`)

### 1. `POST /public/v1/tenant-applications`

Accepts intake submissions from prospective educational institutions.

#### Payload Schema (Strict Allowlist Zod Schema)

- `nameBn`: Institution name in Bengali (min 2, max 255, Unicode NFKC normalized).
- `nameEn`: Institution name in English (min 2, max 255, Unicode NFKC normalized).
- `institutionType`: `kg` | `school` | `madrasa` | `college` | `polytechnic`.
- `district`: Official district in Bangladesh (min 2, max 100).
- `address`: Detailed physical address (optional, max 500).
- `studentCountEstimate`: Approximate student count (integer, 1 - 100,000).
- `contactName`: Name of the contact representative (min 2, max 100).
- `contactRole`: Designation (e.g. Principal, Headmaster, Director, Committee Member).
- `phone`: Bangladeshi mobile number (`^(\+?880|0)1[3-9]\d{8}$`).
- `email`: Valid institutional contact email.
- `preferredPlan`: Active subscription plan tier code (`BASIC`, `STANDARD`, `PREMIUM`).
- `message`: Optional message / requirements note (max 2000).
- `consent`: Boolean `true` (mandatory agreement to Terms and Privacy Policy).
- `captchaToken`: Anti-bot CAPTCHA token (verified via `CaptchaAdapter`).
- `websiteUrl`: Honeypot field (hidden in UI). If submitted by a bot, the request is silently dropped without DB insertion.

#### Security & Privacy Safeguards

1. **Deny Unknown Fields**: `.strict()` validation rejects any unrecognized JSON fields.
2. **Anti-Bot & Honeypot**: Failed CAPTCHA or populated honeypot field rejects or drops bot submissions immediately.
3. **Application-Level Encryption & Blind Indexing**: Contact phone and email are encrypted with AES-256-GCM authenticated encryption (`FieldEncryptionService`). Deterministic HMAC-SHA256 blind indexes (`contact_phone_bidx`, `contact_email_bidx`) are stored for exact-match searches and duplicate detection without decrypting records.
4. **Source IP Privacy**: Client IPs are never stored in plain text. A SHA-256 hash (`source_ip_hash`) is stored for blocklisting and rate limiting.
5. **Duplicate Suppression**: If the same email blind index, phone blind index, or institution name was submitted within 24 hours (`DUPLICATE_WINDOW_HOURS`), the system suppresses duplicate row creation and returns the identical generic success message.
6. **Blocklist Enforcement**: Submissions from blacklisted email blind indexes, phone blind indexes, or source IP hashes are dropped silently.
7. **Generic Response**: Returns `{ success: true, message: 'Application received successfully...' }` regardless of whether the record was created, duplicate-suppressed, or dropped by honeypot/blocklist, preventing identity enumeration.
8. **Restricted INSERT Function**: The public insertion executes via a PostgreSQL `SECURITY DEFINER` function `submit_tenant_application(...) RETURNS UUID` with INSERT-only rights. Public queries can never execute a `SELECT` against `tenant_applications`.
9. **Zero Applicant Account Links**: No direct account generation links or credentials are sent to the applicant email on submission.
10. **Platform Support Alert**: A notification is sent to the platform support team via `NotificationsPublicService.sendPlatformAlert` containing only non-sensitive institution details (name, district, student estimate) with zero personal PII.

---

### 2. `GET /public/v1/plans`

Read-only endpoint returning active subscription tiers and current pricing directly from the database `subscription_plans` and `subscription_plan_versions` tables (the single source of truth; never hardcoded in frontends).

#### Response Payload

- `tier`: Plan tier identifier (e.g., `BASIC`, `STANDARD`, `PREMIUM`).
- `name`: English display name.
- `nameBn`: Bengali display name.
- `description`: Plan description.
- `perStudentMonthlyPoisha`: Minor unit price per student per month (100 poisha = 1 BDT).
- `minimumMonthlyFeePoisha`: Minimum monthly commitment in poisha.
- `annualDiscountBasisPoints`: Discount for upfront annual billing in basis points (e.g., 1500 = 15%).
- `oneTimeSetupFeePoisha`: Initial onboarding / setup fee.
- `trialPeriodDays`: Free trial period duration in days.
- `includedModules`: Array of entitled module codes.
- `notes`: Clarifications that SMS dispatches and biometric/RFID hardware are billed separately.

---

## 3. Platform Administration Endpoints (`/platform/applications`)

Access to the platform management routes requires:

- `PlatformCorsGuard`: Origin verification.
- `SuperAdminGuard`: Valid platform JWT cookie/bearer token, `userType === 'super_admin'`, mandatory session 2FA (`mfaVerified === true`), and optional IP allowlisting.
- `ApplicationPermissionsGuard`: Enforces `platform.applications.read` (for GET) or `platform.applications.manage` (for write/status/notes).

### Endpoints

| Method   | Path                                           | Required Permission            | Description                                                                                                             |
| -------- | ---------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/platform/applications`                       | `platform.applications.read`   | Paginated list of applications with filters (`status`, `institutionType`, date range, search). Sensitive PII is masked. |
| `GET`    | `/platform/applications/:id`                   | `platform.applications.read`   | View complete application details. Contact phone and email are decrypted for operator review. Includes review notes.    |
| `POST`   | `/platform/applications/:id/notes`             | `platform.applications.manage` | Add internal review note (`content`). Audited.                                                                          |
| `PATCH`  | `/platform/applications/:id/status`            | `platform.applications.manage` | Update status (`PENDING`, `CONTACTED`, `APPROVED`, `REJECTED`, `SPAM`).                                                 |
| `POST`   | `/platform/applications/bulk-spam`             | `platform.applications.manage` | Bulk mark multiple applications as SPAM. Audited.                                                                       |
| `GET`    | `/platform/applications/blocklist/entries`     | `platform.applications.read`   | List active blocklist entries with pagination.                                                                          |
| `POST`   | `/platform/applications/blocklist/entries`     | `platform.applications.manage` | Add an email, phone, or IP hash to the blocklist.                                                                       |
| `DELETE` | `/platform/applications/blocklist/entries/:id` | `platform.applications.manage` | Remove an entry from the blocklist.                                                                                     |
| `POST`   | `/platform/applications/retention/anonymize`   | `platform.applications.manage` | Run scheduled or manual data retention anonymization.                                                                   |

---

## 4. Application Status Lifecycle & Approval Workflow

```
                   ┌─────────────┐
                   │   PENDING   │
                   └──────┬──────┘
                          │
          ┌───────────────┼───────────────┬──────────────┐
          ▼               ▼               ▼              ▼
   ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌───────────┐
   │  CONTACTED  │ │  APPROVED   │ │  REJECTED   │ │   SPAM    │
   └─────────────┘ └──────┬──────┘ └─────────────┘ └───────────┘
                          │
                          ▼
             [Onboarding Provisioning]
            - Tenant created (TRIAL)
            - Default Campus Branch created
            - Principal User created (Forced 2FA)
            - Tenant linked (tenant_id)
```

### Approval Flow

1. Super Admin reviews the application details.
2. When status is transitioned to `APPROVED`:
   - System decrypts the verified contact email and phone.
   - Generates or validates unique institutional `subdomain`.
   - Invokes `OnboardingPublicApi.provisionTenant(...)`:
     - Creates tenant record in `TRIAL` subscription status.
     - Creates default `'MAIN'` branch.
     - Provisions initial Principal user account with forced 2FA enrollment.
     - Generates onboarding wizard checklist.
   - Links resulting `tenantId` to `tenant_applications.tenant_id`.
   - Records `reviewedBy: actorId` and `reviewedAt: CURRENT_TIMESTAMP`.
   - Emits immutable audit log entry.

### Rejection Flow

- Transitioning to `REJECTED` strictly requires a non-empty `rejectionReason` (min 3 characters).
- Records `reviewedBy`, `reviewedAt`, and logs audit trail.

---

## 5. Data Retention & Anonymization

To comply with minor data protection and privacy standards, rejected and spam applications older than 30 days (`RETENTION_ANONYMIZE_DAYS`) are automatically anonymized by `TenantApplicationsRetentionService`:

- Clears institution names to `'[ANONYMIZED]'`.
- Sets addresses and messages to `null`.
- Sets student count estimate to `0`.
- Overwrites contact PII and encrypted fields with `'[ANONYMIZED]'`.
- Overwrites blind indexes and IP hashes with `'[ANONYMIZED]'`.
- Deletes all internal review notes.
- Records `TENANT_APPLICATION_ANONYMIZED` audit event.

---

## 6. Database Schema & Migration

### Tables

1. `tenant_applications`: Platform master table storing prospective applications.
2. `tenant_application_notes`: Internal audit notes attached to an application.
3. `tenant_application_blocklists`: Hash-based blocklist for abusive emails, phones, and IP addresses.

### Security Definer Function

```sql
CREATE OR REPLACE FUNCTION submit_tenant_application(
    p_name_bn VARCHAR,
    p_name_en VARCHAR,
    p_institution_type "InstitutionType",
    p_district VARCHAR,
    p_address TEXT,
    p_student_count_estimate INTEGER,
    p_contact_name VARCHAR,
    p_contact_role VARCHAR,
    p_contact_phone_encrypted TEXT,
    p_contact_phone_bidx VARCHAR,
    p_contact_email_encrypted TEXT,
    p_contact_email_bidx VARCHAR,
    p_preferred_plan VARCHAR,
    p_message TEXT,
    p_consent_version VARCHAR,
    p_source_ip_hash VARCHAR
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
...
```

Explicit GRANTs allow `app_runtime` execution of `submit_tenant_application` and platform DML.
