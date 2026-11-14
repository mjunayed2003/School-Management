# PROJECT: Smart Campus Management Platform

## What this is

A multi-tenant SaaS campus management platform for Bangladeshi educational institutions: KG, school, madrasa, college and polytechnic. It covers academics, admissions, attendance, exams, finance and accounting, HR, student welfare, communication, operations (transport, library, hostel, canteen, assets), reporting, device integration, and platform administration (billing, support, onboarding). It stores sensitive data of minors, so security and privacy are the top priority.

## Stack

TypeScript (strict mode everywhere), NestJS (API), PostgreSQL with Row-Level Security, Redis (cache and queues), Next.js (web and PWA), Docker. Monorepo layout: apps/api, apps/web, packages/shared, docs/.

## Language

Bangla (Unicode) is first-class: UI, SMS, PDFs, search, sorting, number and date formatting. Arabic support is required for madrasa. Never assume ASCII-only names.

## Architecture principles

1. Modular monolith: each domain is an isolated module with its own folder, public service interface, DTOs, events and tests. Modules talk through service interfaces and domain events, never by reaching into another module's tables.
2. Every module can be enabled or disabled per tenant plan through feature flags enforced on the server.
3. Institution type (kg, school, madrasa, college, polytechnic) changes behavior through configuration and templates, never through hardcoded if-else on type.
4. All business rules (grading, fees, academic structure, leave policy) are configurable per tenant and versioned.
5. Money is stored as integer minor units. Dates are stored in UTC and shown in Asia/Dhaka.
6. Every list endpoint is paginated, filterable and has a hard maximum page size.

## Security rules (non-negotiable)

1. Every tenant-owned table has tenant_id NOT NULL and a PostgreSQL RLS policy. tenant_id comes only from the authenticated session, never from client input.
2. Deny by default authorization. Role and permission checks on the server for every route. Always prevent IDOR by checking ownership and tenant.
3. Passwords: Argon2id. Short-lived access tokens, rotating refresh tokens with reuse detection. Rate limiting and lockout. TOTP 2FA mandatory for admin, accountant and super admin.
4. Validate all input with allowlist schemas and reject unknown fields. Parameterized queries only. Strict security headers and CORS allowlist.
5. No hardcoded secrets. Validated environment config. Never log secrets, tokens or personal data.
6. Encrypt sensitive fields at rest at application level (birth registration number, NID, phone, health data) with key rotation support.
7. Append-only audit log for all sensitive actions: who, when, tenant, old value, new value, IP.
8. File uploads: validate by content, size limits, random names, tenant-scoped storage, signed short-lived URLs.
9. Payments and webhooks: signature verification, idempotency, server-side amounts only.
10. Dependencies: pinned, minimal, scanned. Report every new dependency and the reason.
11. Generic errors to clients, detailed logs on the server only.

## Working rules

- Before coding: write a short plan and list the files you will change. Keep each change small and focused.
- Write tests for every feature, including negative tests: cross-tenant access, privilege escalation, IDOR, invalid input.
- Never weaken a security check to make a test pass.
- Document each module in docs/modules/<name>.md.
- Use dummy data only. Never request or store real credentials or real student data.
- Finish every task with: summary, files changed, security assumptions, open risks.
- If a requirement is ambiguous, state your assumption in the plan and continue; do not silently guess.
