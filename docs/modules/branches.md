# Multi-Branch Campus Management Module

## 1. Overview & Architecture

The **Branches** module (`backend/src/modules/branches`) provides native multi-branch / multi-campus capabilities for educational institutions in the Smart Campus Management Platform. Educational networks (such as institutions operating a Main Campus, Girls Campus, Dhanmondi Branch, and Uttara Branch) manage decentralized campus operations under a single legal organization with unified governance.

### Architectural Principles:

1. **Tenant RLS Stays the Outer Boundary**: PostgreSQL Row-Level Security on `tenant_id` guarantees that data is isolated between different client institutions. Cross-tenant leakage is mathematically impossible through database-enforced policies and composite foreign keys `(tenant_id, id)`.
2. **Branch Scoping is an Inner Layer**: Branch scoping enforces compartmentalization _inside_ the tenant boundary. A branch administrator, teacher, or staff member assigned to Branch A cannot read, insert, update, or delete records belonging to Branch B.
3. **Deny-by-Default Visibility**: If transaction context lacks `app.branch_ids` and `app.is_org_wide` is not `true`, branch-scoped queries return **0 rows**.
4. **Single-Campus Transparency**: Every tenant has an automatic default branch (`code: MAIN`, `name_en: Main Campus`). Single-campus tenants experience zero behavioral changes and zero configuration friction.
5. **Audited Org-Wide Scope**: Institutional owners and principals view consolidated organization-wide totals through an explicitly audited transaction path (`isOrgWide: true`), without weakening branch RLS.

---

## 2. Session Context & Database Row-Level Security (RLS)

All database operations execute through transactions in `TenantDbService` that configure transaction-local session variables via PostgreSQL `set_config(..., true)`:

| Session Variable  | Type                           | Description                                                             |
| ----------------- | ------------------------------ | ----------------------------------------------------------------------- |
| `app.tenant_id`   | UUID                           | Authenticated tenant ID from verified JWT. Mandatory outer boundary.    |
| `app.user_id`     | UUID                           | Authenticated user ID (for auditing and change attribution).            |
| `app.branch_ids`  | String (comma-separated UUIDs) | Allowed branch IDs for the active user session.                         |
| `app.is_org_wide` | Boolean (`'true'` / `'false'`) | Whether the current transaction runs with organization-wide visibility. |

### PostgreSQL Branch Policy Semantics:

```sql
CREATE POLICY "<table>_branch_isolation_policy" ON "<table>"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  );
```

- When `app.is_org_wide = 'true'`: Users with organization-wide roles (Tenant Owner, Principal, Super Admin) see rows across all branches of that tenant, but can never access another tenant.
- When `app.is_org_wide = 'false'`: The user only sees rows whose `branch_id` is included in `app.branch_ids`.
- When both are empty/null: `string_to_array(NULL, ',')` is NULL; `ANY(NULL)` is false, yielding zero rows.

---

## 3. Data Models

### 3.1 `branches` Table

```prisma
model Branch {
  id         String       @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId   String       @map("tenant_id") @db.Uuid
  nameBn     String       @map("name_bn") @db.VarChar(255)
  nameEn     String       @map("name_en") @db.VarChar(255)
  code       String       @map("code") @db.VarChar(50)
  address    Json?        @db.JsonB
  status     BranchStatus @default(ACTIVE)
  isDefault  Boolean      @default(false) @map("is_default")
  headUserId String?      @map("head_user_id") @db.Uuid
  createdAt  DateTime     @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt  DateTime     @updatedAt @map("updated_at") @db.Timestamptz(6)
  deletedAt  DateTime?    @map("deleted_at") @db.Timestamptz(6)

  tenant     Tenant       @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  headUser   User?        @relation("BranchHead", fields: [tenantId, headUserId], references: [tenantId, id], onDelete: SetNull)

  @@unique([tenantId, id])
  @@unique([tenantId, code])
  @@index([tenantId, status])
  @@map("branches")
}
```

### 3.2 `student_transfers` Table

```prisma
model StudentTransferHistory {
  id                   String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId             String   @map("tenant_id") @db.Uuid
  studentId            String   @map("student_id") @db.Uuid
  fromBranchId         String   @map("from_branch_id") @db.Uuid
  toBranchId           String   @map("to_branch_id") @db.Uuid
  reason               String   @db.Text
  transferredById      String   @map("transferred_by_id") @db.Uuid
  transferredAt        DateTime @default(now()) @map("transferred_at") @db.Timestamptz(6)
  duesCarriedOverMinor Int      @default(0) @map("dues_carried_over_minor")
  createdAt            DateTime @default(now()) @map("created_at") @db.Timestamptz(6)

  tenant        Tenant  @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  student       Student @relation(fields: [tenantId, studentId], references: [tenantId, id], onDelete: Cascade)
  fromBranch    Branch  @relation("TransferFromBranch", fields: [tenantId, fromBranchId], references: [tenantId, id], onDelete: Restrict)
  toBranch      Branch  @relation("TransferToBranch", fields: [tenantId, toBranchId], references: [tenantId, id], onDelete: Restrict)
  transferredBy User    @relation("TransferPerformedBy", fields: [tenantId, transferredById], references: [tenantId, id], onDelete: Restrict)

  @@unique([tenantId, id])
  @@index([tenantId, studentId])
  @@index([tenantId, fromBranchId])
  @@index([tenantId, toBranchId])
  @@map("student_transfers")
}
```

### 3.3 `teacher_branch_assignments` Table

```prisma
model TeacherBranchAssignment {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid
  teacherId       String   @map("teacher_id") @db.Uuid
  branchId        String   @map("branch_id") @db.Uuid
  isPrimary       Boolean  @default(false) @map("is_primary")
  roleDescription String?  @map("role_description") @db.VarChar(150)
  assignedAt      DateTime @default(now()) @map("assigned_at") @db.Timestamptz(6)

  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  teacher         Teacher  @relation(fields: [tenantId, teacherId], references: [tenantId, id], onDelete: Cascade)
  branch          Branch   @relation(fields: [tenantId, branchId], references: [tenantId, id], onDelete: Cascade)

  @@unique([tenantId, id])
  @@unique([tenantId, teacherId, branchId])
  @@index([tenantId, branchId])
  @@map("teacher_branch_assignments")
}
```

---

## 4. Permissions & Authorization Matrix

| Permission Code      | Name                   | Description                                                          | Granted Roles                     |
| -------------------- | ---------------------- | -------------------------------------------------------------------- | --------------------------------- |
| `branch.manage`      | Branch Management      | Create, edit, archive campuses; transfer students; assign teachers   | Super Admin, Tenant Admin         |
| `branch.switch`      | Switch Active Campus   | Switch user's active branch context among granted branches           | Branch Staff, Multi-Branch Users  |
| `org.dashboard.read` | Organization Dashboard | View consolidated metrics, cross-branch student counts, and finances | Org Owner, Principal, Super Admin |

---

## 5. Key Operations & Workflows

### 5.1 Cross-Branch Student Transfers

1. **Verification**: Validates student belongs to origin branch, target branch is active, and origin != destination.
2. **Dues Calculation**: Outstanding fee balances in origin branch are calculated from unpaid invoices.
3. **Safe Reassignment**: Updates `student.branchId` to target branch and resets `currentSectionId = null` so students are not cross-referenced to sections in other campuses.
4. **Historical Retention**: Past academic years, marks, and attendance remain associated with the campus where they occurred.
5. **Audit**: An immutable transfer history record is written to `student_transfers` and logged to `audit_logs`.

### 5.2 Shared Teachers Across Multiple Campuses

- Teachers have a primary home branch on `Teacher.branchId`.
- Supplementary campus assignments are recorded in `TeacherBranchAssignment`.
- A shared teacher's allowed branch list includes all assigned campuses, enabling them to mark attendance and manage course sections across locations.

### 5.3 Organization Owner Dashboard

- Computes real-time totals (branches, students, sections, teachers, financial invoiced and collected totals, and per-campus breakdown).
- Strictly accessible only to users with `org.dashboard.read` or `isOrgWide: true`.
- Branch administrators lacking this permission are denied with 403 Forbidden.
- Logs an audit entry: `action: 'ORG_DASHBOARD_QUERY'`.

---

## 6. REST API Endpoints

- `POST /api/v1/branches`: Create a new campus branch
- `GET /api/v1/branches`: List accessible branches
- `GET /api/v1/branches/:id`: Get branch details
- `PUT /api/v1/branches/:id`: Update branch details
- `DELETE /api/v1/branches/:id`: Archive branch (primary default branch cannot be deleted)
- `POST /api/v1/branches/switch`: Switch active branch context
- `POST /api/v1/branches/transfers`: Execute cross-branch student transfer
- `GET /api/v1/branches/transfers`: List tenant/branch-scoped student transfer ledger (max 100 per call, requires `branch.manage`)
- `GET /api/v1/branches/transfers/student/:studentId`: Query student transfer history (with student/staff IDOR checks)
- `POST /api/v1/branches/teachers/assign`: Assign teacher to campus
- `GET /api/v1/branches/teachers/:teacherId/assignments`: Query teacher's assigned branches (restricted to staff managers or owning teacher)
- `DELETE /api/v1/branches/teachers/:teacherId/assignments/:branchId`: Remove teacher assignment
- `GET /api/v1/branches/dashboard/consolidated`: Consolidated metrics across all branches

---

## 7. Security & Hardening Notes

- All Zod request schemas (`createBranchSchema`, `updateBranchSchema`, `switchBranchSchema`, `transferStudentSchema`, `assignTeacherBranchSchema`) enforce `.strict()` to reject unknown properties, and controller `safeParse` converts validation errors cleanly to `400 BadRequestException` alongside `ParseUUIDPipe` on route params.
- Updating `headUserId` validates tenant ownership inside the branch transaction.
