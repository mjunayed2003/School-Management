# Phase 11: Frontend — Plan 3: Integration, Verification & Production Build

## 1. Goal

Integrate the frontend with the backend REST APIs, verify end-to-end data flow (Auth, Tenancy, Academic, SIS, Attendance, Exam, Finance, LMS, Operations, AI), and verify production Next.js build (`next build`).

## 2. Verification Steps

1. API client connecting to NestJS backend (`/api/v1/auth/login`, `/api/v1/academic`, `/api/v1/attendance`, `/api/v1/finance`, `/api/v1/ai`).
2. Type checking and linting pass with zero errors.
3. `pnpm run build` succeeds generating optimized static and dynamic routes.
