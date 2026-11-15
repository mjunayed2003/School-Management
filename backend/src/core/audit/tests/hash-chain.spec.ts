import { describe, expect, it } from 'vitest';
import { GENESIS_HASH } from '../audit.types.js';
import { canonicalStringify, computeAuditLogHash } from '../hash-chain.service.js';

describe('Audit Tamper-Evident Hash Chain & Canonical Serialization', () => {
  const tenantId = 'e82b7931-50e5-4d7a-a634-8c8a7719be42';
  const timestamp = '2026-11-15T02:00:00.000Z';

  it('serializes objects deterministically regardless of key insertion order', () => {
    const objA = { z: 1, a: 2, m: { y: 10, x: 20 } };
    const objB = { a: 2, m: { x: 20, y: 10 }, z: 1 };

    expect(canonicalStringify(objA)).toBe(canonicalStringify(objB));
    expect(canonicalStringify(objA)).toBe('{"a":2,"m":{"x":20,"y":10},"z":1}');
  });

  it('produces deterministic hash for identical canonical payloads', () => {
    const hash1 = computeAuditLogHash({
      tenantId,
      sequenceNumber: 1n,
      prevHash: GENESIS_HASH,
      action: 'STUDENT_ENROLLED',
      entityType: 'Student',
      entityId: 'std-001',
      userId: 'admin-001',
      actorRole: 'PRINCIPAL',
      oldValues: null,
      newValues: { firstName: 'Hasan', roll: 5 },
      createdAtIso: timestamp,
    });

    const hash2 = computeAuditLogHash({
      tenantId,
      sequenceNumber: 1n,
      prevHash: GENESIS_HASH,
      action: 'STUDENT_ENROLLED',
      entityType: 'Student',
      entityId: 'std-001',
      userId: 'admin-001',
      actorRole: 'PRINCIPAL',
      oldValues: null,
      newValues: { roll: 5, firstName: 'Hasan' }, // Different key order
      createdAtIso: timestamp,
    });

    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
  });

  it('tampering with any payload attribute produces a different cryptographic hash', () => {
    const originalHash = computeAuditLogHash({
      tenantId,
      sequenceNumber: 1n,
      prevHash: GENESIS_HASH,
      action: 'STUDENT_GRADE_UPDATED',
      entityType: 'ExamResult',
      entityId: 'res-999',
      userId: 'teacher-01',
      actorRole: 'TEACHER',
      oldValues: { marks: 65, grade: 'B' },
      newValues: { marks: 80, grade: 'A+' },
      createdAtIso: timestamp,
    });

    // 1. Attacker alters marks in newValues
    const tamperedMarksHash = computeAuditLogHash({
      tenantId,
      sequenceNumber: 1n,
      prevHash: GENESIS_HASH,
      action: 'STUDENT_GRADE_UPDATED',
      entityType: 'ExamResult',
      entityId: 'res-999',
      userId: 'teacher-01',
      actorRole: 'TEACHER',
      oldValues: { marks: 65, grade: 'B' },
      newValues: { marks: 95, grade: 'A+' }, // Injected fraud
      createdAtIso: timestamp,
    });
    expect(tamperedMarksHash).not.toBe(originalHash);

    // 2. Attacker alters action name
    const tamperedActionHash = computeAuditLogHash({
      tenantId,
      sequenceNumber: 1n,
      prevHash: GENESIS_HASH,
      action: 'STUDENT_GRADE_REVIEWED', // Altered action
      entityType: 'ExamResult',
      entityId: 'res-999',
      userId: 'teacher-01',
      actorRole: 'TEACHER',
      oldValues: { marks: 65, grade: 'B' },
      newValues: { marks: 80, grade: 'A+' },
      createdAtIso: timestamp,
    });
    expect(tamperedActionHash).not.toBe(originalHash);

    // 3. Attacker alters sequence number
    const tamperedSeqHash = computeAuditLogHash({
      tenantId,
      sequenceNumber: 2n, // Altered sequence
      prevHash: GENESIS_HASH,
      action: 'STUDENT_GRADE_UPDATED',
      entityType: 'ExamResult',
      entityId: 'res-999',
      userId: 'teacher-01',
      actorRole: 'TEACHER',
      oldValues: { marks: 65, grade: 'B' },
      newValues: { marks: 80, grade: 'A+' },
      createdAtIso: timestamp,
    });
    expect(tamperedSeqHash).not.toBe(originalHash);
  });
});
