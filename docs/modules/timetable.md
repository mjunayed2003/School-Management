# Academic Timetable & Scheduling Module

## 1. Overview & Architecture

The **Academic Timetable & Scheduling** module provides complete schedule generation, constraint validation, teacher workload management, room allocation, and substitute teacher tracking for educational institutions (schools, colleges, polytechnics, and madrasas).

### Key Responsibilities

- **Physical & Operational Resources:** Rooms (capacity, building, floor, room type: `CLASSROOM`, `LAB`, `AUDITORIUM`, `WORKSHOP`), shifts (Morning, Day), and operating periods (with break definitions).
- **Curricular Teaching Loads:** Subject-class-teacher assignments with required weekly period counts, consecutive practical/lab requirements, and lab room prerequisites.
- **Teacher Availability Rules:** Per-teacher availability constraints across days of the week and individual periods.
- **Automated Suggestion Engine:** Constraint-satisfaction heuristic solver that generates conflict-free draft routines under configurable soft constraint weights without ever auto-publishing.
- **Substitute Teacher Management:** Real-time suggestion of available, non-conflicting teachers (with subject affinity ranking) for teacher absences, assignment logging, and SMS notification dispatch via `notifications`.
- **Exam Invigilation & Room Reuse:** Exposes public API methods (`TimetablePublicApi`) enabling examination routines to reuse free classrooms and query available teacher invigilators.
- **Publishing & Versioning:** Draft routines must satisfy zero hard constraints before publication. Publication archives previous versions, records audit logs, and notifies affected students, teachers, and guardians.

---

## 2. Hard & Soft Constraints

### Hard Constraints (Enforced at Database & Service Level)

1. **Teacher Double-Booking Prevention:** A teacher cannot be scheduled in two places simultaneously (`uq_timetable_slot_teacher`).
2. **Room Double-Booking Prevention:** A room cannot host two classes simultaneously (`uq_timetable_slot_room`).
3. **Section Double-Booking Prevention:** A student section cannot have two classes simultaneously (`uq_timetable_slot_section`).
4. **Teacher Availability Compliance:** Teachers marked unavailable for a day or specific period in `TeacherAvailability` cannot be assigned.
5. **Substitute Uniqueness:** A substitute teacher cannot be assigned to more than one slot on the same date and period.

### Soft Constraints (Configurable Penalty Weights)

1. **Teacher Max Periods Per Day:** Penalizes scheduling a teacher beyond a daily period threshold (e.g. max 5 periods/day).
2. **Teacher Idle Gap Minimization:** Penalizes empty/idle periods between classes for a teacher on the same day.
3. **Lab Subject Room Requirement:** Penalizes scheduling practical/lab subjects in standard classrooms instead of specialized `LAB` rooms.
4. **Consecutive Practical Periods:** Enforces that 2-period practical sessions remain contiguous in the same room on the same day.
5. **Subject Distribution Across Days:** Spreads non-lab subjects evenly across the week rather than clustering multiple sessions on a single day.

---

## 3. Architecture Decision Record (ADR): Suggestion Engine Algorithm

### Status

Accepted

### Context

Generating conflict-free timetables for schools and colleges is a known NP-hard problem. Two primary algorithmic approaches exist:

1. **Integer Linear Programming (ILP) / SMT Solvers:** Examples include Z3, GLPK, or CBC. While mathematically rigorous, they require compiled native C/C++ shared libraries and external process binaries, which violate our architectural rule: _strict sandbox compatibility, standard pnpm dependencies, and cross-platform Node/TypeScript runtime without native binary compilation._
2. **Constraint Satisfaction Problem (CSP) with Deterministic MRV Heuristic & Backtracking:** A pure TypeScript implementation combining Most Constrained Variable (MRV) ordering, forward checking, and soft-penalty cost minimization.

### Decision

We implement a **Deterministic CSP Backtracking Solver with MRV and Soft-Penalty Cost Minimization** in `TimetableSolverService`:

- **Variable Ordering:** Units requiring consecutive lab periods and specialized rooms are scheduled first (Highest Degree / Minimum Remaining Values).
- **Domain Pruning (Forward Checking):** Eliminates slot candidates that violate teacher, room, or section availability.
- **Value Ordering:** Candidate slots are sorted in ascending order of soft-constraint penalty score so that higher-quality schedules are explored first.
- **Bounded Search & Timeout Watchdog:** Includes a configurable execution timeout (default 8,000ms, max 30,000ms) and step limit. If a solution is infeasible, it returns a structured diagnostic report explaining exactly which requirements could not be placed and why.
- **Safety Rule:** The solver outputs a `DRAFT` routine with a conflict/violation report. It **never auto-publishes**.

### Consequences

- **Pros:** Zero native binary dependencies; 100% portable TypeScript; predictable execution time; human-readable diagnostic reports on infeasibility.
- **Cons:** For extremely dense timetables (e.g. 100+ sections with 99% resource utilization), CSP backtracking may timeout if given insufficient room/teacher slack. In such cases, the diagnostic report guides administrators to add room or teacher capacity.

---

## 4. Multi-Tenancy & Security Rules

1. **Forced Multi-Tenancy (RLS):** Every timetable table contains `tenant_id NOT NULL` with PostgreSQL Row Level Security (RLS) enabled and forced (`ALTER TABLE ... FORCE ROW LEVEL SECURITY`).
2. **Composite Foreign Keys:** All inter-table relations use `(tenant_id, id)` composite foreign keys.
3. **Role-Based Scoping & IDOR Defense:**
   - Teachers may only query their own teaching schedule (`getTeacherRoutine`).
   - Students and guardians can only view their own section's published routine (`getSectionRoutine`).
   - Timetable creation, slot editing, and generation require `timetable.manage`.
   - Routine publication requires `timetable.publish`.
   - Substitute teacher assignment requires `substitute.assign`.

---

## 5. Database Schema

```mermaid
erDiagram
    TENANT ||--o{ TIMETABLE_ROOM : owns
    TENANT ||--o{ TIMETABLE_SHIFT : owns
    TENANT ||--o{ TIMETABLE_PERIOD : owns
    TENANT ||--o{ TEACHER_AVAILABILITY : owns
    TENANT ||--o{ TEACHING_LOAD : owns
    TENANT ||--o{ TIMETABLE : owns
    TENANT ||--o{ TIMETABLE_SLOT : owns
    TENANT ||--o{ SUBSTITUTE_TEACHER_ASSIGNMENT : owns
    TENANT ||--o{ TIMETABLE_AUDIT_LOG : owns

    TIMETABLE_SHIFT ||--o{ TIMETABLE_PERIOD : defines
    TIMETABLE_SHIFT ||--o{ TIMETABLE : configures
    TIMETABLE ||--o{ TIMETABLE_SLOT : contains
    TIMETABLE_ROOM ||--o{ TIMETABLE_SLOT : hosts
    TIMETABLE_PERIOD ||--o{ TIMETABLE_SLOT : schedules
    TIMETABLE_SLOT ||--o{ SUBSTITUTE_TEACHER_ASSIGNMENT : substitutes
```
