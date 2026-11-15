# Append-Only Immutable Audit Logging Engine

## 1. Overview & Architectural Goals

The **Smart Campus Management Platform** stores critical records belonging to minors, financial transactions, and privileged administrative decisions across Bangladeshi educational institutions. To guarantee regulatory compliance, accountability, and non-repudiation, the platform enforces an append-only, tamper-evident audit logging architecture.

### Core Security Invariants:

1. **DB-Level Immutability:** The application database role (`app_runtime`) has only `SELECT` and `INSERT` privileges on `audit_logs`. `UPDATE`, `DELETE`, and `TRUNCATE` are permanently revoked. A PostgreSQL `BEFORE UPDATE OR DELETE` trigger raises a security violation exception if any modification is attempted, even by privileged roles.
2. **Per-Tenant Cryptographic Hash Chain:** Each tenant maintains an independent, sequential cryptographic hash chain. Each audit entry contains a monotonic `sequence_number`, a `prev_hash` pointing to the prior log, and a SHA-256 `hash` computed over the canonical record payload.
3. **Automatic Sensitive Field Redaction:** Sensitive credentials (passwords, tokens, TOTP secrets), National IDs (NID, birth registration numbers), financial details (salaries, bank accounts, cards), and student health/medical data are automatically sanitized and redacted before persistence.
4. **Single Transaction Execution:** `AuditService.record(tx, entry)` writes directly into the active business transaction client (`tx`). If the business operation aborts or encounters an error, the audit entry is atomically rolled back with it, eliminating orphan audit records.
5. **Role-Restricted & Self-Audited Read API:** Audit logs can only be read by authorized roles (`SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, `AUDITOR`). Query results are paginated with a hard limit of 100 per page. Exporting audit logs is capped at 500 records and automatically records an `AUDIT_LOGS_EXPORTED` audit log entry in the same transaction.

---

## 2. Cryptographic Hash Chain Specification

Each audit entry forms a link in a tamper-evident blockchain-style hash chain:

```mermaid
flowchart LR
    subgraph Genesis["Sequence #1 (Genesis)"]
        G_Prev["prev_hash: 0000...0000"]
        G_Payload["Action: TENANT_CREATED<br/>Entity: Tenant:101"]
        G_Hash["hash: SHA256(...)"]
    end

    subgraph Block2["Sequence #2"]
        B2_Prev["prev_hash: G_Hash"]
        B2_Payload["Action: USER_CREATED<br/>Entity: User:201"]
        B2_Hash["hash: SHA256(...)"]
    end

    subgraph Block3["Sequence #3"]
        B3_Prev["prev_hash: B2_Hash"]
        B3_Payload["Action: FEE_WAIVED<br/>Entity: Invoice:301"]
        B3_Hash["hash: SHA256(...)"]
    end

    Genesis --> Block2 --> Block3
```

### Canonical Hash Calculation

The SHA-256 hash is computed across a canonical payload with recursively sorted JSON keys:

$$\text{CanonicalPayload} = \text{tenantId} \mid \text{sequenceNumber} \mid \text{prevHash} \mid \text{action} \mid \text{entityType} \mid \text{entityId} \mid \text{userId} \mid \text{actorRole} \mid \text{canonical}(oldValues) \mid \text{canonical}(newValues) \mid \text{createdAtIso}$$

$$\text{hash} = \text{SHA-256}(\text{CanonicalPayload})$$

If an attacker modifies any field, inserts a forged record, deletes a record, or tampers with timestamps, `AuditService.verifyTenantHashChain(tenantId)` identifies the exact corrupted row and sequence gap.

---

## 3. Sensitive Data Redaction Pipeline

Before writing to `old_values` or `new_values`, all data passes through `redactSensitiveAuditData()`:

| Field Category            | Matched Patterns                                                                               | Redaction Mask                   |
| :------------------------ | :--------------------------------------------------------------------------------------------- | :------------------------------- |
| **Secrets & Credentials** | `password`, `passwordHash`, `twoFactorSecret`, `totpSecret`, `token`, `refreshToken`, `apiKey` | `[REDACTED_SECRET]`              |
| **National Identifiers**  | `nid`, `national_id`, `birthCertificateNo`, `birth_reg_no`, `birth_certificate_no`             | `[REDACTED_NATIONAL_IDENTIFIER]` |
| **Financial Records**     | `salary`, `basicSalary`, `bankAccountNo`, `creditCard`, `cardNumber`, `cvv`                    | `[REDACTED_FINANCIAL_DATA]`      |
| **Health & Medical**      | `health`, `medicalRecord`, `allergies`, `disability`, `diagnosis`                              | `[REDACTED_HEALTH_DATA]`         |
| **Phone Numbers**         | `phone`, `phoneNumber`, `emergencyContact`                                                     | Masked e.g. `+88017****678`      |

---

## 4. Usage Patterns

### Pattern A: Explicit Transactional Call (Recommended for Core Services)

```typescript
await this.tenantDb.runWithTenant(tenantId, async (tx) => {
  // 1. Perform core business mutation
  const student = await tx.student.create({ data: studentData });

  // 2. Persist audit log in the EXACT SAME transaction
  await this.auditService.record(tx, {
    tenantId,
    userId: actor.actorId,
    actorRole: actor.actorRole,
    action: 'STUDENT_ENROLLED',
    entityType: 'Student',
    entityId: student.id,
    newValues: {
      name: student.name,
      roll: student.roll,
      phone: student.phone, // Automatically masked
      nid: student.nid, // Automatically redacted
    },
  });
});
```

### Pattern B: Declarative Controller Decorator

```typescript
@Post(':id/suspend')
@Audited({
  action: 'USER_SUSPENDED',
  entityType: 'User',
})
async suspendUser(@Param('id') id: string): Promise<User> {
  return this.usersService.suspendUser(id);
}
```

---

## 5. Audit Read & Verification API

All read endpoints require the `TenantAuthGuard` and restrict access to `SUPER_ADMIN`, `OWNER`, `PRINCIPAL`, and `AUDITOR` roles.

- **`GET /api/v1/audit-logs`**: Queries paginated logs for the authenticated tenant with filters for `action`, `entityType`, `entityId`, `userId`, and ISO date range. Hard maximum page size of 100 enforced.
- **`GET /api/v1/audit-logs/export`**: Exports up to 500 audit records. The export operation is self-audited: executing an export persists an `AUDIT_LOGS_EXPORTED` audit log entry in the same transaction.
- **`GET /api/v1/audit-logs/verify-chain`**: Evaluates the entire tenant audit chain and returns `{ isValid: boolean, totalRecords: number, verifiedUpToSequence: bigint, latestHash: string }`.
