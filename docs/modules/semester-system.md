# Semester System & Course Registration Module

## 1. Overview & Architecture

The **Semester System & Course Registration** module provides higher education (college and polytechnic) capabilities for Bangladeshi institutions (e.g., National University affiliated colleges offering Honours and Degree Pass, and Bangladesh Technical Education Board [BTEB] affiliated polytechnic institutes offering 4-year Diploma in Engineering programs).

### Key Responsibilities

- **Academic Programs & Curriculums:** Flexible structure per regulation year, credit hours, course types (Theory, Practical, Lab, Project), component max marks, and prerequisites.
- **Course Offerings & Capacity Control:** Section allocation, instructor assignment, and concurrency-safe capacity locks.
- **Course Registration & Add/Drop:** Student self-registration with IDOR protection, advisor override with audited reasons, prerequisite checks, credit-hour bounds, and financial clearance enforcement via `FinancePublicApi`.
- **Result Computation & Grading Engine:** Component-wise pass criteria (theory, practical, continuous assessment), credit-weighted SGPA and cumulative CGPA, configurable retake/repeat policies, probation/dismissal tracking, and graduation requirement auditing.
- **Configurable Result Templates:** Standard National University 4.00 scale and BTEB 8-semester weighted models.
- **Transcripts & Grade Sheets:** Verifiable bilingual (Bangla and English) PDF generation with unguessable verification QR codes and atomic, gap-free sequential numbers (`TR-YYYY-XXXXXX`).
- **Result Immutability & Two-Person Amendments:** Published results cannot be altered directly; changes require formal amendment requests with reasons and distinct second-party approvals.

---

## 2. Security & Tenancy Rules

1. **Forced Multi-Tenancy (RLS):** Every table contains `tenant_id NOT NULL` with PostgreSQL Row Level Security (RLS) enabled and forced (`ALTER TABLE ... FORCE ROW LEVEL SECURITY`).
2. **Composite Foreign Keys:** Relationships enforce `(tenant_id, id)` references, rendering cross-tenant data references impossible.
3. **Database Transactions via TenantDb:** Every database operation runs through `TenantDb.run(tenantId, tx)` setting session-local `app.tenant_id`. No raw unsafe queries.
4. **Deny-by-Default Access Control:**
   - `program.manage`: Programs, departments, curriculums, and course catalogs.
   - `course.manage`: Course offerings, section capacities, and result computation.
   - `registration.self`: Self-registration for authenticated student profile only.
   - `registration.manage`: Advising registration overrides and administrative approvals.
   - `semester.results.publish`: Official result publication and amendment approvals.
   - `transcript.issue`: Official academic transcript and grade sheet generation.
5. **Feature Flag Isolation:** Guarded by `@RequiresFeature('SEMESTER_SYSTEM')`, accessible only to tenants subscribed to college/polytechnic packages.

---

## 3. Database Schema

```mermaid
erDiagram
    DEPARTMENT ||--o{ ACADEMIC_PROGRAM : offers
    ACADEMIC_PROGRAM ||--o{ CURRICULUM : regulates
    CURRICULUM ||--o{ CURRICULUM_COURSE : contains
    CURRICULUM_COURSE ||--o{ COURSE_PREREQUISITE : requires
    CURRICULUM_COURSE ||--o{ COURSE_OFFERING : offered_in
    COURSE_OFFERING ||--o{ STUDENT_COURSE_REGISTRATION : registers
    REGISTRATION_WINDOW ||--o{ STUDENT_COURSE_REGISTRATION : scopes
    STUDENT_SEMESTER_RESULT ||--o{ STUDENT_COURSE_GRADE : details
    STUDENT_SEMESTER_RESULT ||--o{ SEMESTER_RESULT_AMENDMENT : amends
    CURRICULUM ||--o{ ACADEMIC_TRANSCRIPT : issues
```

---

## 4. Worked CGPA Calculations

### Example 1: National University Credit-Weighted SGPA & Cumulative CGPA

#### Semester 1 (Spring 2026)

| Course Code | Title                  | Credit ($c_i$) | Component Marks (Cont + Theory + Prac) | Percentage | Letter Grade | Grade Point ($g_i$) | Quality Points ($c_i \times g_i$) |
| :---------- | :--------------------- | :------------: | :------------------------------------: | :--------: | :----------: | :-----------------: | :-------------------------------: |
| **CSE-111** | Structured Programming |      3.0       |       35/40 + 48/60 + 0 = 83/100       |    83%     |      A+      |        4.00         |     $3.0 \times 4.00 = 12.00$     |
| **CSE-112** | Programming Lab        |      1.5       |       32/40 + 0 + 45/60 = 77/100       |    77%     |      A       |        3.75         |     $1.5 \times 3.75 = 5.625$     |
| **MAT-101** | Differential Calculus  |      3.0       |       25/40 + 38/60 + 0 = 63/100       |    63%     |      B       |        3.00         |     $3.0 \times 3.00 = 9.00$      |
| **ENG-101** | English Language       |      3.0       |       22/40 + 32/60 + 0 = 54/100       |    54%     |      C+      |        2.50         |     $3.0 \times 2.50 = 7.50$      |
| **PHY-101** | Physics                |      3.0       |       18/40 + 20/60 + 0 = 38/100       |    38%     |      F       |        0.00         |     $3.0 \times 0.00 = 0.00$      |

- **Total Credits Attempted:** $3.0 + 1.5 + 3.0 + 3.0 + 3.0 = 13.5$
- **Total Credits Earned:** $3.0 + 1.5 + 3.0 + 3.0 = 10.5$ (F excluded)
- **Total Quality Points:** $12.00 + 5.625 + 9.00 + 7.50 + 0.00 = 34.125$
- **Semester 1 SGPA:**
  $$\text{SGPA} = \frac{34.125}{13.5} = 2.5278 \approx 2.53$$
- **Cumulative CGPA:** $2.53$

---

#### Semester 2 (Fall 2026) - Including Retake of PHY-101

Student takes regular Semester 2 courses and retakes **PHY-101**.

| Course Code | Title               | Credit ($c_i$) | Percentage | Grade Point ($g_i$) | Quality Points ($c_i \times g_i$) | Remarks          |
| :---------- | :------------------ | :------------: | :--------: | :-----------------: | :-------------------------------: | :--------------- |
| **CSE-121** | Data Structures     |      3.0       |    78%     |        3.75         |              $11.25$              | Regular          |
| **CSE-122** | Data Structures Lab |      1.5       |    82%     |        4.00         |              $6.00$               | Regular          |
| **MAT-102** | Linear Algebra      |      3.0       |    72%     |        3.50         |              $10.50$              | Regular          |
| **PHY-101** | Physics (Retake)    |      3.0       |    66%     |      3.25 (B+)      |              $9.75$               | Retake Attempt 2 |

#### Retake Policy Outcomes for Cumulative CGPA:

1. **HIGHEST_GRADE (Default):**
   - Attempt 1 GP = 0.00 (F); Attempt 2 GP = 3.25 (B+).
   - Higher attempt (3.25) is marked `effectiveInCgpa = true`; initial failure is excluded from cumulative CGPA divisor.
   - Cumulative Quality Points: $34.125 - 0.00 + 11.25 + 6.00 + 10.50 + 9.75 = 71.625$.
   - Cumulative Credits: $13.5 - 3.0 + 3.0 + 1.5 + 3.0 + 3.0 = 21.0$.
   - Cumulative CGPA:
     $$\text{CGPA} = \frac{71.625}{21.0} = 3.41$$
2. **CAPPED_GRADE (e.g. Cap = 2.50 / C+):**
   - Retake grade is capped at 2.50: Quality Points for PHY-101 = $3.0 \times 2.50 = 7.50$.
   - Cumulative Quality Points: $34.125 + 11.25 + 6.00 + 10.50 + 7.50 = 69.375$.
   - Cumulative CGPA: $\frac{69.375}{21.0} = 3.30$.
3. **LATEST_GRADE:**
   - Most recent attempt replaces prior attempt regardless of score.

---

### Example 2: BTEB 8-Semester Weighted CGPA

For Bangladesh Technical Education Board (BTEB) Diploma programs, each semester contributes a defined percentage to the final composite CGPA:

$$\text{Final BTEB CGPA} = \sum_{k=1}^{8} \left( \text{SGPA}_k \times w_k \right)$$

Where the standard BTEB weights are:

- $w_1 = 0.05$ (1st Sem: 5%)
- $w_2 = 0.05$ (2nd Sem: 5%)
- $w_3 = 0.10$ (3rd Sem: 10%)
- $w_4 = 0.10$ (4th Sem: 10%)
- $w_5 = 0.15$ (5th Sem: 15%)
- $w_6 = 0.15$ (6th Sem: 15%)
- $w_7 = 0.20$ (7th Sem: 20%)
- $w_8 = 0.20$ (8th Sem: 20%)

#### Sample Student Progression:

| Semester  | SGPA | Weight ($w_k$)  |   Weighted Contribution   |
| :-------: | :--: | :-------------: | :-----------------------: |
|    1st    | 3.40 |      0.05       |          $0.170$          |
|    2nd    | 3.50 |      0.05       |          $0.175$          |
|    3rd    | 3.65 |      0.10       |          $0.365$          |
|    4th    | 3.70 |      0.10       |          $0.370$          |
|    5th    | 3.80 |      0.15       |          $0.570$          |
|    6th    | 3.75 |      0.15       |         $0.5625$          |
|    7th    | 3.85 |      0.20       |          $0.770$          |
|    8th    | 3.90 |      0.20       |          $0.780$          |
| **Final** |  —   | **1.00 (100%)** | **3.7625 $\approx$ 3.76** |

---

## 5. Academic Standing & Probation Engine

Institutions enforce configurable CGPA thresholds (default $2.00$):

- **First Term below 2.00:** Status transitions from `NORMAL` $\rightarrow$ `PROBATION_1`.
- **Second Consecutive Term below 2.00:** Status transitions from `PROBATION_1` $\rightarrow$ `PROBATION_2`.
- **Third Consecutive Term below 2.00:** Status transitions from `PROBATION_2` $\rightarrow$ `DISMISSED`.
- **Recovery:** Any subsequent term where cumulative CGPA $\ge 2.00$ restores standing to `NORMAL`.

---

## 6. Two-Person Result Amendment Workflow

1. **Step 1: Amendment Request**
   - Author / Teacher submits `POST /api/v1/semester-system/results/amendments/request` with `courseGradeId`, `newGradePoint`, and a mandatory non-empty `reason`.
   - Record created with status `PENDING`.
2. **Step 2: Dual Approval Gate**
   - Controller of Examinations or Principal calls `POST /api/v1/semester-system/results/amendments/approve`.
   - Security rule enforces `approverId !== requesterId`. If the requester attempts to self-approve, system rejects with `403 Forbidden`.
   - On approval, `student_course_grades` is updated and `student_semester_results.sgpa` is automatically recomputed within the same database transaction.
