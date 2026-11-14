# School Management System (SaaS) — Specification

> **Status: FINALIZED**

## Overview

A multi-tenant SaaS School Management System for Bangladesh's education sector. All school data resides in a single PostgreSQL database, isolated by `schoolId`. Feature access is controlled by subscription plans (Basic, Standard, Premium, Enterprise).

**Tech Stack:**

- **Backend:** NestJS 12 (ESM, TypeScript 6, Vitest)
- **ORM:** Prisma (with tenant extension for auto `schoolId` filtering)
- **Database:** PostgreSQL (single DB, multi-tenant via `schoolId`)
- **Cache/Queue:** Redis + BullMQ
- **Frontend:** Next.js (App Router) — subdomain-based routing
- **Auth:** JWT (access + refresh tokens)
- **Deployment:** Docker Compose (Nginx reverse proxy, Cloudflare DNS, Wildcard SSL)

## Subscription Plans

| Feature / Module     | Basic (≤300 students)           | Standard (≤1,000)             | Premium (≤3,000)                | Enterprise (Unlimited + Multi-Branch) |
| -------------------- | ------------------------------- | ----------------------------- | ------------------------------- | ------------------------------------- |
| Core Academic & SIS  | Admission, Class, Routine       | + Bulk Import, TC/ID Card     | + Alumni, Custom Fields         | + Dedicated Support                   |
| Attendance           | Manual one-click                | + QR Code Scan                | Biometric/RFID Integration      | + Face Recognition API                |
| Exam & Result        | Basic Marksheet & GPA           | + Custom Rubrics, Tabulation  | + Seat Plan, Online MCQ (CBT)   | Custom Board-Style Marksheet          |
| Finance & Accounting | Manual Fee Collection & Receipt | + bKash/SSLCommerz, Auto Fine | Full Accounting + Balance Sheet | Custom ERP/Bank Integration           |
| HR & Payroll         | Staff Directory only            | Leave Mgmt + Basic Salary     | Automated Payroll + PF          | Tax Calc + Performance Review         |
| Operations           | Notice Board & Events           | + Library + Inventory         | + Transport (Live GPS), Hostel  | + Cashless Canteen POS (RFID)         |
| CMS & Mobile App     | Subdomain Portal                | Dynamic School Website        | Custom Domain + Common App      | White-Label App                       |
| AI Power-Ups         | No                              | No                            | AI Question & Lesson Generator  | + AI At-Risk Predictor, Parent Bot    |

## Module Breakdown

### Module 1: SaaS Core & Super Admin

- Tenant provisioning (auto-create default branch, roles, 14-day trial)
- Subscription billing (monthly/annual invoices, grace period, add-on store for SMS credits / extra storage)
- Impersonation mode (login as school admin without password)
- Global configurations (payment gateway, SMS gateway, SMTP email)
- **Tables:** `plans`, `plan_features`, `schools`, `branches`, `subscriptions`, `saas_invoices`, `sms_wallets`, `sms_transactions`, `system_audit_logs`

### Module 2: IAM — Identity, Roles & Permissions (RBAC)

- Granular permission matrix (view, create, edit, delete, export per module)
- Multi-role & multi-child support (teacher = parent, parent with multiple children, profile switch)
- Session & device management (track device/IP, force logout)
- **Tables:** `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `user_sessions`

### Module 3: Core Academic Management

- Academic year/session management with archival
- Class, Section, Shift, Stream/Group configuration
- Subject configuration (compulsory, optional/4th subject, practical flag)
- Smart routine builder with conflict detection
- Syllabus & lesson plan tracker with progress graphs
- **Tables:** `academic_sessions`, `shifts`, `classes`, `sections`, `groups`, `subjects`, `class_subjects`, `student_optional_subjects`, `class_routines`, `syllabus_chapters`, `lesson_plans`

### Module 4: Student Information System (SIS) & Admission

- Online admission engine (custom form, fee payment, merit/waiting list, quota, auto-convert to student)
- 360° student profile (40+ fields, guardian NID, vaccine, blood group, previous school, document vault)
- Student promotion wizard (bulk promote, auto roll assign, fail retention)
- Certificate & card studio (ID card with QR, testimonial, TC, character cert — bulk PDF)
- **Tables:** `admission_circulars`, `admission_applications`, `students`, `guardians`, `student_guardians`, `student_enrollments`, `student_documents`, `student_disciplinary_records`, `certificate_templates`

### Module 5: Smart Attendance & Biometric System

- Fast teacher UI (default present, tap to mark absent/late)
- Biometric/RFID hardware sync (ZKTeco webhook integration)
- In/Out time & late calculation (configurable thresholds)
- Automated absent SMS to parents (cron at configurable time)
- **Tables:** `student_attendances`, `subject_wise_attendances`, `staff_attendances`, `biometric_devices`, `attendance_raw_logs`, `holidays`

### Module 6: Examination, Grading & Result Processing

- Exam configuration (CT, Mid-Term, Final — with weighted aggregation rules)
- Mark distribution breakdown (CQ, MCQ, Practical — separate pass rules)
- 4th subject GPA logic (Bangladesh rules: only points > 2.00 add to total)
- New curriculum rubrics support (competency-based descriptors)
- Result publishing & lock (edit lock after publish, fee-due result block)
- **Tables:** `exam_terms`, `exam_schedules`, `exam_mark_distributions`, `grade_scales`, `exam_marks`, `processed_results`, `tabulation_sheets`, `exam_seat_plans`

### Module 7: Finance, Fee Collection & Accounting

- Flexible fee heads & waivers (admission, monthly, exam, transport — % or flat discount)
- Automated monthly invoice cron (auto-generate on 1st, auto late fine after 10th)
- Counter POS & online payment (cash with POS receipt, bKash/Nagad online)
- Double-entry / simple accounting (auto-ledger from fee & salary, voucher entry, cashbook)
- **Tables:** `fee_heads`, `class_fee_structures`, `student_fee_waivers`, `fee_invoices`, `fee_invoice_items`, `fee_payments`, `payment_gateway_logs`, `account_ledgers`, `financial_transactions`

### Module 8: LMS, Homework & Online Exam

- Digital diary & homework (parent app view, photo submission)
- Online MCQ & written quiz (timed, shuffled questions)
- E-resource library (PDFs, slides, video links by class/subject)
- **Tables:** `homeworks`, `homework_submissions`, `study_materials`, `question_banks`, `online_exams`, `online_exam_attempts`

### Module 9: HR, Payroll & Operations

- HR & Payroll (grade-based salary, allowances, PF, loan deduction, bank advice sheet)
- Transport & live GPS tracking (WebSocket location updates, geofencing alerts)
- Cashless canteen (RFID wallet, parent recharge, daily spend limit)
- **Tables:** `staff_profiles`, `leave_applications`, `payroll_runs`, `payslips`, `vehicles`, `transport_routes`, `student_transport_allocations`, `library_books`, `book_issues`, `hostel_rooms`, `inventory_items`, `canteen_wallets`, `canteen_orders`

### Module 10: AI Power-Ups

- AI question paper generator (Gemini API — class, subject, chapter, difficulty)
- AI at-risk student predictor (monthly cron: attendance < 70% or declining marks)
- AI report card remarks generator (personalized feedback from marks & attendance)

## Architecture Patterns

### Multi-Tenancy (AsyncLocalStorage + Prisma Extension)

- Every request extracts `schoolId` from JWT or subdomain → stored in `AsyncLocalStorage`
- Prisma client extension auto-injects `schoolId` on all queries (read/write)
- Global models (`Plan`, `School`, `SystemAuditLog`) bypass the filter
- Super Admin role bypasses all tenant filters

### Feature Gating (`@RequireFeature()` Guard)

- `SubscriptionFeatureGuard` checks school's active plan features before allowing access
- Decorator `@RequireFeature('FEATURE_KEY')` on controller methods

### API Design

- RESTful: `/api/v1/{module}/{resource}`
- Versioned (v1)
- JWT auth on all non-public routes

### Frontend Routing (Next.js Middleware)

- `yoursaas.com` → SaaS marketing & super admin
- `admin.yoursaas.com` → Super admin dashboard
- `[schoolSlug].yoursaas.com` → School public website
- `[schoolSlug].yoursaas.com/dashboard` → School ERP (role-based)
- `[schoolSlug].yoursaas.com/portal` → Student & parent portal
