import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DecryptionAuthenticationError,
  FieldEncryptionService,
} from '../../../core/security/field-encryption/field-encryption.service.js';
import { TeachersService } from '../teachers.service.js';

const principal = { userId: 'u-principal', tenantId: 't-1', role: 'PRINCIPAL' };

function createFieldEncryption(): FieldEncryptionService {
  const keyHex = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const bidxHex = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
  const mockConfig = {
    get: (key: string) => {
      if (key === 'encryptionKey') return { unwrap: () => keyHex };
      if (key === 'encryptionCurrentVersion') return 'v1';
      if (key === 'blindIndexKey') return { unwrap: () => bidxHex };
      return undefined;
    },
  };
  return new FieldEncryptionService(mockConfig as never);
}

describe('TeachersService — Field Encryption Auto-Sync & Self-Heal', () => {
  const tenantId = '11111111-1111-4111-8111-111111111111';
  let fieldEncryption: FieldEncryptionService;

  beforeEach(() => {
    fieldEncryption = createFieldEncryption();
  });

  it('encrypts plaintext user.phone when auto-syncing a TEACHER user into teachers table', async () => {
    const createdPayloads: Array<Record<string, unknown>> = [];
    const now = new Date();

    const tx = {
      user: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'u-teacher-1',
            fullName: 'Rokeya Sultana',
            email: 'teacher@demo.softdhara.com',
            phone: '+8801900000002', // plaintext from demo seed
            phoneBidx: null,
          },
        ]),
      },
      teacher: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce([]) // existingLinked
          .mockResolvedValueOnce([
            {
              id: 't-1',
              tenantId,
              userId: 'u-teacher-1',
              nameBn: 'Rokeya Sultana',
              nameEn: 'Rokeya Sultana',
              designation: 'Assistant Teacher',
              subjects: [],
              qualification: 'N/A',
              joiningDate: now,
              phone: fieldEncryption.encryptField('+8801900000002'),
              phoneBidx: fieldEncryption.blindIndex('+8801900000002', 'phone'),
              email: 'teacher@demo.softdhara.com',
              status: 'ACTIVE',
              createdAt: now,
              updatedAt: now,
              deletedAt: null,
            },
          ]),
        create: vi.fn().mockImplementation(async ({ data }) => {
          createdPayloads.push(data);
          return data;
        }),
        count: vi.fn().mockResolvedValue(1),
        update: vi.fn(),
      },
    };

    const tenantDb = {
      run: vi
        .fn()
        .mockImplementation(async (_tid: string, fn: (t: typeof tx) => unknown) => fn(tx)),
    };

    const accessService = { getQueryScope: vi.fn().mockResolvedValue({}) };

    const service = new TeachersService(
      tenantDb as never,
      fieldEncryption,
      {} as never,
      accessService as never,
      {} as never,
    );

    const result = await service.listTeachers(tenantId, { page: 1, limit: 20 }, principal);

    expect(createdPayloads).toHaveLength(1);
    const savedPhone = String(createdPayloads[0]?.phone ?? '');
    expect(savedPhone).not.toBe('+8801900000002');
    expect(() => fieldEncryption.parseBundle(savedPhone)).not.toThrow();
    expect(fieldEncryption.decryptField(savedPhone)).toBe('+8801900000002');
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.phone).toContain('***');
  });

  it('heals an existing plaintext phone row in-place and returns masked profile', async () => {
    const now = new Date();
    const record = {
      id: 't-legacy-1',
      tenantId,
      userId: 'u-1',
      nameBn: 'Rokeya Sultana',
      nameEn: 'Rokeya Sultana',
      designation: 'Assistant Teacher',
      subjects: [],
      qualification: 'N/A',
      joiningDate: now,
      phone: '+8801900000002',
      phoneBidx: 'legacy-bidx',
      email: 'teacher@demo.softdhara.com',
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const tx = {
      user: { findMany: vi.fn().mockResolvedValue([]) },
      teacher: {
        findMany: vi.fn().mockResolvedValue([record]),
        count: vi.fn().mockResolvedValue(1),
        update: vi.fn().mockResolvedValue(record),
      },
    };

    const tenantDb = {
      run: vi
        .fn()
        .mockImplementation(async (_tid: string, fn: (t: typeof tx) => unknown) => fn(tx)),
    };

    const accessService = { getQueryScope: vi.fn().mockResolvedValue({}) };

    const service = new TeachersService(
      tenantDb as never,
      fieldEncryption,
      {} as never,
      accessService as never,
      {} as never,
    );

    const result = await service.listTeachers(tenantId, { page: 1, limit: 20 }, principal);

    expect(tx.teacher.update).toHaveBeenCalledTimes(1);
    const updateCall = tx.teacher.update.mock.calls[0]?.[0];
    expect(fieldEncryption.decryptField(updateCall.data.phone)).toBe('+8801900000002');
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.phone).toContain('***');
  });

  it('NEGATIVE SECURITY: still fails closed on tampered ciphertext bundles', async () => {
    const now = new Date();
    const validBundle = fieldEncryption.encryptField('+8801900000002');
    const [ver, iv, tag, cipher] = validBundle.split(':');
    const tamperedTag = tag!.replace(/^./, tag![0] === 'a' ? 'b' : 'a');
    const tamperedBundle = `${ver}:${iv}:${tamperedTag}:${cipher}`;

    const tx = {
      user: { findMany: vi.fn().mockResolvedValue([]) },
      teacher: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 't-tampered',
            tenantId,
            userId: 'u-1',
            nameBn: 'Tampered',
            nameEn: 'Tampered',
            designation: 'Teacher',
            subjects: [],
            qualification: 'N/A',
            joiningDate: now,
            phone: tamperedBundle,
            phoneBidx: 'bidx',
            email: null,
            status: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
          },
        ]),
        count: vi.fn().mockResolvedValue(1),
        update: vi.fn(),
      },
    };

    const tenantDb = {
      run: vi
        .fn()
        .mockImplementation(async (_tid: string, fn: (t: typeof tx) => unknown) => fn(tx)),
    };

    const accessService = { getQueryScope: vi.fn().mockResolvedValue({}) };

    const service = new TeachersService(
      tenantDb as never,
      fieldEncryption,
      {} as never,
      accessService as never,
      {} as never,
    );

    await expect(service.listTeachers(tenantId, { page: 1, limit: 20 }, principal)).rejects.toThrow(
      DecryptionAuthenticationError,
    );
    expect(tx.teacher.update).not.toHaveBeenCalled();
  });
});
