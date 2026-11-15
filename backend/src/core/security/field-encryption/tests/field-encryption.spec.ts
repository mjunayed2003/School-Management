import { describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
import type { AuditService } from '../../../audit/audit.service.js';
import type { TenantDbService } from '../../../database/tenant-db.service.js';
import { ConfigService } from '../../../config/config.service.js';
import { wrapSecret } from '../../../config/secret.js';
import { deepRedact } from '../../../logging/pino.logger.js';
import { redactSensitiveAuditData } from '../../../audit/audit-redactor.js';
import {
  computeBlindIndex,
  convertBanglaDigits,
  normalizeBirthRegNo,
  normalizeNid,
  normalizePhoneNumber,
} from '../blind-index.js';
import {
  FieldEncryptionService,
  DecryptionAuthenticationError,
  InvalidCiphertextBundleError,
  UnknownEncryptionKeyVersionError,
} from '../field-encryption.service.js';
import { maskBirthRegNo, maskEmail, maskField, maskNid, maskPhoneNumber } from '../field-masker.js';
import { PiiRevealService } from '../pii-reveal.service.js';

describe('Field Encryption & Blind Index Security Suite', () => {
  const KEY_V1 = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const KEY_V2 = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
  const BLIND_KEY = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';

  function createMockConfig(overrides: Record<string, unknown> = {}): ConfigService {
    const configMap: Record<string, unknown> = {
      encryptionKey: wrapSecret(KEY_V1),
      encryptionKeys: wrapSecret({
        v1: KEY_V1,
        v2: KEY_V2,
      }),
      encryptionCurrentVersion: 'v2',
      blindIndexKey: wrapSecret(BLIND_KEY),
      ...overrides,
    };

    return {
      get: (key: string) => configMap[key] ?? null,
      all: configMap,
    } as unknown as ConfigService;
  }

  describe('1. AES-256-GCM Application-Level Encryption & Decryption', () => {
    it('performs clean round-trip encryption and decryption', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      const secretPhone = '01712345678';
      const bundle = service.encryptField(secretPhone);

      expect(bundle).toMatch(/^v2:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
      const decrypted = service.decryptField(bundle);
      expect(decrypted).toBe(secretPhone);
    });

    it('generates a unique random 96-bit nonce (IV) for every encryption', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      const plaintext = '19951234567890123';
      const bundle1 = service.encryptField(plaintext);
      const bundle2 = service.encryptField(plaintext);

      expect(bundle1).not.toBe(bundle2);

      const parts1 = bundle1.split(':');
      const parts2 = bundle2.split(':');

      // IVs (part[1]) must be completely distinct
      expect(parts1[1]).not.toBe(parts2[1]);
      // Ciphertexts (part[3]) must be distinct
      expect(parts1[3]).not.toBe(parts2[3]);

      // Both decrypt back to identical plaintext
      expect(service.decryptField(bundle1)).toBe(plaintext);
      expect(service.decryptField(bundle2)).toBe(plaintext);
    });

    it('rejects tampered ciphertext with DecryptionAuthenticationError', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      const bundle = service.encryptField('sensitive-data');
      const parts = bundle.split(':');

      // Tamper with the last byte of the ciphertext hex
      const lastChar = parts[3]!.slice(-1);
      const flippedChar = lastChar === 'a' ? 'b' : 'a';
      const tamperedCiphertext = parts[3]!.slice(0, -1) + flippedChar;
      const tamperedBundle = `${parts[0]}:${parts[1]}:${parts[2]}:${tamperedCiphertext}`;

      expect(() => service.decryptField(tamperedBundle)).toThrow(DecryptionAuthenticationError);
    });

    it('rejects tampered authentication tag with DecryptionAuthenticationError', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      const bundle = service.encryptField('confidential-record');
      const parts = bundle.split(':');

      // Tamper with the authentication tag
      const tamperedTag = '0'.repeat(32);
      const tamperedBundle = `${parts[0]}:${parts[1]}:${tamperedTag}:${parts[3]}`;

      expect(() => service.decryptField(tamperedBundle)).toThrow(DecryptionAuthenticationError);
    });

    it('rejects malformed ciphertext bundles with InvalidCiphertextBundleError', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      expect(() => service.decryptField('not-a-bundle')).toThrow(InvalidCiphertextBundleError);
      expect(() => service.decryptField('v2:short:tag:cipher')).toThrow(
        InvalidCiphertextBundleError,
      );
      expect(() => service.decryptField('')).toThrow(InvalidCiphertextBundleError);
    });

    it('rejects bundles encrypted with an unknown key version', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      const bundle = service.encryptField('data');
      const parts = bundle.split(':');
      const unknownVersionBundle = `v99:${parts[1]}:${parts[2]}:${parts[3]}`;

      expect(() => service.decryptField(unknownVersionBundle)).toThrow(
        UnknownEncryptionKeyVersionError,
      );
    });
  });

  describe('2. Key Rotation & Backward-Compatible Decryption', () => {
    it('seamlessly decrypts data encrypted under an older key version', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      // Encrypt explicitly with old version v1
      const oldCiphertext = service.encryptField('old-key-student-nid', 'v1');
      expect(oldCiphertext.startsWith('v1:')).toBe(true);

      // Decrypt succeeds transparently using v1 key from key set
      const decrypted = service.decryptField(oldCiphertext);
      expect(decrypted).toBe('old-key-student-nid');
    });

    it('re-encrypts older bundles to current active version and leaves current version unchanged', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      // 1. Bundle encrypted with old version v1
      const v1Bundle = service.encryptField('student-health-info', 'v1');
      expect(v1Bundle.startsWith('v1:')).toBe(true);

      const reencryptResult = service.reencryptField(v1Bundle);
      expect(reencryptResult.changed).toBe(true);
      expect(reencryptResult.version).toBe('v2');
      expect(reencryptResult.ciphertext.startsWith('v2:')).toBe(true);
      expect(service.decryptField(reencryptResult.ciphertext)).toBe('student-health-info');

      // 2. Bundle already encrypted with active version v2
      const v2Bundle = service.encryptField('student-health-info', 'v2');
      const noopResult = service.reencryptField(v2Bundle);
      expect(noopResult.changed).toBe(false);
      expect(noopResult.ciphertext).toBe(v2Bundle);
    });
  });

  describe('3. Deterministic Blind Indexing & Normalization', () => {
    it('is deterministic: produces identical blind index for identical input and key', () => {
      const index1 = computeBlindIndex('01712345678', BLIND_KEY, 'phone');
      const index2 = computeBlindIndex('01712345678', BLIND_KEY, 'phone');

      expect(index1).toBe(index2);
      expect(index1).toHaveLength(64);
    });

    it('normalizes Bangladeshi phone formats (+880, 880, 00880, spaces, dashes) to identical index', () => {
      const canonical = computeBlindIndex('01712345678', BLIND_KEY, 'phone');

      expect(computeBlindIndex('+8801712345678', BLIND_KEY, 'phone')).toBe(canonical);
      expect(computeBlindIndex('8801712345678', BLIND_KEY, 'phone')).toBe(canonical);
      expect(computeBlindIndex('008801712345678', BLIND_KEY, 'phone')).toBe(canonical);
      expect(computeBlindIndex('+88 017 12-345678', BLIND_KEY, 'phone')).toBe(canonical);
      expect(computeBlindIndex('01712-345678', BLIND_KEY, 'phone')).toBe(canonical);
    });

    it('normalizes Bangla numerals (০-৯) in phone, NID, and BRN to Western digits', () => {
      expect(convertBanglaDigits('০১২৩৪৫৬৭৮৯')).toBe('0123456789');

      // Phone
      const canonicalPhone = computeBlindIndex('01712345678', BLIND_KEY, 'phone');
      const banglaPhone = computeBlindIndex('০১৭১২৩৪৫৬৭৮', BLIND_KEY, 'phone');
      const mixedBanglaPhone = computeBlindIndex('+৮৮ 01712-৩৪৫৬৭৮', BLIND_KEY, 'phone');
      expect(banglaPhone).toBe(canonicalPhone);
      expect(mixedBanglaPhone).toBe(canonicalPhone);

      // NID
      const canonicalNid = computeBlindIndex('19901234567890123', BLIND_KEY, 'nid');
      const banglaNid = computeBlindIndex('১৯৯০ ১২৩৪ ৫৬৭৮ ৯০১২৩', BLIND_KEY, 'nid');
      expect(banglaNid).toBe(canonicalNid);

      // Birth Registration Number
      const canonicalBrn = computeBlindIndex('20051234567890123', BLIND_KEY, 'birth_reg_no');
      const banglaBrn = computeBlindIndex('২০০৫ ১২৩৪ ৫৬৭৮ ৯০১২৩', BLIND_KEY, 'birth_reg_no');
      expect(banglaBrn).toBe(canonicalBrn);
    });

    it('applies domain separation so same digits in different fields have distinct indices', () => {
      const sameDigits = '01712345678';
      const phoneIndex = computeBlindIndex(sameDigits, BLIND_KEY, 'phone');
      const nidIndex = computeBlindIndex(sameDigits, BLIND_KEY, 'nid');
      const genericIndex = computeBlindIndex(sameDigits, BLIND_KEY, 'generic');

      expect(phoneIndex).not.toBe(nidIndex);
      expect(phoneIndex).not.toBe(genericIndex);
      expect(nidIndex).not.toBe(genericIndex);
    });

    it('returns empty string when input is empty or invalid', () => {
      expect(computeBlindIndex('', BLIND_KEY, 'phone')).toBe('');
      expect(normalizePhoneNumber('')).toBe('');
      expect(normalizeNid('')).toBe('');
      expect(normalizeBirthRegNo('')).toBe('');
    });
  });

  describe('4. Display Masking Helper', () => {
    it('masks Bangladeshi phone numbers (01*******89 format)', () => {
      expect(maskPhoneNumber('01712345678')).toBe('01*******78');
      expect(maskPhoneNumber('+8801712345678')).toBe('+880********78');
      expect(maskPhoneNumber('123')).toBe('***');
    });

    it('masks 10-digit and 17-digit National IDs (NID)', () => {
      // 10-digit smart NID: first 3, 4 stars, last 3
      expect(maskNid('1234567890')).toBe('123****890');
      // 17-digit legacy NID: birth year (4 digits), 10 stars, last 3
      expect(maskNid('19901234567890123')).toBe('1990**********123');
    });

    it('masks 17-digit Birth Registration Numbers (BRN)', () => {
      expect(maskBirthRegNo('20051234567890123')).toBe('2005**********123');
    });

    it('masks email addresses preserving first and last char of local part', () => {
      expect(maskEmail('john.doe@example.com')).toBe('j***e@example.com');
      expect(maskEmail('a@test.com')).toBe('*@test.com');
      expect(maskEmail('ab@test.com')).toBe('a*@test.com');
      expect(maskEmail('invalid-email')).toBe('***');
    });

    it('auto-detects field type in maskField', () => {
      expect(maskField('01812345678')).toBe('01*******78');
      expect(maskField('principal@school.edu')).toBe('p***l@school.edu');
      expect(maskField('19901234567890123')).toBe('1990**********123');
      expect(maskField('secret_text', 'generic')).toBe('se*******xt');
      expect(maskField('')).toBe('');
    });
  });

  describe('5. Logging & Audit Redaction Protection', () => {
    it('redacts sensitive fields and ciphertext bundles from application logs', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      const ciphertext = service.encryptField('01712345678');
      const bidx = service.blindIndex('01712345678', 'phone');

      const logPayload = {
        userId: 'usr_123',
        phone: '01712345678',
        phoneBidx: bidx,
        nid: '19901234567890123',
        encryptedPhone: ciphertext,
        nonSensitiveKeyWithCiphertext: ciphertext,
        nested: {
          birthRegNo: '20051234567890123',
          rawCiphertext: ciphertext,
        },
      };

      const redacted = deepRedact(logPayload);

      expect(redacted.phone).toBe('[REDACTED]');
      expect(redacted.phoneBidx).toBe('[REDACTED]');
      expect(redacted.nid).toBe('[REDACTED]');
      expect(redacted.encryptedPhone).toBe('[ENCRYPTED_PII]');
      expect(redacted.nonSensitiveKeyWithCiphertext).toBe('[ENCRYPTED_PII]');
      expect(redacted.nested.birthRegNo).toBe('[REDACTED]');
      expect(redacted.nested.rawCiphertext).toBe('[ENCRYPTED_PII]');
    });

    it('redacts blind indices and ciphertext bundles from persistent audit logs', () => {
      const config = createMockConfig();
      const service = new FieldEncryptionService(config);

      const ciphertext = service.encryptField('19901234567890123');
      const bidx = service.blindIndex('19901234567890123', 'nid');

      const auditData = {
        actor: 'user_1',
        nidBidx: bidx,
        nidCiphertext: ciphertext,
        phone: '01712345678',
        nid: '19901234567890123',
      };

      const redacted = redactSensitiveAuditData(auditData);

      expect(redacted?.nidBidx).toBe('[REDACTED_SECRET]');
      expect(redacted?.nidCiphertext).toBe('[ENCRYPTED_PII]');
      expect(redacted?.nid).toBe('[REDACTED_NATIONAL_IDENTIFIER]');
      expect(redacted?.phone).toBe('01712****678'); // masked phone
    });
  });

  describe('6. PII Reveal Authorization & Auditing', () => {
    it('denies reveal without explicit pii.reveal permission (403 Forbidden)', async () => {
      const config = createMockConfig();
      const encryptionService = new FieldEncryptionService(config);
      const auditRecordSpy = vi.fn().mockResolvedValue({ id: 'audit_1' });
      const mockAuditService = { record: auditRecordSpy } as unknown as AuditService;
      const mockTenantDb = { runWithTenant: vi.fn() } as unknown as TenantDbService;

      const piiRevealService = new PiiRevealService(
        encryptionService,
        mockAuditService,
        mockTenantDb,
      );

      const ciphertext = encryptionService.encryptField('01712345678');

      await expect(
        piiRevealService.revealField({
          tenantId: '11111111-1111-1111-1111-111111111111',
          actorId: 'usr_teacher',
          actorRoles: ['TEACHER'],
          actorPermissions: ['students:read'], // missing pii.reveal
          resourceType: 'User',
          resourceId: 'usr_student',
          fieldName: 'phone',
          ciphertext,
        }),
      ).rejects.toThrowError(/explicit permission "pii.reveal" is required/);

      expect(auditRecordSpy).not.toHaveBeenCalled();
    });

    it('authorizes reveal with pii.reveal permission, logs audit entry without plaintext', async () => {
      const config = createMockConfig();
      const encryptionService = new FieldEncryptionService(config);
      const auditRecordSpy = vi.fn().mockResolvedValue({ id: 'audit_1' });
      const mockAuditService = { record: auditRecordSpy } as unknown as AuditService;

      const mockTx = {
        auditLog: { create: vi.fn() },
      } as unknown as Prisma.TransactionClient;

      const mockTenantDb = {
        runWithTenant: vi
          .fn()
          .mockImplementation(
            (_tenantId: string, cb: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
              cb(mockTx),
          ),
      } as unknown as TenantDbService;

      const piiRevealService = new PiiRevealService(
        encryptionService,
        mockAuditService,
        mockTenantDb,
      );

      const rawPhone = '01712345678';
      const ciphertext = encryptionService.encryptField(rawPhone);

      const revealed = await piiRevealService.revealField({
        tenantId: '11111111-1111-1111-1111-111111111111',
        actorId: 'usr_principal',
        actorRoles: ['PRINCIPAL'],
        actorPermissions: ['pii.reveal'],
        resourceType: 'User',
        resourceId: 'usr_student',
        fieldName: 'phone',
        ciphertext,
        reason: 'Verifying student emergency contact',
        ipAddress: '192.168.1.50',
      });

      expect(revealed).toBe(rawPhone);

      // Verify audit record was created
      expect(auditRecordSpy).toHaveBeenCalledTimes(1);
      const recordedEntry = auditRecordSpy.mock.calls[0]![1];

      expect(recordedEntry.action).toBe('PII_REVEALED');
      expect(recordedEntry.entityType).toBe('User');
      expect(recordedEntry.entityId).toBe('usr_student');
      expect(recordedEntry.userId).toBe('usr_principal');

      // CRITICAL: Plaintext MUST NEVER be in the audit entry payload
      const auditString = JSON.stringify(recordedEntry);
      expect(auditString).not.toContain(rawPhone);
      expect(recordedEntry.newValues.fieldName).toBe('phone');
      expect(recordedEntry.newValues.revealed).toBe(true);
    });

    it('authorizes reveal for SUPER_ADMIN role even without explicit role permission', async () => {
      const config = createMockConfig();
      const encryptionService = new FieldEncryptionService(config);
      const auditRecordSpy = vi.fn().mockResolvedValue({ id: 'audit_2' });
      const mockAuditService = { record: auditRecordSpy } as unknown as AuditService;
      const mockTenantDb = {
        runWithTenant: vi
          .fn()
          .mockImplementation(
            (_tenantId: string, cb: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
              cb({} as unknown as Prisma.TransactionClient),
          ),
      } as unknown as TenantDbService;

      const piiRevealService = new PiiRevealService(
        encryptionService,
        mockAuditService,
        mockTenantDb,
      );

      const rawNid = '19901234567890123';
      const ciphertext = encryptionService.encryptField(rawNid);

      const revealed = await piiRevealService.revealField({
        tenantId: '11111111-1111-1111-1111-111111111111',
        actorId: 'usr_superadmin',
        actorRoles: ['SUPER_ADMIN'],
        actorPermissions: [],
        resourceType: 'User',
        resourceId: 'usr_teacher_1',
        fieldName: 'nid',
        ciphertext,
      });

      expect(revealed).toBe(rawNid);
      expect(auditRecordSpy).toHaveBeenCalledTimes(1);
    });
  });
});
