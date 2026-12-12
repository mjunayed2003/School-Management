import { describe, it, expect, vi } from 'vitest';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DevicePermissionGuard } from '../guards/device-permission.guard.js';
import { DeviceRegistryService } from '../services/device-registry.service.js';
import { DeviceCardService } from '../services/device-card.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { CipherService } from '../../../core/security/cipher.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Devices Pagination, Replacement Card & RBAC Security Tests', () => {
  const tenantId = '11111111-1111-1111-1111-111111111111';
  const principal: AuthenticatedPrincipal = {
    userId: 'user-admin-1',
    tenantId,
    role: 'ADMIN',
    permissions: ['device.manage'],
  };

  it('caps listDevices limit at 100 and omits credentialCipher from responses', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'dev-1',
        tenantId,
        name: 'Main Gate ZKTeco',
        deviceType: 'BIOMETRIC',
        location: 'Main Gate',
        status: 'ACTIVE',
        secretLastFour: 'abcd',
        credentialCipher: 'TOP_SECRET_ENCRYPTED_VALUE',
      },
    ]);
    const count = vi.fn().mockResolvedValue(1);
    const tenantDb = {
      run: vi.fn((_t, fn) => fn({ device: { findMany, count } })),
    } as unknown as TenantDbService;

    const svc = new DeviceRegistryService(tenantDb, {} as CipherService, {} as AuditService);

    const res = await svc.listDevices(tenantId, { page: 1, limit: 999, q: 'Gate' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 100,
        skip: 0,
      }),
    );
    expect(res.total).toBe(1);
    expect(res.limit).toBe(100);
    expect('credentialCipher' in res.data[0]!).toBe(false);
  });

  it('includes student & teacher relations in listCards and replaces lost cards atomically', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const findFirst = vi
      .fn()
      .mockResolvedValueOnce({
        id: 'card-1',
        tenantId,
        targetType: 'STUDENT',
        studentId: 'stu-1',
        teacherId: null,
        cardLastFour: '1111',
        status: 'ACTIVE',
      })
      .mockResolvedValueOnce(null); // no collision for replacement hash

    const update = vi.fn().mockResolvedValue({
      id: 'card-1',
      status: 'LOST',
      cardLastFour: '1111',
    });
    const create = vi.fn().mockResolvedValue({
      id: 'card-2',
      targetType: 'STUDENT',
      studentId: 'stu-1',
      cardLastFour: '9999',
      status: 'ACTIVE',
    });

    const tenantDb = {
      run: vi.fn((_t, fn) =>
        fn({
          deviceCardEnrollment: { findMany, count, findFirst, update, create },
        }),
      ),
    } as unknown as TenantDbService;

    const audit = { record: vi.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    const config = {
      get: vi.fn().mockReturnValue({ unwrap: () => '0123456789abcdef0123456789abcdef' }),
    } as unknown as ConfigService;

    const cardSvc = new DeviceCardService(tenantDb, config, audit);

    await cardSvc.listCards(tenantId, { q: 'Ayaan', limit: 25 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          student: { select: { id: true, nameEn: true, nameBn: true, studentCode: true } },
          teacher: { select: { id: true, nameEn: true, nameBn: true, designation: true } },
        },
        take: 25,
      }),
    );

    const lostResult = await cardSvc.reportLostCard(
      tenantId,
      'card-1',
      { reason: 'Lost near gate', replacementRawCardUid: 'AABBCC9999' },
      principal,
    );

    expect(lostResult.status).toBe('LOST');
    expect(lostResult.replacementCard?.cardLastFour).toBe('9999');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          cardLastFour: '9999',
          studentId: 'stu-1',
          status: 'ACTIVE',
        }),
      }),
    );
  });

  it('denies TEACHER escalation on device endpoints unless explicitly permitted', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue('device.manage'),
    } as unknown as Reflector;
    const guard = new DevicePermissionGuard(reflector);

    const makeCtx = (p?: Partial<AuthenticatedPrincipal>) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({ user: p }),
        }),
      }) as unknown as ExecutionContext;

    expect(guard.canActivate(makeCtx(principal))).toBe(true);

    // TEACHER with generic attendance.manage must STILL be blocked from hardware secret management
    expect(() =>
      guard.canActivate(
        makeCtx({
          userId: 'teacher-1',
          tenantId,
          role: 'TEACHER',
          permissions: ['attendance.manage'],
        }),
      ),
    ).toThrow(ForbiddenException);

    // TEACHER without device.read must be blocked from reading device config too
    (reflector.getAllAndOverride as ReturnType<typeof vi.fn>).mockReturnValue('device.read');
    expect(() =>
      guard.canActivate(
        makeCtx({
          userId: 'teacher-1',
          tenantId,
          role: 'TEACHER',
          permissions: [],
        }),
      ),
    ).toThrow(ForbiddenException);
  });
});
