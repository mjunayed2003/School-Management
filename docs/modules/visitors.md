# Visitor & Gate Pass Management Architecture

## 1. Overview

The Visitors module (`backend/src/modules/visitors`) handles campus gate security, pre-registration, walk-in visitor verification, digital gate badge generation, blacklist screening, and overstay monitoring.

- **Tenant Isolation & Forced RLS**: `visitor_logs` and `visitor_blacklists` enforce `tenant_id NOT NULL`, `ENABLE & FORCE ROW LEVEL SECURITY`, `app_runtime` role grants, and transaction-local `TenantDbService` execution.
- **Field-Level Encryption & Masking**: Sensitive visitor ID numbers (`NID`, `PASSPORT`, `DRIVING_LICENSE`, `BIRTH_REGISTRATION`) are encrypted via `FieldEncryptionService` with a SHA blind index (`id_number_blind_index`) and always masked in API responses (`maskedIdNumber`, last 4 digits only).
- **Security Blacklist Enforcement**: Matches normalized Bangladeshi phone numbers (`+88` / `88` / `01...`), visitor names, and encrypted ID blind indices both during registration and at gate check-in.

## 2. Endpoints

| Method   | Route                            | Permission         | Description                                                  |
| -------- | -------------------------------- | ------------------ | ------------------------------------------------------------ |
| `GET`    | `/api/v1/visitors`               | `visitor.log`      | List visitors with pagination, status, date, and search      |
| `POST`   | `/api/v1/visitors/pre-register`  | `visitor.register` | Pre-register or log walk-in visitor (defaults host to actor) |
| `POST`   | `/api/v1/visitors/:id/check-in`  | `visitor.log`      | Issue badge, screen blacklist, notify host via real contact  |
| `POST`   | `/api/v1/visitors/:id/check-out` | `visitor.log`      | Record visitor departure from campus                         |
| `POST`   | `/api/v1/visitors/:id/cancel`    | `visitor.register` | Cancel a pre-registered pass before check-in                 |
| `GET`    | `/api/v1/visitors/:id/badge`     | `visitor.log`      | Fetch printable badge details and cryptographic verification |
| `GET`    | `/api/v1/visitors/reports/daily` | `visitor.manage`   | Daily gate summary and >8h overstay visitor monitor          |
| `GET`    | `/api/v1/visitors/blacklist`     | `visitor.manage`   | List active institutional blacklist entries                  |
| `POST`   | `/api/v1/visitors/blacklist`     | `visitor.manage`   | Add individual to institutional security blacklist           |
| `DELETE` | `/api/v1/visitors/blacklist/:id` | `visitor.manage`   | Deactivate blacklist record                                  |

## 3. Frontend Components

Located at `frontend/src/app/(dashboard)/dashboard/visitors/`:

- `page.tsx`: Permission-gated (`visitor.log` / `visitor.manage`) dashboard container using PeopleDesk green theme (`#2E7D32`, `#256828`, `#EDF7EE`, `rounded-none`).
- `_components/VisitorsSummaryCards.tsx`: Live KPI summary cards.
- `_components/VisitorsRegisterTab.tsx`: Server-filtered gate register table with check-in, check-out, cancel, and badge print actions.
- `_components/VisitorsReportsTab.tsx`: Daily summary & >8-hour overstay alert table.
- `_components/VisitorsBlacklistTab.tsx`: Active blacklist management (add/remove).
- `_components/VisitorModals.tsx`: Walk-in registration, gate check-in, and printable digital pass modals.
