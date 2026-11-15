# Object-Level Access Control & Scope Policies

## Overview

The Object-Level Access Control layer (`backend/src/core/access`) enforces granular, contextual authorization policies across multi-tenant resources. While PostgreSQL Row-Level Security (RLS) guarantees strict isolation **between tenants**, object-level access control governs **who within a tenant** can interact with specific records (students, guardians, academic sections, finance ledgers, and staff records).

This prevents Insecure Direct Object References (IDOR), unauthorized cross-family data access, teacher privilege escalation, and unauthorized list enumeration.

---

## Core Security Rules

1. **404 Instead of 403 on IDOR**:
   When a user attempts to access or mutate a resource ID outside their authorized scope, the service layer MUST return `NotFoundException` (`404 Not Found`), NEVER `ForbiddenException` (`403 Forbidden`).
   - Returning `403` informs an attacker that an ID exists in the tenant, leaking existence metadata.
   - Returning `404` makes out-of-scope resources indistinguishable from non-existent resources.

2. **Query-Level Filtering (No In-Memory Post-Filtering)**:
   List queries MUST calculate their query filters at the database level (`where` clause) via `AccessPolicy.getScope()`. Post-filtering in memory leaks database bandwidth, corrupts pagination limits, and causes memory exhaustion vulnerabilities under load.
   - If a principal has zero access (e.g. Guardian with no linked children), `type: 'NONE'` with an impossible filter condition (`{ _impossible: true }`) is injected so zero rows are returned from the database.

3. **Core Decoupling (Clean Architecture)**:
   Per `AGENTS.md`, `core/` NEVER imports domain modules. Domain modules register their `ResourceAccessPolicy` with `AccessService` and expose their relationship query methods via `*.public-api.ts` services implementing `DomainScopeProvider`.

4. **Service-Layer Enforcement**:
   Policies are enforced in services (`AccessService.authorizeAndLoad` and `AccessService.enforce`), not solely in HTTP controllers or guards, ensuring that internal calls, background jobs, and API endpoints are consistently protected.

---

## Architecture & Interfaces

### 1. Reusable Contracts (`access.types.ts`)

```typescript
export type AccessAction = 'READ' | 'CREATE' | 'UPDATE' | 'DELETE' | 'LIST' | 'EXPORT' | 'MANAGE';
export type AccessScopeType = 'ALL' | 'RESTRICTED' | 'NONE';

export interface AccessScope<TFilter = any> {
  readonly type: AccessScopeType;
  readonly filter: TFilter; // Injected into database where clause
  readonly reason?: string;
}

export interface ResourceAccessPolicy<TResource = any, TFilter = any> {
  readonly resourceType: string;
  getScope(principal: AuthenticatedPrincipal, action: AccessAction): Promise<AccessScope<TFilter>>;
  canAccess(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    resource: TResource,
  ): Promise<boolean>;
}
```

### 2. Scope Matrix Reference Table

| Role                        | Scope Rule                                            | Single Record Check (`canAccess`)                     | List Query Scope (`getScope`)                         |
| :-------------------------- | :---------------------------------------------------- | :---------------------------------------------------- | :---------------------------------------------------- |
| **`SUPER_ADMIN` / `ADMIN`** | Whole tenant                                          | Granted across tenant                                 | `ALL` (`{}`)                                          |
| **`PRINCIPAL`**             | Whole tenant                                          | Granted across tenant                                 | `ALL` (`{}`)                                          |
| **`ACCOUNTANT`**            | Whole tenant (read-only for student personal records) | Granted for read; denied for mutate/delete            | `ALL` (`{}`)                                          |
| **`GUARDIAN`**              | Linked children only                                  | `resource.guardianUserIds.includes(principal.userId)` | `RESTRICTED` (`{ id: { in: linkedStudentIds } }`)     |
| **`STUDENT`**               | Self only                                             | `resource.userId === principal.userId`                | `RESTRICTED` (`{ userId: principal.userId }`)         |
| **`CLASS_TEACHER`**         | Assigned section only                                 | `resource.sectionId === teacherSectionId`             | `RESTRICTED` (`{ sectionId: teacherSectionId }`)      |
| **`TEACHER`**               | Students in assigned classes                          | `teacherClassIds.includes(resource.classId)`          | `RESTRICTED` (`{ classId: { in: teacherClassIds } }`) |
| **`LIBRARIAN`**             | Library resources only                                | Denied for student personal records (404)             | `NONE` (Zero rows returned)                           |

---

## How Future Domain Modules Must Plug In

When creating a new domain module (e.g., `modules/students`, `modules/guardians`, `modules/academics`, `modules/finance`):

### Step 1: Define Scope Provider Public API

In `modules/<domain>/<domain>.public-api.ts`:

```typescript
@Injectable()
export class StudentScopePublicApi implements DomainScopeProvider {
  readonly domainName = 'StudentScope';

  async getLinkedStudentIdsForGuardian(
    tenantId: string,
    guardianUserId: string,
  ): Promise<string[]> {
    // Query relationships via TenantDb
  }

  async getAssignedClassIdsForTeacher(tenantId: string, teacherUserId: string): Promise<string[]> {
    // Query teacher assignments via TenantDb
  }
}
```

### Step 2: Implement `ResourceAccessPolicy`

Create `modules/<domain>/policies/<resource>.policy.ts`:

```typescript
@Injectable()
export class StudentAccessPolicy implements ResourceAccessPolicy<
  Student,
  Prisma.StudentWhereInput
> {
  readonly resourceType = 'Student';

  constructor(
    @Inject(StudentScopePublicApi) private readonly scopeProvider: StudentScopePublicApi,
  ) {}

  async getScope(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
  ): Promise<AccessScope<Prisma.StudentWhereInput>> {
    // Resolve scope using scopeProvider and return database filter
  }

  async canAccess(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    student: Student,
  ): Promise<boolean> {
    // Return true/false for individual record
  }
}
```

### Step 3: Register in Domain Module `onModuleInit`

In `modules/<domain>/<domain>.module.ts`:

```typescript
@Module({
  imports: [AccessModule],
  providers: [StudentAccessPolicy, StudentService, StudentScopePublicApi],
  exports: [StudentScopePublicApi],
})
export class StudentModule implements OnModuleInit {
  constructor(
    @Inject(AccessService) private readonly accessService: AccessService,
    @Inject(StudentAccessPolicy) private readonly studentPolicy: StudentAccessPolicy,
  ) {}

  onModuleInit() {
    this.accessService.registerPolicy(this.studentPolicy);
  }
}
```

### Step 4: Use in Service Methods

In `modules/<domain>/services/<resource>.service.ts`:

```typescript
@Injectable()
export class StudentService {
  constructor(
    @Inject(TenantDb) private readonly tenantDb: TenantDb,
    @Inject(AccessService) private readonly accessService: AccessService,
  ) {}

  async findById(principal: AuthenticatedPrincipal, id: string): Promise<Student> {
    return this.accessService.authorizeAndLoad<Student>(principal, 'READ', 'Student', async () => {
      return this.tenantDb.run(principal.tenantId, (tx) =>
        tx.student.findUnique({ where: { tenantId_id: { tenantId: principal.tenantId, id } } }),
      );
    });
  }

  async list(principal: AuthenticatedPrincipal, query: StudentQueryDto): Promise<Student[]> {
    const scope = await this.accessService.getQueryScope<Prisma.StudentWhereInput>(
      principal,
      'LIST',
      'Student',
    );
    if (scope.type === 'NONE') return [];

    return this.tenantDb.run(principal.tenantId, (tx) =>
      tx.student.findMany({
        where: {
          tenantId: principal.tenantId,
          ...scope.filter,
          ...(query.classId ? { classId: query.classId } : {}),
        },
      }),
    );
  }
}
```

---

## Testing & Quality Checklist

Every route exposing a resource `:id` parameter MUST register a 3-way test matrix via `assertRouteAccessMatrix()`:

```typescript
await assertRouteAccessMatrix({
  routeName: 'GET /students/:id',
  executeAsOtherTenant: () => studentService.findById(tenantBUser, student1.id),
  executeAsSameTenantWrongScope: () => studentService.findById(guardianA, studentB.id), // Must throw 404!
  executeAsNoPermission: () => studentService.findById(librarian, student1.id), // Denied
});
```

The automated checklist test `RouteScopeChecklist.scanControllersForIdRoutes()` runs continuously in CI to verify that no `:id` route can be added without an explicit scope test.
