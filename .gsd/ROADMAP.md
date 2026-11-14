# School Management System (SaaS) — Roadmap

## Phase 1: Foundation — Database, Multi-Tenancy & Auth

> Set up PostgreSQL with Prisma, design the core multi-tenant schema (plans, schools, branches, subscriptions, users, roles, permissions), implement AsyncLocalStorage tenant context, Prisma tenant extension, JWT auth (login/refresh/logout), RBAC permission guard, and subscription feature guard. Seed default plans and permissions.

## Phase 2: SaaS Core & Super Admin Panel

> Tenant provisioning API (school signup → auto-create branch, roles, trial subscription), subscription billing (upgrade/renew/grace period), impersonation mode, global config (SMS/email gateway), SaaS invoice generation, SMS wallet & credit system, system audit logging.

## Phase 3: Core Academic Management

> Academic session CRUD with archival, class/section/shift/group configuration, subject management (compulsory, optional, practical), smart routine builder with teacher conflict detection, syllabus chapter & lesson plan tracker with progress calculation.

## Phase 4: Student Information System (SIS) & Admission

> Online admission engine (circular, application, fee payment, merit/waiting list with quota, auto-convert), 360° student profile (40+ fields, guardian linkage, document vault), student enrollment per session, promotion wizard (bulk promote, auto roll, fail retention), certificate & card studio (ID card, TC, testimonial — bulk PDF).

## Phase 5: Attendance System

> Fast teacher UI (default present, tap absent/late, bulk submit), biometric/RFID webhook integration (ZKTeco), in/out time tracking with configurable late/early-leave thresholds, staff attendance, subject-wise attendance, holiday management, automated absent SMS cron to parents.

## Phase 6: Examination, Grading & Result Processing

> Exam term configuration (CT, Mid-Term, Final with weighted aggregation), mark distribution (CQ/MCQ/Practical with separate pass rules), grade scale management, marks entry with validation, 4th subject GPA logic (Bangladesh rules), result processing engine (BullMQ background job — GPA, merit position, fail list), tabulation sheet, result publish & lock, fee-due result block.

## Phase 7: Finance, Fee Collection & Accounting

> Fee head configuration, class-wise fee structures, student-level waivers (% or flat), automated monthly invoice cron (auto-generate + auto late fine), cash collection (counter POS with receipt print), online payment gateway (bKash/SSLCommerz integration), payment reconciliation, double-entry ledger (auto-post from fee/salary), voucher entry, cashbook & financial reports.

## Phase 8: LMS, Homework & Online Exam

> Digital diary & homework (create, parent view, photo submission), online MCQ & written quiz (timed, shuffled, auto-graded), question bank management, e-resource library (PDF, slides, video links by class/subject), study material access control.

## Phase 9: HR, Payroll & Operations

> Staff profiles & directory, leave application & approval workflow, grade-based payroll (basic + allowances − deductions − PF − loan installment), payslip generation, bank advice sheet export, transport management (vehicle, route, student allocation), live GPS tracking (WebSocket), geofencing alerts, library (book catalog, issue/return), inventory management, hostel room allocation, cashless canteen (RFID wallet, recharge, daily limit, POS order).

## Phase 10: AI Power-Ups

> AI question paper generator (Gemini API integration — class, subject, chapter, difficulty, question type), AI at-risk student predictor (monthly cron — attendance < 70%, declining marks → flag & notify teacher), AI report card remarks generator (personalized feedback from marks & attendance data).

## Phase 11: Frontend — Next.js App Router & Portals

> Subdomain-based routing (middleware.ts), SaaS marketing landing page & pricing calculator, school registration form, super admin dashboard, school public website (notice board, teacher list, gallery, admission form, result search), school ERP dashboard (role-based: principal, accountant, teacher views), student & parent portal (attendance, homework, routine, result card, fee payment).

## Phase 12: Deployment & DevOps

> Docker Compose stack (nextjs-app, nestjs-api, postgres-db, redis-server), Nginx reverse proxy with wildcard SSL (Certbot + Let's Encrypt), Cloudflare wildcard DNS, automated daily DB backup to R2/S3, environment configuration, CI/CD pipeline, monitoring setup.
