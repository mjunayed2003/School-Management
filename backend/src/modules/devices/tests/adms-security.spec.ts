import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  DeviceAdmsService,
  parseAdmsLocalTimestamp,
  sanitizeAdmsField,
} from '../services/device-adms.service.js';
import type { Device, DeviceCommand } from '@prisma/client';

const TENANT_A_ID = '11111111-1111-4111-8111-111111111111';
const TENANT_B_ID = '22222222-2222-4222-8222-222222222222';
const DEVICE_A_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const DEVICE_A2_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ADMIN_USER_ID = '99999999-9999-4999-8999-999999999999';

function makeDevice(overrides: Partial<Device> = {}): Device {
  return {
    id: DEVICE_A_ID,
    tenantId: TENANT_A_ID,
    name: 'Main Gate MB20-VL',
    deviceType: 'FACE_RECOGNITION_TERMINAL',
    location: 'Main Gate',
    ipAddress: '192.168.0.50',
    macAddress: null,
    serialNumber: 'ZKADMS2026001',
    status: 'ACTIVE',
    credentialCipher: 'cipher',
    secretLastFour: '1234',
    lastSeenAt: null,
    lastSyncAt: null,
    firmwareVersion: null,
    metadata: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function createHarness(options?: {
  tenantsByHost?: Record<string, { id: string; slug: string; status: string } | null>;
  devices?: Device[];
  commands?: DeviceCommand[];
}) {
  const devices = options?.devices ?? [makeDevice()];
  const commands: DeviceCommand[] = options?.commands ?? [];
  const audits: Array<Record<string, unknown>> = [];
  let seq = 100;

  const tenantsByHost: Record<string, { id: string; slug: string; status: string } | null> =
    options?.tenantsByHost ?? {
      'school-a.softdhara.com': { id: TENANT_A_ID, slug: 'school-a', status: 'ACTIVE' },
      'school-b.softdhara.com': { id: TENANT_B_ID, slug: 'school-b', status: 'ACTIVE' },
      'suspended.softdhara.com': { id: TENANT_B_ID, slug: 'suspended', status: 'SUSPENDED' },
    };

  const tenantResolver = {
    resolvePublicBranding: vi.fn(async (host: string) => {
      const clean = host.split(':')[0]!.toLowerCase();
      if (!(clean in tenantsByHost)) {
        throw new Error('Host not allowed');
      }
      return tenantsByHost[clean] ?? null;
    }),
  };

  const tenantDb = {
    run: vi.fn(async (tenantId: string, fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        device: {
          findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
            return (
              devices.find((d) => {
                if (d.tenantId !== tenantId) return false;
                if (where.id && d.id !== where.id) return false;
                if (where.status && d.status !== where.status) return false;
                const snFilter = where.serialNumber as { equals?: string } | undefined;
                if (snFilter?.equals) {
                  return (d.serialNumber ?? '').toLowerCase() === snFilter.equals.toLowerCase();
                }
                return true;
              }) ?? null
            );
          }),
          findMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
            return devices.filter((d) => {
              if (d.tenantId !== tenantId) return false;
              if (where.status && d.status !== where.status) return false;
              if (where.serialNumber && (where.serialNumber as { not?: null }).not === null) {
                return d.serialNumber !== null;
              }
              return true;
            });
          }),
          update: vi.fn(
            async ({
              where,
              data,
            }: {
              where: { tenantId_id: { tenantId: string; id: string } };
              data: Partial<Device>;
            }) => {
              const target = devices.find(
                (d) => d.tenantId === where.tenantId_id.tenantId && d.id === where.tenantId_id.id,
              );
              if (target) Object.assign(target, data);
              return target;
            },
          ),
        },
        deviceCommand: {
          create: vi.fn(async ({ data }: { data: Partial<DeviceCommand> }) => {
            const cmd: DeviceCommand = {
              id: `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`,
              tenantId: data.tenantId!,
              deviceId: data.deviceId!,
              commandNumber: seq,
              commandType: data.commandType!,
              payloadText: data.payloadText!,
              targetPersonId: data.targetPersonId ?? null,
              status: data.status ?? 'PENDING',
              deviceReturnCode: null,
              attempts: 0,
              sentAt: null,
              executedAt: null,
              createdById: data.createdById ?? null,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            commands.push(cmd);
            return cmd;
          }),
          findMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
            return commands
              .filter((c) => {
                if (c.tenantId !== tenantId) return false;
                if (where.deviceId && c.deviceId !== where.deviceId) return false;
                if (where.status && c.status !== where.status) return false;
                return true;
              })
              .sort((a, b) => a.commandNumber - b.commandNumber);
          }),
          count: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
            return commands.filter(
              (c) =>
                c.tenantId === tenantId &&
                (!where.deviceId || c.deviceId === where.deviceId) &&
                (!where.status || c.status === where.status),
            ).length;
          }),
          updateMany: vi.fn(
            async ({
              where,
              data,
            }: {
              where: Record<string, unknown>;
              data: Record<string, unknown>;
            }) => {
              let count = 0;
              for (const c of commands) {
                if (c.tenantId !== tenantId) continue;
                if (where.deviceId && c.deviceId !== where.deviceId) continue;
                if (where.commandNumber && c.commandNumber !== where.commandNumber) continue;
                if (
                  where.id &&
                  typeof where.id === 'object' &&
                  'in' in (where.id as Record<string, unknown>) &&
                  !(where.id as { in: string[] }).in.includes(c.id)
                ) {
                  continue;
                }
                if (typeof where.status === 'string' && c.status !== where.status) continue;
                if (
                  where.status &&
                  typeof where.status === 'object' &&
                  'in' in (where.status as Record<string, unknown>) &&
                  !(where.status as { in: string[] }).in.includes(c.status)
                ) {
                  continue;
                }
                if (data.status) c.status = data.status as DeviceCommand['status'];
                if (data.sentAt) c.sentAt = data.sentAt as Date;
                if (data.executedAt) c.executedAt = data.executedAt as Date;
                if (typeof data.deviceReturnCode === 'number') {
                  c.deviceReturnCode = data.deviceReturnCode;
                }
                if (data.attempts && typeof data.attempts === 'object') {
                  c.attempts += 1;
                }
                count++;
              }
              return { count };
            },
          ),
        },
        devicePersonMapping: {
          findMany: vi.fn(async () => [
            { personId: '101', student: { nameEn: 'Rahim\r\nDATA DELETE' }, teacher: null },
            { personId: '102', student: null, teacher: { nameEn: 'Karim\tTeacher' } },
          ]),
        },
      };
      return fn(tx);
    }),
  };

  const ingestService = {
    ingestBatch: vi.fn(async (_tenantId: string, _device: Device, dto: { events: unknown[] }) => ({
      totalReceived: dto.events.length,
      processed: dto.events.length,
      skippedDuplicates: 0,
      anomaliesDetected: 0,
      attendanceRecorded: dto.events.length,
    })),
  };

  const auditService = {
    record: vi.fn(async (_tx: unknown, entry: Record<string, unknown>) => {
      audits.push(entry);
    }),
  };

  const service = new DeviceAdmsService(
    tenantDb as never,
    tenantResolver as never,
    ingestService as never,
    auditService as never,
  );

  return { service, devices, commands, audits, ingestService, tenantDb };
}

describe('ZKTeco ADMS / iClock Security & 2-Way Sync', () => {
  it('converts Asia/Dhaka wall-clock timestamps accurately to UTC ISO', () => {
    expect(parseAdmsLocalTimestamp('2026-12-28 16:15:03', 360)).toBe('2026-12-28T10:15:03.000Z');
    expect(parseAdmsLocalTimestamp('invalid-date', 360)).toBeNull();
    expect(parseAdmsLocalTimestamp('2026-13-40 99:99:99', 360)).toBeNull();
  });

  it('sanitizes control characters and newlines to prevent ADMS command injection', () => {
    const dirty = 'Rahim\r\nC:999:CLEAR DATA\tPri=14';
    const clean = sanitizeAdmsField(dirty, 40);
    expect(clean).not.toContain('\r');
    expect(clean).not.toContain('\n');
    expect(clean).not.toContain('\t');
    expect(clean).toBe('Rahim C:999:CLEAR DATA Pri=14');
  });

  it('returns non-biometric TransFlag=1000000000 and TimeZone=6 on handshake', async () => {
    const { service, devices } = createHarness();
    const res = await service.handleHandshake(
      'school-a.softdhara.com',
      'ZKADMS2026001',
      'Ver 2.4.1',
    );

    expect(res).toContain('GET OPTION FROM: ZKADMS2026001');
    expect(res).toContain('TransFlag=1000000000');
    expect(res).toContain('TimeZone=6');
    expect(res).toContain('Realtime=1');
    expect(devices[0]!.lastSeenAt).toBeInstanceOf(Date);
    expect(devices[0]!.firmwareVersion).toBe('Ver 2.4.1');
  });

  it('parses ATTLOG push and delegates to DeviceIngestService inside tenant boundary', async () => {
    const { service, ingestService } = createHarness();
    const body = [
      '4882270\t2026-12-28 08:30:05\t0\t1\t0\t0',
      '4882270\t2026-12-28 14:15:00\t1\t15\t0\t0',
    ].join('\r\n');

    const res = await service.handlePushData(
      'school-a.softdhara.com',
      'ZKADMS2026001',
      'ATTLOG',
      body,
    );

    expect(res).toBe('OK: 2');
    expect(ingestService.ingestBatch).toHaveBeenCalledTimes(1);
    const [tenantId, device, dto] = ingestService.ingestBatch.mock.calls[0]!;
    expect(tenantId).toBe(TENANT_A_ID);
    expect(device.id).toBe(DEVICE_A_ID);
    expect(dto.events).toEqual([
      {
        personId: '4882270',
        time: '2026-12-28T02:30:05.000Z',
        direction: 'IN',
        verifyMode: 'FINGERPRINT',
      },
      {
        personId: '4882270',
        time: '2026-12-28T08:15:00.000Z',
        direction: 'OUT',
        verifyMode: 'FACE',
      },
    ]);
  });

  it('NEGATIVE (Cross-Tenant): rejects Tenant A device SN when accessed under Tenant B host', async () => {
    const { service } = createHarness();
    await expect(
      service.handleHandshake('school-b.softdhara.com', 'ZKADMS2026001'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('NEGATIVE (Auth/Host/Revoked): rejects unknown SN, malicious host, suspended tenant, and revoked device', async () => {
    const { service } = createHarness({
      devices: [
        makeDevice({ serialNumber: 'ACTIVE001', status: 'ACTIVE' }),
        makeDevice({ id: DEVICE_A2_ID, serialNumber: 'REVOKED001', status: 'REVOKED' }),
      ],
    });

    await expect(service.handleHandshake('school-a.softdhara.com', 'UNKNOWN999')).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(service.handleHandshake('evil.attacker.com', 'ACTIVE001')).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(service.handleHandshake('suspended.softdhara.com', 'ACTIVE001')).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(service.handleHandshake('school-a.softdhara.com', 'REVOKED001')).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(
      service.handleHandshake('school-a.softdhara.com', "ACTIVE001' OR '1'='1"),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('NEGATIVE (Biometric Isolation): strictly rejects biometric tables and template payloads', async () => {
    const { service, ingestService } = createHarness();

    for (const forbiddenTable of ['BIODATA', 'FP', 'FINGERTMP', 'FACE', 'USERPIC', 'BIOPHOTO']) {
      await expect(
        service.handlePushData(
          'school-a.softdhara.com',
          'ZKADMS2026001',
          forbiddenTable,
          'PIN=101\tFID=0\tTMP=AAAA',
        ),
      ).rejects.toThrow(BadRequestException);
    }

    await expect(
      service.handlePushData(
        'school-a.softdhara.com',
        'ZKADMS2026001',
        'OPERLOG',
        'FP PIN=101\tFID=0\tTMP=BASE64DATA',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(ingestService.ingestBatch).not.toHaveBeenCalled();
  });

  it('NEGATIVE (DoS Cap): rejects ATTLOG push exceeding 500 events', async () => {
    const { service } = createHarness();
    const lines = Array.from({ length: 501 }, (_, i) => `${i + 1}\t2026-12-28 08:30:00\t0\t1`).join(
      '\n',
    );

    await expect(
      service.handlePushData('school-a.softdhara.com', 'ZKADMS2026001', 'ATTLOG', lines),
    ).rejects.toThrow(BadRequestException);
  });

  it('enqueues DELETE_USER across all active ADMS devices in tenant, delivers via getrequest, and records devicecmd ACK', async () => {
    const { service, commands, audits } = createHarness({
      devices: [
        makeDevice({ id: DEVICE_A_ID, serialNumber: 'SN-GATE-1', status: 'ACTIVE' }),
        makeDevice({ id: DEVICE_A2_ID, serialNumber: 'SN-GATE-2', status: 'ACTIVE' }),
        makeDevice({
          id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          serialNumber: null,
          status: 'ACTIVE',
        }),
      ],
    });

    const principal = {
      userId: ADMIN_USER_ID,
      tenantId: TENANT_A_ID,
      role: 'SCHOOL_ADMIN',
      permissions: ['device.manage'],
    };

    const queued = await service.enqueueDeleteUser(TENANT_A_ID, { personId: '4882270' }, principal);

    // Only the 2 devices with a registered serialNumber receive ADMS commands
    expect(queued.queuedCount).toBe(2);
    expect(audits).toHaveLength(1);
    expect(audits[0]!.action).toBe('ADMS_DELETE_USER_ENQUEUED');

    // Gate 1 pulls pending command
    const pullResp = await service.pullPendingCommands('school-a.softdhara.com', 'SN-GATE-1');
    const gate1Cmd = commands.find((c) => c.deviceId === DEVICE_A_ID)!;
    expect(pullResp).toBe(`C:${gate1Cmd.commandNumber}:DATA DELETE USERINFO PIN=4882270`);
    expect(gate1Cmd.status).toBe('SENT');
    expect(gate1Cmd.attempts).toBe(1);

    // Second pull returns OK since no more pending commands
    expect(await service.pullPendingCommands('school-a.softdhara.com', 'SN-GATE-1')).toBe('OK');

    // Device acknowledges execution with Return=0
    const ackResp = await service.acknowledgeCommands(
      'school-a.softdhara.com',
      'SN-GATE-1',
      `ID=${gate1Cmd.commandNumber}&Return=0&CMD=DATA`,
    );
    expect(ackResp).toBe('OK');
    expect(gate1Cmd.status).toBe('EXECUTED');
    expect(gate1Cmd.deviceReturnCode).toBe(0);
  });

  it('sanitizes names during bulk sync-all-mappings to prevent ADMS command injection', async () => {
    const { service, commands } = createHarness();
    const principal = {
      userId: ADMIN_USER_ID,
      tenantId: TENANT_A_ID,
      role: 'SCHOOL_ADMIN',
      permissions: ['device.manage'],
    };

    const result = await service.enqueueSyncAllMappingsToDevice(
      TENANT_A_ID,
      DEVICE_A_ID,
      principal,
    );

    expect(result.queuedCount).toBe(2);
    expect(commands[0]!.payloadText).toContain('PIN=101\tName=Rahim DATA DELETE\t');
    expect(commands[0]!.payloadText).not.toContain('\n');
    expect(commands[1]!.payloadText).toContain('PIN=102\tName=Karim Teacher\t');
  });
});
