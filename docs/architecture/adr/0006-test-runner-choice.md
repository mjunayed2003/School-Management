# ADR 0006: Test Runner & API Testing Framework Choice

- **Status:** Accepted
- **Date:** 2026-11-15
- **Author:** System Architecture Team

---

## 1. Context and Problem Statement

The Smart Campus Management Platform requires a fast, reliable, and unified testing framework across its monorepo packages (`apps/api`, `apps/web`, `packages/shared`). As established in [AGENTS.md](file:///D:/Node%20Project/School_Management_System/backend/AGENTS.md), comprehensive unit and integration testing—including negative tests for cross-tenant access, IDOR vulnerabilities, and privilege escalation—is non-negotiable.

We must select a test runner for unit tests and a framework for HTTP API integration testing that:

- Integrates seamlessly with TypeScript strict mode and modern ECMAScript Modules (ESM).
- Delivers ultra-fast test execution and instantaneous watch mode to maintain developer velocity.
- Operates smoothly across both Node.js (NestJS API) and React (Next.js web) environments in a pnpm monorepo.
- Minimizes configuration divergence between the build pipeline and test runner.
- Enables robust, real-world HTTP request simulation against NestJS controllers with Supertest.

---

## 2. Considered Options

### Option 1: Jest + ts-jest / babel-jest

- _Description:_ The traditional testing framework standard in the JavaScript/TypeScript ecosystem for over a decade.
- _Pros:_
  - Ubiquitous documentation, extensive community plugins, and default NestJS CLI tooling.
  - Mature ecosystem with battle-tested snapshot and mocking utilities.
- _Cons:_
  - **ESM Friction:** Native ESM support in Jest remains experimental and cumbersome when paired with TypeScript, often requiring complex transform configurations or experimental Node flags (`--experimental-vm-modules`).
  - **Slow Transformation Overhead:** `ts-jest` compiles every test file and imported module on the fly via the TypeScript compiler, leading to slow startup times and high CPU usage in multi-package monorepos.
  - **Config Duplication:** Requires maintaining distinct Babel/ts-jest configurations separate from Next.js and Vite build tools.

### Option 2: Vitest + Supertest (Selected)

- _Description:_ A next-generation test runner powered by Vite, designed for modern ESM-first TypeScript monorepos, paired with Supertest for API HTTP integration tests.
- _Pros:_
  - **Blazing Fast Performance:** Leverages Vite's out-of-the-box esbuild pipeline for instant TypeScript transpilation, outperforming Jest by 3x–10x on cold runs and watch mode.
  - **Native ESM & Workspace Support:** First-class support for native ESM, TypeScript path aliases (`tsconfig.json` paths), and multi-project monorepo workspaces without Babel or ts-jest boilerplate.
  - **Jest Compatibility:** Provides a drop-in compatible API (`describe`, `it`, `expect`, `vi.fn`, `vi.spyOn`), minimizing the learning curve for developers accustomed to Jest.
  - **Integrated Code Coverage:** Out-of-the-box V8 native code coverage via `@vitest/coverage-v8`, avoiding instrumentation overhead.
  - **Unified Testing Stack:** Same test runner runs backend NestJS unit tests, shared Zod schema tests, and frontend React component tests.
  - **Supertest Synergy:** Integrates smoothly with Supertest to execute end-to-end HTTP integration assertions against running NestJS `INestApplication` instances.
- _Cons:_
  - Newer ecosystem than Jest, though widely adopted in enterprise production environments.
  - NestJS CLI generators default to Jest scaffolding, requiring minor initial configuration adjustments.

---

## 3. Decision Outcome

**Chosen Option:** **Option 2: Vitest for Unit Tests, Supertest for API HTTP Tests**.

We adopt **Vitest** across all monorepo packages (`apps/api`, `apps/web`, `packages/shared`) for unit and domain logic testing. For API integration testing in `apps/api`, we standardize on **Supertest** (`supertest` and `@types/supertest`) to exercise NestJS HTTP endpoints, guards, filters, and interceptors against an ephemeral test application instance.

---

## 4. Consequences and Mitigations

### Positive Consequences

- **Rapid CI and Local Feedback:** Test suites execute in seconds, encouraging developers to practice continuous Test-Driven Development (TDD).
- **Zero Transform Complexity:** Vitest resolves TypeScript types and monorepo workspace packages natively without build artifacts.
- **Unified Developer Experience:** A single test configuration syntax and assertion library across backend, frontend, and shared libraries.

### Negative Consequences & Mitigations

- **NestJS Decorator & Metadata Reflection:**
  - _Mitigation:_ Vitest configuration in `apps/api/vitest.config.ts` includes `unplugin-swc` or SWC transformer plugins with `experimentalDecorators: true` and `emitDecoratorMetadata: true` to ensure NestJS dependency injection works flawlessly under Vitest.

---

## 5. Explicit Assumptions

1. Developers execute unit tests locally via `pnpm test` and end-to-end integration tests via `pnpm test:e2e`.
2. CI pipelines execute unit tests and integration tests against real containerized PostgreSQL instances, never mocking database RLS policies.
3. Node.js version 20 LTS or higher is used across local environments, CI workers, and Docker images.
