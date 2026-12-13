# Platform Support Tickets Module

## 1. Overview & Architecture

The **Support Tickets** module (`backend/src/modules/support-tickets`) provides a platform-wide support desk enabling educational institutions (tenants) to raise, track, and resolve operational and technical issues with platform support engineers. It combines strict multi-tenant data boundaries for customers with a global cross-tenant triage queue for platform support agents.

### Core Security & Architectural Principles

1. **Deny-by-Default Tenant Isolation**:
   - Tickets (`support_tickets`) and conversation messages (`support_ticket_messages`) are strictly tenant-owned tables with enforced Row Level Security (RLS).
   - Tenant users can only view tickets belonging to their own `tenant_id`. Any cross-tenant access attempt yields `NotFoundException` / zero rows.
2. **Role Boundaries & Student/Guardian Block**:
   - Platform support tickets are strictly reserved for institutional staff (Principals, School Admins, designated support staff with `support.create` / `support.read`).
   - Students and guardians are **explicitly blocked** (`ForbiddenException: Students and guardians cannot create or access platform support tickets`).
3. **Audited Ticket-Linked Impersonation**:
   - Platform support agents operate with least privilege (`platform.support.agent`) and **cannot directly view or modify tenant databases**.
   - To investigate customer issues within a school's live environment, agents must initiate a time-limited (max 30 min), reason-required, strictly read-only impersonation session linked directly to the support ticket ID (`POST /platform/support/tickets/:ticketId/impersonate`).
   - Every impersonation event is recorded in the platform audit log AND in the tenant's immutable hash-chain audit log (`SUPPORT_IMPERSONATION_STARTED`), fully visible to the school administration in their access history.
4. **Confidentiality & Internal Notes**:
   - Platform support agents can collaborate on tickets using internal notes (`is_internal_note: true`).
   - Internal notes are **strictly filtered out** from all tenant queries and responses at the database query layer.
5. **SLA Deadlines & Plan-Based Tiers**:
   - SLA targets for first response and resolution are computed dynamically based on the tenant's subscription plan tier (Basic, Standard, Premium) and ticket priority.
   - Background periodic workers detect and flag SLA breaches, alerting platform supervisors.
6. **Attachment Security**:
   - Attachments are validated against a strict MIME and extension allowlist (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`).
   - Executable scripts, batch files, `.php`, `.js`, and SVG files (which can embed `<script>` tags causing Stored XSS) are unconditionally rejected.
   - Size limit: 5MB per file, max 3 files per message. Filenames are sanitized and stored under tenant-scoped paths with random UUIDs.

---

## 2. Plan-Tier SLA Policies

| Plan Tier    | Priority | First Response SLA | Resolution SLA |
| :----------- | :------- | :----------------- | :------------- |
| **PREMIUM**  | URGENT   | 1 Hour             | 6 Hours        |
| **PREMIUM**  | HIGH     | 2 Hours            | 12 Hours       |
| **PREMIUM**  | MEDIUM   | 4 Hours            | 24 Hours       |
| **PREMIUM**  | LOW      | 8 Hours            | 48 Hours       |
| **STANDARD** | URGENT   | 2 Hours            | 12 Hours       |
| **STANDARD** | HIGH     | 4 Hours            | 24 Hours       |
| **STANDARD** | MEDIUM   | 8 Hours            | 48 Hours       |
| **STANDARD** | LOW      | 24 Hours           | 72 Hours       |
| **BASIC**    | URGENT   | 4 Hours            | 24 Hours       |
| **BASIC**    | HIGH     | 8 Hours            | 48 Hours       |
| **BASIC**    | MEDIUM   | 24 Hours           | 72 Hours       |
| **BASIC**    | LOW      | 48 Hours           | 120 Hours      |

---

## 3. Ticket-Linked Support Impersonation Flow

```
[Customer Raises Ticket]
       │
       ▼
[Support Agent Triage Queue (/platform/support/tickets)]
       │
       ▼ (Needs live debugging)
[POST /platform/support/tickets/:ticketId/impersonate]
       │
       ├─► Validates ticket belongs to tenant & agent has platform.support.agent
       ├─► Validates mandatory written reason (min 10 characters)
       ├─► Creates ImpersonationSession with ticketId & isReadOnly: true (max 30m)
       ├─► Generates short-lived Read-Only Impersonation JWT Token
       └─► Appends tamper-evident audit record to tenant's immutable hash chain
```

---

## 4. API Endpoints

### Tenant Support Endpoints (`/api/v1/support/tickets`)

- `POST /` - Create a new support ticket (`support.create`).
- `GET /` - List tenant's own tickets with status and category filters (`support.read`).
- `GET /:id` - Retrieve ticket details and conversation thread (internal notes excluded) (`support.read`).
- `POST /:id/messages` - Post customer reply or additional attachments (`support.create`).
- `POST /:id/rate` - Submit customer satisfaction rating (1-5 stars) upon resolution (`support.read`).

### Platform Support Endpoints (`/platform/support`)

- `GET /tickets` - Global triage queue across all tenants with SLA breach indicators (`platform.support.agent`).
- `GET /tickets/:id` - Full ticket details including internal notes and tenant plan metadata (`platform.support.agent`).
- `POST /tickets/:id/messages` - Post public response or internal note (`platform.support.agent`).
- `PATCH /tickets/:id` - Update status, priority, or assign agent (`platform.support.agent`).
- `POST /tickets/:id/impersonate` - Initiate ticket-linked read-only tenant impersonation (`platform.support.agent`).
- `POST /sla/check-breaches` - Run SLA breach detection job (`platform.support.manage`).
- `GET /metrics` - Retrieve CSAT, breach rates, and ticket distributions (`platform.support.manage`).
- `GET /canned-replies` - List active canned responses (`platform.support.agent`).
- `POST /canned-replies` - Create canned reply template (`platform.support.manage`).
- `PUT /canned-replies/:id` - Update canned reply template (`platform.support.manage`).
- `DELETE /canned-replies/:id` - Remove canned reply template (`platform.support.manage`).

---

## 5. Hardening & Validation Notes

- `TenantSupportController` enforces `TenantAuthGuard` alongside `JwtAuthGuard` and `SupportPermissionGuard`, validates request bodies (`createTicketSchema`, `tenantCreateTicketMessageSchema`, `submitSatisfactionRatingSchema`) and `GET /` filters (`listTicketsQuerySchema`) with strict `.strict()` Zod schemas returning `400 BadRequestException` on unknown fields or invalid enums.
- `tenantCreateTicketMessageSchema` omits `isInternalNote` at the schema boundary so tenant replies can never attempt passing internal note flags.
