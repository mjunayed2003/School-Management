# Developer Onboarding & Quick Start Guide

Welcome to the **Smart Campus Management Platform** engineering workspace. This guide allows any new engineer to bootstrap the development environment, launch local dependencies via Docker, and start development in **under 10 minutes**.

---

## 1. Prerequisites (2 Minutes)

Ensure the following tools are installed on your host machine:

- **Node.js:** `v22.14.0` (Active LTS) - Recommended installation via [nvm](https://github.com/nvm-sh/nvm):
  ```bash
  nvm use || nvm install
  ```
- **pnpm:** `10.x` or higher (enable via corepack):
  ```bash
  corepack enable
  corepack prepare pnpm@latest --activate
  ```
- **Docker & Docker Compose:** Docker Desktop or Docker Engine `v24+`.
- **Git:** With conventional commit support.

---

## 2. Clone & Install Dependencies (2 Minutes)

Clone the repository and install dependencies with `pnpm`:

```bash
git clone https://github.com/your-org/School_Management_System.git
cd School_Management_System

# Install all workspace dependencies
pnpm install
```

---

## 3. Environment Configuration (1 Minute)

Initialize your local environment variables from the template:

```bash
# Copy the development environment template
cp .env.example .env
```

> [!NOTE]
> The ports in `.env.example` and `docker-compose.dev.yml` are bound strictly to `127.0.0.1` for local developer workstation security.

---

## 4. Launch Local Infrastructure (2 Minutes)

Start PostgreSQL 16, Redis 7, and Mailpit using Docker Compose:

```bash
# Launch containers in detached mode
docker compose -f docker-compose.dev.yml up -d

# Verify services are healthy
docker compose -f docker-compose.dev.yml ps
```

The following local services will be available:

- **PostgreSQL 16:** `127.0.0.1:5432` (Database: `smart_campus_dev`)
- **Redis 7:** `127.0.0.1:6379`
- **Mailpit (Web Mailbox):** [http://127.0.0.1:8025](http://127.0.0.1:8025)
- **Mailpit (SMTP Ingress):** `127.0.0.1:1025`

---

## 5. Build & Start Development Servers (3 Minutes)

Run the monorepo development servers concurrently:

```bash
# Run backend API, frontend web, and packages in watch mode
pnpm dev
```

- **NestJS API Server:** [http://127.0.0.1:4000/api/v1](http://127.0.0.1:4000/api/v1)
- **Next.js Web Portal:** [http://127.0.0.1:3000](http://127.0.0.1:3000)

---

## 6. Daily Development Commands

| Command                                         | Purpose                                                               |
| :---------------------------------------------- | :-------------------------------------------------------------------- |
| `pnpm build`                                    | Compiles all packages and applications with strict TypeScript checks. |
| `pnpm lint`                                     | Runs ESLint across all workspaces with `eslint-plugin-security`.      |
| `pnpm format`                                   | Formats all files with Prettier.                                      |
| `pnpm typecheck`                                | Validates TypeScript types across all workspaces with `tsc --noEmit`. |
| `pnpm test`                                     | Runs all unit test suites using Vitest.                               |
| `pnpm test:e2e`                                 | Executes end-to-end API HTTP integration tests with Supertest.        |
| `docker compose -f docker-compose.dev.yml down` | Stops the local database, Redis, and Mailpit containers.              |

---

## 7. Pre-commit Hooks & Code Quality

The repository utilizes **Husky** and **lint-staged** to verify quality before commits are accepted:

1. **Linting & Formatting:** Automatically formats changed files and runs ESLint security rules.
2. **Secret Scanning:** Executes Gitleaks against staged files to prevent accidental credential leakage.
3. **Commit Conventions:** Enforces [Conventional Commits](https://www.conventionalcommits.org/) (e.g., `feat(auth): add totp verification`, `fix(attendance): prevent duplicate roll call`).
