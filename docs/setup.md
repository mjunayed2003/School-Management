# Developer Onboarding & Quick Start Guide

Welcome to the **Smart Campus Management Platform** engineering workspace. This guide enables any engineer to set up their local development environment and run the full stack in **under 10 minutes**, with **NO local Docker containers required**.

---

## 1. Prerequisites (2 Minutes)

Ensure the following tools are installed on your host machine:

- **Node.js:** `v22.14.0` (Active LTS) - Pinned in [.nvmrc](file:///D:/Node%20Project/School_Management_System/.nvmrc). Use [nvm](https://github.com/nvm-sh/nvm):
  ```bash
  nvm use || nvm install
  ```
- **pnpm:** `v10.x` or higher (enable via corepack):
  ```bash
  corepack enable
  corepack prepare pnpm@latest --activate
  ```
- **Git:** With standard conventional commit support.
- **Hosted Cloud Accounts:**
  - **Dev PostgreSQL:** Hosted [Supabase](https://supabase.com) project (development tier).
  - **Dev Redis:** Hosted [Upstash Redis](https://upstash.com) cluster with TLS (`rediss://`).

---

## 2. Clone & Install Dependencies (2 Minutes)

Clone the repository and install all workspace dependencies using `pnpm`:

```bash
git clone https://github.com/your-org/School_Management_System.git
cd School_Management_System

# Install dependencies across backend, frontend, and packages
pnpm install
```

---

## 3. Environment Configuration (2 Minutes)

The monorepo uses separate environment templates for backend and frontend.

### 3.1 Backend Configuration

Copy the template:

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and update the database and Redis credentials:

- `DATABASE_URL`: Session pooler URL using the unprivileged `app_runtime` role (`sslmode=require`).
- `DIRECT_URL`: Direct database connection using owner role (`postgres`), used only for running migrations.
- `ALLOWED_DEV_DB_HOST`: Hostname of your dev Supabase instance (safety guard preventing accidental connection to production).
- `REDIS_URL`: Hosted TLS Redis URL (`rediss://...`).
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: Development secret keys.
- `ENCRYPTION_KEY`: 32-byte (64 hex characters) AES-256 key for sensitive data fields.

### 3.2 Frontend Configuration

Copy the template:

```bash
cp frontend/.env.example frontend/.env
```

Ensure `NEXT_PUBLIC_API_URL` points to `http://localhost:4000/api/v1`.

---

## 4. Supabase Hardening Checklist (2 Minutes)

To protect minors' data and enforce PostgreSQL Row-Level Security (RLS), perform this one-time checklist in your Supabase project dashboard:

- [ ] **Disable PostgREST Data API Auto-Exposure:**
  - Navigate to **Project Settings > API**.
  - In development and production, disable exposing public tables or revoke all privileges from `anon` and `authenticated` roles on `schema public`.
  - The platform backend connects directly via Node.js PostgreSQL driver (`pg` / `Prisma`); it never uses Supabase REST API or client SDKs.
- [ ] **Never Use Supabase API Keys:**
  - Do not set `SUPABASE_ANON_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in application environment files.
  - The backend startup validator will abort immediately if any Supabase API key is detected.
- [ ] **Enforce TLS for All Connections:**
  - Ensure all database URLs include `?sslmode=require`.
- [ ] **Verify Database Roles:**
  - Confirm `app_runtime` has `NOBYPASSRLS` and does not own the tables.

---

## 5. Database Migration & Baseline Seed (1 Minute)

Run the Prisma migration runner against your hosted database:

```bash
# Apply pending migrations using DIRECT_URL (owner role)
pnpm db:migrate

# Seed initial baseline configurations
pnpm db:seed
```

---

## 6. Start Development Servers (1 Minute)

Run both the NestJS API and Next.js Web Portal simultaneously with hot reload:

```bash
pnpm dev
```

The servers will be accessible at:

- **NestJS API Server:** [http://localhost:4000/api/v1](http://localhost:4000/api/v1)
- **API Health Check:** [http://localhost:4000/api/v1/health](http://localhost:4000/api/v1/health)
- **Next.js Web Portal:** [http://localhost:3000](http://localhost:3000)

---

## 7. Daily Development Commands

All development tasks are managed through root pnpm scripts:

| Command               | Description                                                                             |
| :-------------------- | :-------------------------------------------------------------------------------------- |
| `pnpm dev`            | Starts backend and frontend concurrently in watch/hot-reload mode.                      |
| `pnpm build`          | Compiles all workspaces (backend, frontend, shared) with strict TypeScript checks.      |
| `pnpm lint`           | Runs ESLint with `eslint-plugin-security` across all workspaces.                        |
| `pnpm lint:fix`       | Automatically fixes ESLint rule violations.                                             |
| `pnpm format`         | Formats code with Prettier.                                                             |
| `pnpm format:check`   | Verifies formatting compliance across all files.                                        |
| `pnpm typecheck`      | Runs `tsc --noEmit` across all workspaces.                                              |
| `pnpm test`           | Executes unit test suites with Vitest across all packages.                              |
| `pnpm test:e2e`       | Runs API HTTP integration tests with Supertest against NestJS.                          |
| `pnpm db:migrate`     | Deploys migrations to database using `prisma migrate deploy` (`DIRECT_URL`).            |
| `pnpm db:migrate:dev` | Generates a new migration SQL file for review using `prisma migrate dev --create-only`. |
| `pnpm db:seed`        | Runs the database seed script with safety guard verification.                           |
