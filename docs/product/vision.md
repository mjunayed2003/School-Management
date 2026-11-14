# Smart Campus Management Platform: Product Vision & Strategy

## 1. Executive Overview

The **Smart Campus Management Platform** is a multi-tenant Software-as-a-Service (SaaS) campus operating system engineered specifically for the educational ecosystem of Bangladesh. It supports the full spectrum of educational establishments: early-childhood Kindergartens (KG), General Primary and Secondary Schools (NCTB and English Medium), Madrasas (Alia and Qawmi), Colleges (HSC, Degree, and National University affiliated), and Polytechnic/Technical Institutes (BTEB TVET).

The platform transforms paper-heavy, fragmented campus administration into an integrated, real-time, data-driven operational environment. While operating as a modular monolith where individual capabilities are decoupled into independent domain modules, the system guarantees strict data isolation via PostgreSQL Row-Level Security (RLS) across all tenants.

Because the platform manages the sensitive personally identifiable information (PII), academic records, financial transactions, and physical whereabouts of minors and youth, zero-trust security, field-level encryption, append-only auditability, and role-based access control are core architectural pillars. Furthermore, localization is native: Bangla (Unicode) is supported across all interfaces, official reports, grade sheets, and automated SMS alerts, with Arabic support embedded for theological institutions, and timezone operations locked to `Asia/Dhaka` (UTC+6) with integer-minor-unit currency (Poisha).

---

## 2. Target Institution Types and Architectural Differentiation

The platform does not rely on hardcoded conditionality or brittle `if/else` branching. Instead, each institution operates under a flexible, versioned configuration template that alters nomenclature, assessment paradigms, scheduling rhythms, fee models, and reporting standards.

```
+-------------------------------------------------------------------------------------------------------+
|                                    PLATFORM CORE CONFIGURATION MATRIX                                  |
+--------------------+---------------------+--------------------+--------------------+------------------+
| KG / Pre-Primary   | General School      | Madrasa            | College            | Polytechnic      |
| Activity/Rubrics   | Marks & GPA (5.0)   | Dual/Hifz Tracking | Sem/Major Streams  | 8-Sem TVET / Lab |
+--------------------+---------------------+--------------------+--------------------+------------------+
```

### 2.1 Kindergarten (KG) & Pre-School

- **Operational Focus:** Early childhood care, holistic development, foundational literacy and numeracy, daily child welfare, and intimate guardian communication.
- **Academic & Assessment Rhythms:** Absence of stressful formal written examinations; evaluation relies on observational assessments, rubric-based development milestones (motor skills, speech, socialization, hygiene), and activity logs.
- **Session & Scheduling Structure:** Short, play-based periods (20-30 minutes); early morning dismissals; half-day shifts; child nap and snack schedules.
- **Student Welfare & Safety:** Heightened pickup authentication (authorized guardian/escort verification cards), dietary/allergy monitoring, toilet training/hygiene updates, and daily mood tracking.
- **Nomenclature & Grouping:** Playgroup, Nursery, KG-1, KG-2; groupings often titled after birds, colors, flowers, or gems rather than numeric sections.

### 2.2 General School (Primary & Secondary: Classes 1 to 10 / SSC)

- **Operational Focus:** National Curriculum and Textbook Board (NCTB) compliance or Cambridge/Edexcel international syllabi; standardized continuous assessment and terminal examinations.
- **Academic & Assessment Rhythms:** Terminal terms (First Term, Half-Yearly, Final); Class 10 Pre-Test and Test examinations preparing for SSC board exams. Strict Bangladesh National Education Board grading rules (Letter Grade A+ to F, Grade Point 5.0 to 0.0), with continuous assessment (CA) weighting alongside written tests.
- **Session & Scheduling Structure:** Class-Section-Subject-Teacher matrix; homeroom/class teacher allocation; 40-45 minute period bells; morning and day shifts (often segregated by gender in dual-shift schools).
- **Compliance & Reporting:** Compulsory annual EMIS (Education Management Information System), BANBEIS (Bangladesh Bureau of Educational Information and Statistics) data aggregation, student stipends (Upazila education office), and scholarship tracking.

### 2.3 Madrasa (Dakhil, Alim, Fazil, Kamil & Qawmi)

- **Operational Focus:** Dual-curriculum integration (Islamic theological subjects combined with national general curriculum under the Bangladesh Madrasah Education Board - BMEB) or traditional classical Islamic scholarship (Qawmi board under Befaqul Madaris / Al-Haiatul Ulya).
- **Academic & Assessment Rhythms:** Dual grading structures accommodating Arabic, Quran, Hadith, Fiqh, and English/Bangla/Mathematics. Specialized Quran Memorization (Hifz-ul-Quran) tracking: daily recording of _Sabaq_ (new lesson/lines), _Sabqi_/_Amokhta_ (recent consolidation/quarter Para), and _Manzil_/_Dhor_ (cumulative retention).
- **Calendar & Rhythms:** Dual-calendar operations synchronizing the Hijri calendar alongside Gregorian and Bangla calendars. Special operational adjustments during Ramadan, Shab-e-Barat, and Eid milestones.
- **Welfare & Financial Distinctives:** Comprehensive residential/hostel integration; Waqf, Lillah, and Zakat charity fund management with distinct accounting ledgers to fund orphan and underprivileged student stipends; strict gender-segregated campus zones and schedules.
- **Linguistic Requirements:** First-class bidirectional Arabic script support alongside Bangla Unicode.

### 2.4 College (Higher Secondary: Classes 11-12 / HSC & Degree / Honours)

- **Operational Focus:** Higher Secondary Certificate (HSC) education governed by intermediate education boards, plus undergraduate/degree colleges affiliated with National University (NU).
- **Academic & Assessment Rhythms:** Academic stream specialization (Science, Humanities, Business Studies); elective and 4th subject (optional subject) selection rules; practical laboratory exams with external moderation; credit-hour and terminal semester frameworks.
- **Session & Scheduling Structure:** High-volume lecture cohorts (100-200 students per lecture hall) paired with partitioned laboratory sections (20-30 students); shift operations (Morning for female/general, Day for male/co-ed).
- **Financial Distinctives:** Stream-differentiated fee structures (Science lab fees vs. Humanities fees); board registration, practical exam fees, and college center examination dues.

### 2.5 Polytechnic & Technical Institute (Diploma in Engineering / TVET)

- **Operational Focus:** Technical and vocational education governed by the Bangladesh Technical Education Board (BTEB); 4-year, 8-semester modular Diploma in Engineering programs across specialized technologies (Civil, Computer, Electrical, Mechanical, Architecture, Electronics).
- **Academic & Assessment Rhythms:** Strict semester-based progression (1st through 8th Semester); theory vs. practical continuous assessment (TC, PC) alongside theory and practical final examinations (TF, PF); 4.00 max GPA scale. 8th-semester mandatory industrial attachment and on-site internship evaluations.
- **Resource & Facility Dependency:** Intensive workshop and laboratory batch scheduling; tracking of heavy engineering equipment, electrical trainers, CNC machinery, and high-turnover consumable supplies (soldering wire, reagents, metals, wood).
- **Student Identity:** Student enrollment tied to permanent BTEB Registration Numbers and Session/Roll identifiers.

---

### 2.6 Comparative Differentiation Matrix

| Institutional Dimension       | Kindergarten (KG)                   | General School (NCTB)                 | Madrasa (Alia & Qawmi)                   | Intermediate College                   | Polytechnic Institute (BTEB)                 |
| :---------------------------- | :---------------------------------- | :------------------------------------ | :--------------------------------------- | :------------------------------------- | :------------------------------------------- |
| **Primary Cohorts**           | Playgroup, Nursery, KG              | Class 1 to 10 (SSC)                   | Ibtedai, Dakhil, Alim                    | Class 11-12 (HSC), Degree              | 1st to 8th Semester                          |
| **Grading Standard**          | Milestones & Descriptive Rubrics    | GPA 5.0 Scale (A+ to F, Fail Grade F) | GPA 5.0 (Alia) / Mumtaz, Jayyid (Qawmi)  | GPA 5.0 (HSC) / GPA 4.0 (NU Degree)    | GPA 4.0 Scale (TC, TF, PC, PF Split)         |
| **Special Academic Tracking** | Motor skills, behavioral milestones | Continuous Assessment (CA) + Terminal | Hifz Progress (Sabaq, Sabqi, Manzil)     | 4th Subject / Group Elective options   | Lab/Workshop Batches & Industrial Attachment |
| **Calendar Support**          | Gregorian & Bangla                  | Gregorian & Bangla                    | Hijri, Gregorian, & Bangla               | Gregorian & Bangla                     | Gregorian (Semester Cycle)                   |
| **Scheduling Unit**           | 20-30 min activity blocks           | 40-45 min class periods               | Periods + Prayer/Hifz dawn/dusk hours    | Lecture Hall + Lab Rotations           | 45 min Theory + 90-180 min Lab/Shop          |
| **Key Operational Risks**     | Pickup security, child allergies    | Exam leak prevention, mass attendance | Resident supervision, Lillah/Zakat funds | Multi-stream clashes, elective changes | Heavy machinery safety, raw consumables      |
| **Official Submissions**      | Local district records              | BANBEIS, BISE Board, EMIS             | Madrasah Board, Befaq, BANBEIS           | Board Form-Fillup, NU Portal           | BTEB Central Marks Portal, Industrial Logs   |

---

## 3. User Personas

The platform defines ten core user personas reflecting the administrative, educational, operational, and domestic stakeholders of Bangladeshi education.

```
+----------------------------------------------------------------------------------------------------+
|                                    PLATFORM ACTORS & STAKEHOLDERS                                  |
+----------------------+--------------------+--------------------+--------------------+--------------+
| Executive Governance | Academic Faculty   | Operational Staff  | Families & Youth   | Field Staff  |
| Super Admin, Owner,  | Teacher,           | Accountant,        | Guardian,          | Driver       |
| Principal            | Class Teacher      | Librarian          | Student            |              |
+----------------------+--------------------+--------------------+--------------------+--------------+
```

### 3.1 Super Admin (Platform Operator / SaaS Support Lead)

- **Profile:** Central technical operator managing the multi-tenant SaaS cluster across hundreds of educational organizations.
- **Primary Goals:** Ensure 99.9% platform availability, manage tenant provisioning and subscription tiers, monitor cross-tenant security and RLS integrity, oversee SMS gateway balances, and resolve escalated tier-3 support tickets.
- **Key Frustrations:** Tenant data pollution, runaway background jobs, SMS gateway downtime during morning attendance peaks, unoptimized slow queries on report card publication days.
- **Device & Tech Context:** High-resolution multi-monitor desktop workstation, terminal CLI, privileged Web Console with mandatory TOTP 2FA, biometric hardware keys.
- **Core JTBD:** "Provision a new 3-branch school tenant, configure their custom domain and SMS sender ID, allocate their initial quota, and verify strict zero-trust isolation from all other institutions."
- **Access Boundary:** Global system-level view. Absolute prohibition from viewing unmasked child PII or health records without explicit, audited, short-lived tenant approval.

### 3.2 Owner / Chairman / Governing Body Member (Trustee / Managing Committee)

- **Profile:** Educational entrepreneur, foundation trustee, or political/community figure chairing the institution's Managing Committee (SMC).
- **Primary Goals:** Monitor macro-level financial health (tuition realization, operational expenditure, surplus), track student enrollment trends, audit staff payroll and procurement, and protect institutional reputation.
- **Key Frustrations:** Delayed financial reconciliation, lack of actionable visibility into bad debts and fee defaults, manual paper reports presented during monthly board meetings.
- **Device & Tech Context:** iPad, tablet, executive mobile PWA, high-DPI executive desktop browser. Requires quick visual KPI dashboards over complex data entry forms.
- **Core JTBD:** "Review total revenue collected via bKash/cash this month against budgeted teacher payroll, check fee recovery across classes, and approve capital expenditures."
- **Access Boundary:** Read-only access to institution-wide financial ledgers, audit logs, academic summaries, and high-level staff performance; strictly blocked from daily operational data entry.

### 3.3 Principal / Headmaster / Director / Principal-in-Charge

- **Profile:** Academic and administrative executive heading the campus day-to-day.
- **Primary Goals:** Maintain stellar academic discipline, monitor teacher attendance and syllabus pacing, approve leave requests, oversee high-stakes exam result tabulations, handle disciplinary crises, and ensure regulatory compliance.
- **Key Frustrations:** Teachers arriving late without notice, uncommunicative guardians, syllabus bottlenecks before terminal exams, stressful last-minute board registration form-fillups.
- **Device & Tech Context:** Laptop, desktop office PC, mobile smartphone with native notifications.
- **Core JTBD:** "Publish the final term result sheets after reviewing moderation reports, broadcast an emergency weather closure notice to all guardians via SMS, and inspect teacher lesson logs."
- **Access Boundary:** Institution-wide administrative authority. Cannot alter financial ledger balances without accountant dual-authorization; cannot bypass system audit logs.

### 3.4 Teacher (Subject Teacher / Lecturer / Instructor)

- **Profile:** Academic faculty delivering subject-specific instruction across multiple sections and cohorts.
- **Primary Goals:** Efficiently record classroom attendance, enter exam marks and continuous assessments without friction, log lesson completion, assign homework with file attachments, and communicate student progress.
- **Key Frustrations:** Tedious repetitive paperwork, spending 15 minutes of a 40-minute class marking physical roll-call registers, losing student homework submissions, manual mark-sheet calculations.
- **Device & Tech Context:** Mid-range Android smartphone (PWA-first), school-lab desktop, low-bandwidth classroom connectivity.
- **Core JTBD:** "Submit marks for Class 8 Mathematics Half-Yearly Exam before the deadline, log today's lesson plan on Algebra, and distribute tomorrow's homework assignment."
- **Access Boundary:** Scoped strictly to assigned subjects, classes, sections, and enrolled students for the active academic session.

### 3.5 Class Teacher (Homeroom Teacher / Form Master)

- **Profile:** A lead teacher assigned pastoral and administrative responsibility for a specific class section (e.g., Class 7-B).
- **Primary Goals:** Maintain the section's holistic attendance register, track individual behavioral and health anomalies, generate consolidated term report cards, liaise with parents of at-risk students, and coordinate annual student promotions.
- **Key Frustrations:** Chasing subject teachers for overdue marks, answering repetitive phone calls from anxious parents regarding exam dates and fees, investigating unexplained pupil absenteeism.
- **Device & Tech Context:** Smartphone (mobile PWA), staff-room shared desktop.
- **Core JTBD:** "Review Class 7-B's monthly attendance summary, append qualitative behavioral remarks to each student's digital report card, and conduct parent-teacher conference briefings."
- **Access Boundary:** Elevated pastoral and academic privileges over their designated section; subject-level boundaries elsewhere.

### 3.6 Accountant / Finance Officer / Bursar

- **Profile:** Financial clerk or chief bursar responsible for institutional fee collection, expense voucher processing, payroll disbursement, and double-entry bookkeeping.
- **Primary Goals:** Eliminate cash leakages, accelerate monthly tuition realization, reconcile bKash/Nagad/bank payment gateway settlements automatically, disburse teacher salaries with deductions, and balance the ledger.
- **Key Frustrations:** Endless queues of parents at the fee counter on the 10th of every month, cash-drawer mismatches, bouncing bank cheques, manual ledger balancing in traditional red-bound registers.
- **Device & Tech Context:** Dual-monitor desktop office PC, dedicated thermal receipt printer, barcode/RFID scanner, high-speed wired internet. Mandatory TOTP 2FA.
- **Core JTBD:** "Collect cash and bKash fees at the counter, print immediate bilingual thermal receipts, disburse monthly staff salaries net of provident fund and tax, and generate day-end cash reconciliation sheets."
- **Access Boundary:** Full access to fees, invoices, banking, accounting, assets, and payroll; strictly blocked from altering student academic grades or attendance records.

### 3.7 Librarian / Media Specialist

- **Profile:** Staff member overseeing the physical school library, media center, and learning resources.
- **Primary Goals:** Catalog books using standard classification (DDC/Dewey), execute rapid barcode/RFID check-in and check-out, track overdue book fines, and inventory physical volumes.
- **Key Frustrations:** Lost and damaged books, uncollected library fines, manual register checkouts, chaotic year-end book recovery from departing students.
- **Device & Tech Context:** Desktop PC with optical handheld USB barcode scanner, desktop receipt printer.
- **Core JTBD:** "Scan student RFID card, scan three book barcodes to issue them for a 14-day loan, collect overdue fine for late return, and catalog 50 new textbooks."
- **Access Boundary:** Comprehensive access to library inventory, cataloging, circulation, and library fine generation; read-only access to basic student/staff identity cards.

### 3.8 Guardian / Parent (Father, Mother, Legal Sponsor)

- **Profile:** Parents and family sponsors ranging from tech-savvy urban professionals to rural guardians with basic digital literacy.
- **Primary Goals:** Ensure child safety during school hours and transport, monitor academic performance and exam marks, pay school fees digitally (via bKash, Nagad, card) without taking leave from work, and receive real-time notices.
- **Key Frustrations:** Missing paper circulars stuck in children's backpacks, waiting in long fee payment lines at bank branches, discovering a child cut class only at the end of the term, lack of clarity on homework.
- **Device & Tech Context:** Smartphone (PWA / Mobile responsive web), feature phone receiving SMS alerts. Preference for clear Bangla UI.
- **Core JTBD:** "Pay child's monthly school tuition and lab fees via bKash in under two minutes, track child's school bus location in real time, and download the term exam report card PDF."
- **Access Boundary:** Read-only access restricted strictly to their legally linked wards. Write access limited to submitting leave applications, support complaints, and processing fee payments.

### 3.9 Student (General, Madrasa, College, Polytechnic)

- **Profile:** Learners ranging from primary pupils (guided by parents) to autonomous secondary, college, and polytechnic students.
- **Primary Goals:** Check daily timetable and room changes, view assigned homework and submit digital deliverables, access syllabus and lecture notes, check exam routines and seat plans, and view published marks and library loans.
- **Key Frustrations:** Forgetting homework deadlines, uncertainty regarding exam routines and syllabus coverage, lack of immediate feedback on academic submissions.
- **Device & Tech Context:** Personal or family shared Android smartphone, school computer lab, cyber cafe terminal.
- **Core JTBD:** "Check the seat plan and schedule for tomorrow's Physics exam, download the teacher's lesson notes, upload the practical assignment, and check library due dates."
- **Access Boundary:** Read-only access restricted strictly to their personal profile, assigned classes, personal academic submissions, and school-wide public notices.

### 3.10 Driver / Transport Staff (Bus Driver, Van Escort)

- **Profile:** Transportation staff navigating busy city streets or rural school transport routes.
- **Primary Goals:** Safely navigate the pre-assigned pickup/drop-off route, verify student boarding and deboarding via RFID or quick tap, communicate route delays or breakdowns, and avoid route deviations.
- **Key Frustrations:** Anxious parents calling their mobile phone while driving, unexpected traffic gridlocks, students boarding the wrong bus route, manual attendance registers getting damaged.
- **Device & Tech Context:** Low-cost, rugged Android smartphone or dedicated vehicle telematics tablet mounted on the dashboard. Ultra-simple UI with high-contrast buttons, voice prompts, and minimal typing in Bangla.
- **Core JTBD:** "Start the morning route, tap student RFID cards as they board at each designated stop, broadcast an automated GPS tracking signal, and log emergency delay notice if stuck in traffic."
- **Access Boundary:** Scoped strictly to the assigned vehicle, designated route stops, student manifest of that route, and active GPS broadcasting stream. No access to academic or financial records.

---

## 4. Main User Journeys

The following end-to-end user journeys illustrate how personas interact across domain boundaries within the modular architecture.

```mermaid
sequenceDiagram
    autonumber
    actor Guardian
    actor Applicant as Student/Applicant
    participant Admission as Admissions Module
    participant StudentMod as Student Info & Lifecycle
    participant Finance as Fees & Finance
    participant Accounts as Full Accounting
    participant Comms as Communication (SMS)

    Guardian->>Admission: Submit Online Application Form & Upload Documents
    Admission->>Comms: Send Application Confirmation SMS with Tracking ID
    Note over Admission: Scrutiny, Entrance Test & Interview Scoring
    Admission->>Guardian: Publish Merit List & Offer Letter
    Guardian->>Finance: Pay Admission & Session Fees via bKash Gateway
    Finance->>Accounts: Post Journal Entry to General Ledger (Tuition/Admission Revenue)
    Finance-->>Admission: Payment Verified & Webhook Triggered
    Admission->>StudentMod: Convert Applicant to Active Student (Assign Roll & Section)
    StudentMod->>Comms: Send Welcome SMS with Student ID & Portal Credentials
```

### 4.1 Journey 1: Institution Onboarding & Academic Session Initialization

- **Initiator:** Super Admin & Institution Principal / Owner.
- **Goal:** Bootstrap a new educational institution on the multi-tenant platform and prepare it for daily operations.
- **Workflow:**
  1. Super Admin provisions a new tenant via the Platform Core console, assigning the designated plan tier (e.g., Standard), custom subdomain (`scholars.campus.edu.bd`), and SMS quota.
  2. Principal receives secure initial activation link, sets up Argon2id root password, and enforces TOTP 2FA.
  3. Principal selects the institutional archetype template (e.g., General School or Madrasa).
  4. Principal configures the active Academic Year (e.g., `2027`), grading rules (GPA 5.0 scale), academic terms (Half-Yearly, Final), shifts, classes (Class 6 through 10), and sections (A, B, Padma, Meghna).
  5. The institution's chart of accounts is automatically scaffolded with standard educational revenue, expense, asset, and liability heads.
  6. Staff accounts are bulk-imported via Data Migration, generating temporary credentials and assigning granular RBAC roles.

### 4.2 Journey 2: Student Admission to Enrollment

- **Initiator:** Prospective Student/Guardian & Admissions Officer.
- **Goal:** Process a public application from initial submission to enrolled active student.
- **Workflow:**
  1. Guardian navigates to the institution's public portal (Website CMS / Admissions module) and submits the digital admission form with student birth registration number, guardian NID, prior school transcripts, and passport photo.
  2. Guardian pays the non-refundable admission application fee via embedded bKash/Nagad checkout.
  3. System triggers SMS confirmation containing the application tracking number and admit card for the written entrance exam.
  4. Admissions team scores written entrance exams, ranks candidates, and publishes the merit list.
  5. Selected candidates are flagged for admission; guardian receives an SMS offer notification.
  6. Guardian deposits the formal admission fee, lab caution money, and 1st-month tuition online or at the school cash counter.
  7. Admissions module emits the `StudentAdmittedEvent`, which the Student Information module consumes: generating an official Student ID, assigning roll number, linking guardian records, allocating section, and printing the RFID-embedded laminated student ID card.

### 4.3 Journey 3: Daily Attendance & Guardian Alert

- **Initiator:** Student, Driver, Class Teacher, Biometric Device.
- **Goal:** Record morning arrival with zero latency, detect absenteeism, and inform guardians instantly.
- **Workflow:**
  1. At the school gate, student taps their RFID smart card or scans their fingerprint on an integrated IoT biometric terminal.
  2. Device Integration module ingests the raw punch log, verifies the timestamp against school shift rules, and forwards it to the Attendance module.
  3. (Alternative Manual Fallback): Class teacher opens mobile PWA, marks three absent students on the visual grid in 15 seconds, and taps "Submit Final Roll Call".
  4. Attendance module registers the attendance state (`PRESENT`, `LATE`, `ABSENT`, or `EXCUSED`).
  5. If flagged `ABSENT` or `LATE`, Attendance module dispatches a background job via Redis queue to the Communication module.
  6. The Communication module compiles a personalized Unicode Bangla SMS (e.g., _"আপনার সন্তান তানভীর আজ ০৯:১৫ মিনিটে বিদ্যালয়ে উপস্থিত হয়নি।"_) and dispatches it through the national SMS telco aggregator within 60 seconds of class commencement.

### 4.4 Journey 4: Fee Billing, Omnichannel Collection & General Ledger Posting

- **Initiator:** Accountant, Guardian.
- **Goal:** Automated monthly tuition generation, friction-free guardian payment, and real-time double-entry bookkeeping.
- **Workflow:**
  1. On the 1st of each month, Fees and Finance module executes a batch billing rule generating fee vouchers for all enrolled students based on class, transport route, and hostel room assignments.
  2. Guardian receives automated app notification and SMS detailing the monthly voucher balance.
  3. Guardian taps the payment link on their smartphone, opening the secure checkout page, and authorizes payment via bKash/Nagad mobile financial services (MFS) or local debit card.
  4. The MFS gateway calls the platform payment webhook with a cryptographically signed payload.
  5. The platform validates the signature, guarantees idempotency, marks the fee invoice `PAID`, and issues a digital PDF receipt.
  6. The Fees module emits the `PaymentCollectedEvent`. The Full Accounting module automatically generates and commits balanced double-entry journal vouchers:
     - _Debit:_ Cash at Bank (bKash Gateway Settlement A/C)
     - _Credit:_ Student Tuition Fee Revenue A/C
     - _Debit:_ Gateway Processing Fee Expense A/C
  7. If paid physically at the campus counter, the Cashier collects physical currency, enters the student roll into the POS screen, and prints a bilingual thermal paper slip in 5 seconds.

### 4.5 Journey 5: Exam Management, Grading & Report Card Publication

- **Initiator:** Principal, Exam Controller, Subject Teachers, Class Teachers.
- **Goal:** Configure examinations, enter subject marks, compute grades according to national standards, and publish bilingual academic transcripts.
- **Workflow:**
  1. Exam Controller defines the "Half-Yearly Examination 2027", schedules date routines, assigns examination halls, and prints student Admit Cards with photo barcodes.
  2. Following examinations, Subject Teachers access their grade entry portal via web or PWA, entering marks for Creative (CQ), Multiple Choice (MCQ), and Practical components.
  3. System enforces validation bounds (marks cannot exceed allocated maximums) and flags unentered marks.
  4. Teacher locks and signs the marks list; department head executes moderation reviews.
  5. Class Teacher initiates the automated grading tabulation: the system calculates weighted scores, converts marks to Letter Grades and Grade Points (e.g., 80-100 = A+, GP 5.0), applies 4th-subject bonus rules, checks mandatory passing criteria in individual components, and establishes section ranks.
  6. Principal reviews the consolidated grade ledger, approves publication, and unlocks web/PWA view.
  7. Guardians and students view the interactive report card on their portal and download an official, tamper-evident bilingual PDF transcript complete with institutional watermark and verification QR code.

### 4.6 Journey 6: Daily Academic Workflow (Timetable, Syllabus & Homework)

- **Initiator:** Teacher, Student, Guardian.
- **Goal:** Deliver daily instructional structure, monitor lesson progress, and coordinate home study.
- **Workflow:**
  1. Principal/Academic Coordinator publishes the institutional Master Timetable; the algorithm prevents teacher room-clashes and balances weekly workload across faculty.
  2. Teacher logs into their daily dashboard in the morning to review today's teaching schedule (e.g., Period 2: Class 9-A Physics, Room 302).
  3. At the end of the lesson, Teacher ticks off the planned syllabus topic ("Newton's Third Law of Motion - Theory and Demonstrations") in the Syllabus and Lesson Plans module, keeping the academic coordinator apprised of curriculum pacing.
  4. Teacher creates a homework task with an attached worksheet PDF and submission deadline (tomorrow 5:00 PM).
  5. Student and guardian receive an instant mobile push notification; student completes the assignment and uploads photo snapshots of their notebook via the PWA.
  6. Teacher evaluates submissions digitally, adds constructive feedback, and returns grades.

### 4.7 Journey 7: Safe Student Commute & GPS Fleet Tracking

- **Initiator:** Driver, Student, Guardian, Transport Manager.
- **Goal:** Safeguard students during daily bus transit with live GPS vehicle telemetry and boarding verification.
- **Workflow:**
  1. Transport Driver mounts smartphone on dashboard, logs into Driver PWA, selects assigned route ("Route 4 - Mirpur to Uttara"), and taps "Start Morning Route".
  2. As the bus arrives at Designated Stop #3, Student boards and taps their RFID card against the driver's phone or vehicle terminal.
  3. Device Integration registers the tap; system emits `StudentBoardedVehicleEvent`. Guardian receives a push notification: _"Your ward Tanveer has boarded Bus #4 at Mirpur 10"_.
  4. The driver's device streams live GPS coordinates (latitude, longitude, speed, heading) every 5 seconds to Redis.
  5. Guardians open their mobile PWA to view the school bus icon moving smoothly along the designated route on an interactive map, with dynamic estimated time of arrival (ETA) to their drop-off point.
  6. In case of unexpected traffic congestion, the driver taps an emergency button ("Traffic Delay - 20 Mins"), automatically alerting all upcoming parents on the route.
  7. Upon reaching school, students tap out; driver conducts a physical bus check and confirms "Bus Clear" on the PWA to prevent children being left behind.

### 4.8 Journey 8: Academic Year-End Lifecycle (Promotion, TC & Alumni)

- **Initiator:** Class Teacher, Principal, Outgoing Student.
- **Goal:** Execute year-end student promotion, process graduating students or school transfers, and archive historical records.
- **Workflow:**
  1. Following the publication of final exam results, the Academic Committee establishes promotion criteria (e.g., minimum CGPA 2.0 and no failing core subjects).
  2. Class Teachers execute the automated Promotion Engine: qualifying students are transitioned to the next academic session (e.g., Class 7-A becomes Class 8-A), with new roll numbers assigned based on merit rank or existing sequence.
  3. Retained/failing students are flagged for academic counseling or retained in the same grade upon guardian conference.
  4. For departing students (e.g., family relocating), the Guardian submits an online Transfer Certificate (TC) request.
  5. The system initiates an automated clearance checklist across modules: Library (no overdue books), Fees & Finance (zero outstanding balance), Hostel/Sports (keys and equipment returned).
  6. Once all department heads digitally sign off, the Principal signs the electronic TC; the system generates an official serialized, security-watermarked Transfer Certificate with verification QR code.
  7. Graduating cohorts (e.g., Class 10 / Class 12 / Polytechnic 8th Semester) are automatically transferred to the Alumni module, maintaining their lifetime academic transcripts while releasing their active student seat licenses.

---

## 5. Plan Tiers and Module Entitlement Matrix

The platform is structured into three commercial tiers tailored to institutional maturity, scale, and technical sophistication.

```
+-------------------------------------------------------------------------------------------------------+
|                                        SaaS COMMERCIAL TIERS                                          |
+--------------------------------+-----------------------------------+----------------------------------+
| BASIC ("Core Campus")          | STANDARD ("Smart Campus")         | PREMIUM ("Enterprise Campus")    |
| Foundational academics & fees  | Digital automation & operations   | Multi-branch, IoT, AI & advanced |
+--------------------------------+-----------------------------------+----------------------------------+
```

### 5.1 Plan Tier Definitions

#### 1. Basic Tier ("Core Campus")

- **Target Audience:** Small rural or peri-urban institutions, low-fee kindergartens, primary schools, and small non-residential madrasas (100 to 500 students) seeking to replace paper registers with core digital records.
- **Core Value:** Reliable student record management, manual classroom attendance, basic term mark entry, fee billing with counter receipts, and foundational communication notices.
- **Technical Limits:** Single branch only; up to 500 active students; 10 staff accounts; 5 GB document storage; pay-as-you-go SMS gateway integration; community support tickets.

#### 2. Standard Tier ("Smart Campus")

- **Target Audience:** Established primary/secondary schools, Alia madrasas, and medium intermediate colleges (500 to 2,500 students) requiring automated daily operations, parent portals, digital fee collection, and physical asset management.
- **Core Value:** Comprehensive academic lifecycle, digital bKash/Nagad fee gateways, automated SMS triggers, full double-entry accounting, payroll, library cataloging, homework/lesson planning, and government compliance reporting.
- **Technical Limits:** Up to 2 branches; up to 2,500 active students; 50 staff accounts; 50 GB document storage; included bundle of 2,500 SMS/month; standard priority support tickets (8-hour SLA).

#### 3. Premium Tier ("Enterprise Campus")

- **Target Audience:** Elite private institutions, large multi-branch school networks, residential madrasas, intermediate & degree colleges, and polytechnic institutes (2,500 to 10,000+ students) requiring full automation, IoT hardware integration, fleet tracking, and AI capabilities.
- **Core Value:** Enterprise multi-branch governance, hardware biometric/RFID turnstiles, live GPS school bus fleet tracking, hostel and canteen POS, full LMS with online examinations, AI-powered predictive analytics, public APIs, and dedicated account management.
- **Technical Limits:** Unlimited branches; unlimited students and staff; 500 GB storage (expandable); high-volume SMS aggregator routes; 24/7 dedicated telephone and SLA support (1-hour response).

---

### 5.2 Comprehensive Module Entitlement Matrix

The table below maps all 34 platform domain modules to their corresponding commercial tiers.

|   #    | Module Name                 |  Basic   | Standard | Premium  | Tier Rationale & Scope Boundaries                                                                                                                         |
| :----: | :-------------------------- | :------: | :------: | :------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1**  | **Platform Core**           |   Yes    |   Yes    |   Yes    | Universal foundation: multi-tenancy, audit logs, configuration.                                                                                           |
| **2**  | **Auth and RBAC**           |   Yes    |   Yes    |   Yes    | Essential security: Argon2id, session management, standard roles. (TOTP 2FA required for admins in all tiers).                                            |
| **3**  | **Academic Structure**      |   Yes    |   Yes    |   Yes    | Mandatory for all tiers: shifts, classes, sections, academic years.                                                                                       |
| **4**  | **Admissions**              |  Basic   |   Yes    |   Yes    | Basic: Manual offline applicant entry. Standard/Premium: Public online application portal, merit list algorithms, entrance test scoring.                  |
| **5**  | **Student Information**     |   Yes    |   Yes    |   Yes    | Core student directory, guardian profiles, encrypted PII.                                                                                                 |
| **6**  | **Student Lifecycle**       |  Basic   |   Yes    |   Yes    | Basic: Manual promotion and standard TC. Standard/Premium: Bulk promotion engine, barcode ID cards, automated alumni archiving.                           |
| **7**  | **Student Welfare**         |    No    |   Yes    |   Yes    | Standard/Premium: Disciplinary incident logs, student medical histories, counseling case management.                                                      |
| **8**  | **Attendance**              |  Basic   |   Yes    |   Yes    | Basic: Manual teacher web/PWA roll-call. Standard/Premium: Real-time SMS triggers, shift rules, integration with biometric data.                          |
| **9**  | **Timetable**               |  Basic   |   Yes    |   Yes    | Basic: View-only manual timetable entry. Standard/Premium: Conflict-detection engine, room and teacher substitution manager.                              |
| **10** | **Exams and Results**       |  Basic   |   Yes    |   Yes    | Basic: Simple marks entry and single-template report cards. Standard/Premium: Weighted GPA 5.0/4.0 algorithms, 4th subject rules, custom PDF transcripts. |
| **11** | **Syllabus & Lesson Plans** |    No    |   Yes    |   Yes    | Standard/Premium: Teacher syllabus tracking, lesson plan submission, curriculum pacing audits.                                                            |
| **12** | **Homework**                |    No    |   Yes    |   Yes    | Standard/Premium: Digital assignment distribution, student file uploads, online teacher grading and feedback.                                             |
| **13** | **Fees and Finance**        |  Basic   |   Yes    |   Yes    | Basic: Counter cash collection and paper receipts. Standard/Premium: Automated monthly billing, online bKash/Nagad checkout, late fee rules.              |
| **14** | **Full Accounting**         |    No    |   Yes    |   Yes    | Standard/Premium: Multi-ledger double-entry accounting, journal vouchers, trial balance, P&L, balance sheet.                                              |
| **15** | **Payroll**                 |    No    |   Yes    |   Yes    | Standard/Premium: Staff salary calculation, provident fund (PF), tax deductions, salary pay-slips, bank transfer advice.                                  |
| **16** | **HR**                      |  Basic   |   Yes    |   Yes    | Basic: Staff directory. Standard/Premium: Leave management, attendance tracking, performance appraisals, service books.                                   |
| **17** | **Library**                 |    No    |   Yes    |   Yes    | Standard/Premium: Dewey/custom cataloging, barcode issue/return circulation, fine collection.                                                             |
| **18** | **Transport and GPS**       |    No    |    No    |   Yes    | Premium: Vehicle fleet management, driver roster, live GPS telematics, boarding alerts, route optimization.                                               |
| **19** | **Hostel**                  |    No    |    No    |   Yes    | Premium: Dormitory building/room/bed allocation, mess meal management, gate-pass tracking, residential fee billing.                                       |
| **20** | **Canteen POS**             |    No    |    No    |   Yes    | Premium: Fast touch POS terminal, inventory reduction, meal coupons, student RFID wallet debits.                                                          |
| **21** | **Inventory**               |    No    |   Yes    |   Yes    | Standard/Premium: Stationeries, sports gear, science lab consumables, procurement requisitions, stock register.                                           |
| **22** | **Assets & Maintenance**    |    No    |    No    |   Yes    | Premium: Fixed asset depreciation, machinery maintenance tickets, room equipment audits.                                                                  |
| **23** | **Communication**           |  Basic   |   Yes    |   Yes    | Basic: Web notices. Standard/Premium: Bulk Unicode Bangla SMS gateway, push notifications, guardian complaint ticketing.                                  |
| **24** | **Visitor Management**      |    No    |    No    |   Yes    | Premium: Security gate digital check-in, visitor badge printing, escort verification, visit logs.                                                         |
| **25** | **Device Integration**      |    No    |    No    |   Yes    | Premium: Biometric fingerprint/face terminals, RFID turnstiles, IoT sync daemon, raw punch processing.                                                    |
| **26** | **LMS & Online Exams**      |    No    |    No    |   Yes    | Premium: Video lectures, interactive question banks, timed auto-graded quizzes, discussion forums.                                                        |
| **27** | **AI Features**             |    No    |    No    |   Yes    | Premium: At-risk student early warning, smart timetable generator, natural language report card remark generator, dropout predictor.                      |
| **28** | **Reporting & Govt**        |  Basic   |   Yes    |   Yes    | Basic: Standard internal summaries. Standard/Premium: BANBEIS, EMIS, DSHE, BTEB automated compliance exports.                                             |
| **29** | **Multi-branch**            |    No    |    No    |   Yes    | Premium: Centralized group oversight, cross-branch student transfers, unified financial consolidation.                                                    |
| **30** | **Website CMS**             |    No    |   Yes    |   Yes    | Standard/Premium: Public school website builder, notice board widget, photo gallery, online admission landing page.                                       |
| **31** | **Subscription Billing**    | Platform | Platform | Platform | System module: Manages tenant invoicing, tier upgrades, quota enforcement, and payment collection.                                                        |
| **32** | **Support Tickets**         |  Basic   |   Yes    |   Yes    | Platform customer support: Basic (Email/Ticket), Standard (Priority SLA), Premium (Dedicated WhatsApp & Phone).                                           |
| **33** | **Data Migration**          |  Basic   |   Yes    |   Yes    | Basic: Standard CSV student import. Standard/Premium: White-glove legacy SQL extraction, full history migration.                                          |
| **34** | **Public API & Webhooks**   |    No    |    No    |   Yes    | Premium: Secure developer API, webhooks for 3rd-party ERPs, custom mobile apps, accounting integrations.                                                  |

---

## 6. Assumptions and Strategic Boundaries

1. **Regulatory & Curricular Compliance:** It is assumed that grading standards for General Schools strictly follow the Bangladesh Ministry of Education (MoE) GPA 5.0 system, colleges follow BISE/National University regulations, polytechnics follow the BTEB 4.0 system, and madrasas comply with BMEB or Befaq standards. Changes in government assessment guidelines will be accommodated via versioned configuration profiles without breaking historical archives.
2. **Infrastructure & Connectivity:** It is assumed that while administrative and accounting staff operate on stable broadband internet connections, teachers, drivers, and rural guardians frequently operate on intermittent 3G/4G cellular connections. The web client is architected as an offline-tolerant Progressive Web App (PWA) with background sync capabilities.
3. **Monetary & Temporal Standards:** All financial values across invoices, ledgers, vouchers, and transactions are stored as 64-bit integer minor currency units (Poisha, where 100 Poisha = 1 BDT). All timestamps are recorded internally in UTC and displayed to users in `Asia/Dhaka` (UTC+6).
4. **Data Privacy of Minors:** Given that the system houses the personal records, photos, and live physical coordinates of minors, it is strictly assumed that under no circumstances is student PII shared with external advertising or commercial tracking networks. Field-level encryption is applied to National Identity (NID) numbers, Birth Registration Numbers (BRN), and medical records.
5. **Telecom Infrastructure:** It is assumed that SMS delivery utilizes approved national Bangladeshi SMS aggregators (e.g., Teletalk, Grameenphone, Banglalink, Robi bulk routes) with registered alphanumeric or masked Sender IDs adhering to BTRC (Bangladesh Telecommunication Regulatory Commission) guidelines.
