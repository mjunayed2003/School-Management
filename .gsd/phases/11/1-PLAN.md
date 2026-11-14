# Phase 11: Frontend — Next.js App Router Multi-Portals — Plan 1: Project Setup & Subdomain Routing

## 1. Goal

Initialize the Next.js 15+ App Router application with Tailwind CSS, Lucide icons, and Shadcn UI styled components. Configure multi-tenant subdomain and custom domain routing middleware to direct requests to the appropriate portal (SaaS landing / Super Admin vs School Public Website vs School ERP vs Student/Parent Portal).

## 2. Requirements & Architecture

1. **Multi-Domain / Subdomain Architecture**:
   - `yoursaas.com` / `www.yoursaas.com`: SaaS Landing page, Feature matrix, Pricing plans calculator, 14-day free trial registration form.
   - `superadmin.yoursaas.com` or `/superadmin`: Super Admin SaaS console (School onboarding, subscriptions, global settings, SMS credit store, impersonation).
   - `[subdomain].yoursaas.com` (e.g. `ideal.yoursaas.com`):
     - `/`: Dynamic School Public Website (Banner, notices, admissions circular, faculty directory, result search).
     - `/admission`: Public online student application portal.
     - `/portal`: Student and Parent self-service portal (Attendance register, homework diary, marksheet download, fee invoices, bKash checkout).
     - `/app`: Staff & School Admin ERP (Principal dashboard, teacher routine & marks entry, accountant fee collection POS, operations & AI tools).
2. **Next.js 15+ App Router Middleware**:
   - `middleware.ts` extracts `host` header, isolates subdomain or custom domain, checks tenant resolution, and rewrites path to `(saas)`, `(public-school)`, or `(erp)`.
3. **API Client & Authentication State**:
   - Universal API client with JWT bearer token management, automatic refresh token rotation, and tenant `x-school-id` / subdomain header transmission.

## 3. Verification Criteria

- Next.js project created and builds cleanly with TypeScript and Tailwind CSS.
- Subdomain middleware correctly routes requests based on Host header.
