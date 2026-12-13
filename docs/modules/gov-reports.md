# Government & Education Board Reports Module

## 1. Overview & Architecture

The **Gov Reports** module (`backend/src/modules/gov-reports`) generates Bangladesh compliance reports for **BANBEIS** (`EMIS_ENROLLMENT`), **DSHE** (`TEACHER_MPO_PROFILE`), **Education Boards** (`RESULTS_SUMMARY`), and the **Ministry of Education** (`INSTITUTION_PROFILE`) with dynamic column mappings and formula-safe UTF-8 BOM CSV exports.

## 2. Security & Tenant/Branch Isolation

1. **Guards**: Protected by `JwtAuthGuard`, `TenantAuthGuard`, and `ReportingPermissionGuard` requiring `gov.report.generate`.
2. **Allowlisted Field Mapping**: Each `templateType` defines an explicit `ALLOWED_SOURCE_FIELDS` allowlist preventing mapping of sensitive PII fields (phone, NID, financial balances, salary).
3. **Branch Scoping**: Non-org-wide users requesting another `branchId` are denied with `ForbiddenException`.
4. **Strict Validation**: All Zod schemas enforce `.strict()` and convert validation failures into `400 BadRequestException` alongside `ParseUUIDPipe` on template IDs.
5. **Audit Trail & Formula Protection**: `GOV_TEMPLATE_CREATED`, `GOV_TEMPLATE_UPDATED`, and `GOV_REPORT_EXPORTED` are recorded via `AuditService` inside the tenant transaction; CSV outputs prefix UTF-8 BOM (`\uFEFF`) and neutralize `=`, `+`, `-`, `@`, `\t`, `\r` cells via `sanitizeSpreadsheetCell`.

## 3. Endpoints

- `GET /api/v1/gov-reports/templates` — List institution templates (max 100)
- `POST /api/v1/gov-reports/templates` — Save a validated custom mapping preset
- `PATCH /api/v1/gov-reports/templates/:id` — Update mapping preset and bump version
- `POST /api/v1/gov-reports/preview` — Aggregate real database records for live preview
- `POST /api/v1/gov-reports/export` — Generate and stream UTF-8 BOM CSV export from dynamic preset or template ID
- `POST /api/v1/gov-reports/templates/:id/export` — Export CSV from saved template ID
