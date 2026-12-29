import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Device, DeviceCommand } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { TenantResolverService } from '../../../core/tenancy/tenant-resolver.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { DeviceEventDirection } from '../devices.types.js';
import type {
  EnqueueDeleteUserCommandDto,
  EnqueueSyncUserCommandDto,
  ListDeviceCommandsQueryDto,
} from '../dto/adms-command.dto.js';
import type { DeviceEventItemDto } from '../dto/ingest-events.dto.js';
import { DeviceIngestService } from './device-ingest.service.js';

const SERIAL_NUMBER_REGEX = /^[A-Za-z0-9_-]{3,100}$/;
const PIN_REGEX = /^[A-Za-z0-9_-]{1,24}$/;
const MAX_ADMS_EVENTS_PER_PUSH = 500;
const MAX_ADMS_COMMANDS_PER_PULL = 10;
const MAX_BULK_SYNC_MAPPINGS = 500;
const DHAKA_TIMEZONE_OFFSET_MINUTES = 360;

const FORBIDDEN_ADMS_TABLES = new Set([
  'BIODATA',
  'FP',
  'FINGERTMP',
  'FACE',
  'FACETMP',
  'BIOPHOTO',
  'ATTPHOTO',
  'USERPIC',
]);

const FORBIDDEN_BODY_PATTERNS = [
  /(?:^|[\r\n\t &])BIODATA\b/i,
  /(?:^|[\r\n\t &])FINGERTMP\b/i,
  /(?:^|[\r\n\t &])FACETMP\b/i,
  /(?:^|[\r\n\t &])TMP=/i,
  /(?:^|[\r\n\t &])FP\s+PIN=/i,
  /(?:^|[\r\n\t &])FACE\s+PIN=/i,
  /(?:^|[\r\n\t &])MINUTIAE\b/i,
];

export interface ResolvedAdmsDevice {
  tenantId: string;
  tenantSlug: string;
  device: Device;
}

export interface ParsedAdmsCommandAck {
  commandNumber: number;
  returnCode: number;
}

/**
 * Strips control characters, tabs, and newlines so user-controlled fields
 * can never inject additional ZKTeco ADMS commands or parameters.
 */
export function sanitizeAdmsField(value: string, maxLen = 40): string {
  return Array.from(value, (ch) => {
    const code = ch.charCodeAt(0);
    return code < 0x20 || code === 0x7f ? ' ' : ch;
  })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Parses a ZKTeco local timestamp string ("YYYY-MM-DD HH:MM:SS") into a UTC ISO string,
 * interpreting the wall clock in the terminal's local timezone (defaults to Asia/Dhaka UTC+6).
 */
export function parseAdmsLocalTimestamp(
  raw: string,
  timezoneOffsetMinutes = DHAKA_TIMEZONE_OFFSET_MINUTES,
): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(raw.trim());
  if (!match) {
    return null;
  }

  const year = Number.parseInt(match[1]!, 10);
  const month = Number.parseInt(match[2]!, 10);
  const day = Number.parseInt(match[3]!, 10);
  const hour = Number.parseInt(match[4]!, 10);
  const minute = Number.parseInt(match[5]!, 10);
  const second = Number.parseInt(match[6]!, 10);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  const utcMs =
    Date.UTC(year, month - 1, day, hour, minute, second) - timezoneOffsetMinutes * 60_000;
  const date = new Date(utcMs);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function mapAdmsPunchStatus(rawStatus?: string): DeviceEventDirection {
  const code = Number.parseInt(rawStatus ?? '0', 10);
  if (code === 0 || code === 4) return DeviceEventDirection.IN;
  if (code === 1 || code === 5) return DeviceEventDirection.OUT;
  if (code === 2 || code === 3) return DeviceEventDirection.BOTH;
  return DeviceEventDirection.UNKNOWN;
}

function mapAdmsVerifyMode(rawVerify?: string): string {
  const code = Number.parseInt(rawVerify ?? '1', 10);
  switch (code) {
    case 0:
    case 3:
      return 'PASSWORD';
    case 1:
      return 'FINGERPRINT';
    case 2:
    case 4:
      return 'CARD';
    case 15:
      return 'FACE';
    default:
      return 'OTHER';
  }
}

@Injectable()
export class DeviceAdmsService {
  private readonly logger = new Logger(DeviceAdmsService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(TenantResolverService)
    private readonly tenantResolver: TenantResolverService,
    @Inject(DeviceIngestService)
    private readonly ingestService: DeviceIngestService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Resolves tenant strictly from the validated Host subdomain and looks up an ACTIVE
   * device by Serial Number inside that tenant's PostgreSQL RLS boundary.
   * Never leaks whether a Serial Number belongs to another tenant.
   */
  async resolveActiveAdmsDevice(
    hostHeader: string | undefined,
    rawSerialNumber: string | undefined,
  ): Promise<ResolvedAdmsDevice> {
    const sn = rawSerialNumber?.trim() ?? '';
    if (!sn || !SERIAL_NUMBER_REGEX.test(sn)) {
      throw new UnauthorizedException('Unauthorized ADMS device');
    }

    if (!hostHeader?.trim()) {
      throw new UnauthorizedException('Unauthorized ADMS device');
    }

    let tenant: { id: string; slug: string; status: string } | null = null;
    try {
      tenant = await this.tenantResolver.resolvePublicBranding(hostHeader);
    } catch {
      throw new UnauthorizedException('Unauthorized ADMS device');
    }

    if (!tenant || tenant.status !== 'ACTIVE') {
      throw new UnauthorizedException('Unauthorized ADMS device');
    }

    const device = await this.tenantDb.run(tenant.id, async (tx) => {
      return tx.device.findFirst({
        where: {
          tenantId: tenant.id,
          serialNumber: { equals: sn, mode: 'insensitive' },
        },
      });
    });

    if (!device || device.status !== 'ACTIVE') {
      throw new UnauthorizedException('Unauthorized ADMS device');
    }

    return {
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      device,
    };
  }

  /**
   * Rejects any payload containing biometric templates or raw biometric markers.
   */
  assertNoBiometricPayload(rawTable: string | undefined, rawBody: string): void {
    const normalizedTable = (rawTable ?? '').trim().toUpperCase();
    if (FORBIDDEN_ADMS_TABLES.has(normalizedTable)) {
      throw new BadRequestException(
        'Biometric template uploads are strictly prohibited by cloud privacy policy',
      );
    }

    for (const pattern of FORBIDDEN_BODY_PATTERNS) {
      if (pattern.test(rawBody)) {
        throw new BadRequestException(
          'Biometric template payload detected and rejected by cloud privacy policy',
        );
      }
    }
  }

  /**
   * Parses ZKTeco ADMS tab-separated ATTLOG lines into validated DeviceEventItemDto items.
   */
  parseAttlogBody(
    rawBody: string,
    timezoneOffsetMinutes = DHAKA_TIMEZONE_OFFSET_MINUTES,
  ): DeviceEventItemDto[] {
    this.assertNoBiometricPayload('ATTLOG', rawBody);

    const lines = rawBody
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length > MAX_ADMS_EVENTS_PER_PUSH) {
      throw new BadRequestException(
        `ADMS ATTLOG batch exceeds maximum allowed limit (${MAX_ADMS_EVENTS_PER_PUSH})`,
      );
    }

    const events: DeviceEventItemDto[] = [];
    for (const line of lines) {
      const parts = line.split('\t');
      if (parts.length < 2) {
        continue;
      }

      const pin = parts[0]?.trim() ?? '';
      const rawTimestamp = parts[1]?.trim() ?? '';
      if (!pin || !PIN_REGEX.test(pin)) {
        continue;
      }

      const isoTime = parseAdmsLocalTimestamp(rawTimestamp, timezoneOffsetMinutes);
      if (!isoTime) {
        continue;
      }

      events.push({
        personId: pin,
        time: isoTime,
        direction: mapAdmsPunchStatus(parts[2]),
        verifyMode: mapAdmsVerifyMode(parts[3]),
      });
    }

    return events;
  }

  /**
   * Parses ZKTeco ADMS device command acknowledgement lines (`ID=12&Return=0&CMD=DATA`).
   */
  parseDeviceCommandAcks(rawBody: string): ParsedAdmsCommandAck[] {
    const acks: ParsedAdmsCommandAck[] = [];
    const lines = rawBody
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const params = new URLSearchParams(line);
      const idRaw = params.get('ID');
      const returnRaw = params.get('Return');
      if (!idRaw || returnRaw === null) continue;

      const commandNumber = Number.parseInt(idRaw, 10);
      const returnCode = Number.parseInt(returnRaw, 10);
      if (!Number.isInteger(commandNumber) || commandNumber <= 0 || !Number.isInteger(returnCode)) {
        continue;
      }

      acks.push({ commandNumber, returnCode });
    }

    return acks;
  }

  /**
   * Handles GET /iclock/cdata device handshake and returns strict non-biometric Push options.
   */
  async handleHandshake(
    hostHeader: string | undefined,
    rawSn: string | undefined,
    firmwareVersion?: string,
  ): Promise<string> {
    const { tenantId, device } = await this.resolveActiveAdmsDevice(hostHeader, rawSn);
    const safeFirmware = firmwareVersion ? sanitizeAdmsField(firmwareVersion, 50) : undefined;

    await this.tenantDb.run(tenantId, async (tx) => {
      await tx.device.update({
        where: { tenantId_id: { tenantId, id: device.id } },
        data: {
          lastSeenAt: new Date(),
          ...(safeFirmware ? { firmwareVersion: safeFirmware } : {}),
        },
      });
    });

    const sn = device.serialNumber ?? rawSn!.trim();
    // TransFlag=1000000000 enables ATTLOG only (disables FP/Face/BioPhoto upload to cloud)
    return [
      `GET OPTION FROM: ${sn}`,
      'ATTLOGStamp=0',
      'OPERLOGStamp=9999',
      'ATTPHOTOStamp=None',
      'ErrorDelay=30',
      'Delay=10',
      'TransTimes=00:00;14:05',
      'TransInterval=1',
      'TransFlag=1000000000',
      'TimeZone=6',
      'Realtime=1',
      'Encrypt=0',
      '',
    ].join('\r\n');
  }

  /**
   * Handles POST /iclock/cdata data push (strictly ATTLOG + non-biometric OPTIONS/OPERLOG).
   */
  async handlePushData(
    hostHeader: string | undefined,
    rawSn: string | undefined,
    rawTable: string | undefined,
    rawBody: string,
  ): Promise<string> {
    this.assertNoBiometricPayload(rawTable, rawBody);

    const normalizedTable = (rawTable ?? '').trim().toUpperCase();
    if (
      normalizedTable !== 'ATTLOG' &&
      normalizedTable !== 'OPERLOG' &&
      normalizedTable !== 'OPTIONS'
    ) {
      throw new BadRequestException('Unsupported ADMS push table');
    }

    const { tenantId, device } = await this.resolveActiveAdmsDevice(hostHeader, rawSn);

    await this.tenantDb.run(tenantId, async (tx) => {
      await tx.device.update({
        where: { tenantId_id: { tenantId, id: device.id } },
        data: { lastSeenAt: new Date() },
      });
    });

    if (normalizedTable !== 'ATTLOG') {
      return 'OK: 0';
    }

    const events = this.parseAttlogBody(rawBody);
    if (events.length === 0) {
      return 'OK: 0';
    }

    const result = await this.ingestService.ingestBatch(tenantId, device, { events });
    const accepted = result.processed + result.skippedDuplicates;
    return `OK: ${accepted}`;
  }

  /**
   * Handles GET /iclock/getrequest — delivers queued PENDING commands to the authenticated terminal.
   */
  async pullPendingCommands(
    hostHeader: string | undefined,
    rawSn: string | undefined,
  ): Promise<string> {
    const { tenantId, device } = await this.resolveActiveAdmsDevice(hostHeader, rawSn);

    const commands = await this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      await tx.device.update({
        where: { tenantId_id: { tenantId, id: device.id } },
        data: { lastSeenAt: now },
      });

      const pending = await tx.deviceCommand.findMany({
        where: {
          tenantId,
          deviceId: device.id,
          status: 'PENDING',
        },
        orderBy: { commandNumber: 'asc' },
        take: MAX_ADMS_COMMANDS_PER_PULL,
      });

      if (pending.length === 0) {
        return [];
      }

      await tx.deviceCommand.updateMany({
        where: {
          tenantId,
          deviceId: device.id,
          id: { in: pending.map((c) => c.id) },
          status: 'PENDING',
        },
        data: {
          status: 'SENT',
          sentAt: now,
          attempts: { increment: 1 },
        },
      });

      return pending;
    });

    if (commands.length === 0) {
      return 'OK';
    }

    return commands.map((cmd) => `C:${cmd.commandNumber}:${cmd.payloadText}`).join('\r\n');
  }

  /**
   * Handles POST /iclock/devicecmd — records terminal execution acknowledgement for sent commands.
   */
  async acknowledgeCommands(
    hostHeader: string | undefined,
    rawSn: string | undefined,
    rawBody: string,
  ): Promise<string> {
    const { tenantId, device } = await this.resolveActiveAdmsDevice(hostHeader, rawSn);
    const acks = this.parseDeviceCommandAcks(rawBody);

    await this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      await tx.device.update({
        where: { tenantId_id: { tenantId, id: device.id } },
        data: { lastSeenAt: now },
      });

      for (const ack of acks) {
        await tx.deviceCommand.updateMany({
          where: {
            tenantId,
            deviceId: device.id,
            commandNumber: ack.commandNumber,
            status: { in: ['PENDING', 'SENT'] },
          },
          data: {
            status: ack.returnCode === 0 ? 'EXECUTED' : 'FAILED',
            deviceReturnCode: ack.returnCode,
            executedAt: now,
          },
        });
      }
    });

    return 'OK';
  }

  // ============================================================================
  // Authenticated Staff / Admin Command Queue Operations
  // ============================================================================

  /**
   * Enqueues DATA UPDATE USERINFO to one ADMS device or all ACTIVE ADMS devices in the tenant.
   */
  async enqueueSyncUser(
    tenantId: string,
    dto: EnqueueSyncUserCommandDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ queuedCount: number; commands: DeviceCommand[] }> {
    const safeName = sanitizeAdmsField(dto.displayName, 40);
    if (!safeName) {
      throw new BadRequestException('displayName cannot be empty after sanitization');
    }

    const cardPart = dto.cardNumber ? dto.cardNumber.trim() : '';
    const payloadText = `DATA UPDATE USERINFO PIN=${dto.personId}\tName=${safeName}\tPri=0\tPasswd=\tCard=${cardPart}\tGrp=1\tTZ=0000000100000000`;

    return this.tenantDb.run(tenantId, async (tx) => {
      const targetDevices = await this.resolveTargetAdmsDevicesTx(tx, tenantId, dto.deviceId);
      const created: DeviceCommand[] = [];

      for (const dev of targetDevices) {
        const cmd = await tx.deviceCommand.create({
          data: {
            tenantId,
            deviceId: dev.id,
            commandType: 'UPSERT_USER',
            payloadText,
            targetPersonId: dto.personId,
            status: 'PENDING',
            createdById: principal.userId,
          },
        });
        created.push(cmd);
      }

      if (created.length > 0) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'ADMS_SYNC_USER_ENQUEUED',
          entityType: 'DEVICE_COMMAND',
          entityId: created[0]!.id,
          newValues: {
            personId: dto.personId,
            deviceCount: created.length,
            hasCardNumber: Boolean(cardPart),
          },
        });
      }

      return { queuedCount: created.length, commands: created };
    });
  }

  /**
   * Enqueues DATA DELETE USERINFO to one ADMS device or all ACTIVE ADMS devices in the tenant.
   */
  async enqueueDeleteUser(
    tenantId: string,
    dto: EnqueueDeleteUserCommandDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ queuedCount: number; commands: DeviceCommand[] }> {
    const payloadText = `DATA DELETE USERINFO PIN=${dto.personId}`;

    return this.tenantDb.run(tenantId, async (tx) => {
      const targetDevices = await this.resolveTargetAdmsDevicesTx(tx, tenantId, dto.deviceId);
      const created: DeviceCommand[] = [];

      for (const dev of targetDevices) {
        const cmd = await tx.deviceCommand.create({
          data: {
            tenantId,
            deviceId: dev.id,
            commandType: 'DELETE_USER',
            payloadText,
            targetPersonId: dto.personId,
            status: 'PENDING',
            createdById: principal.userId,
          },
        });
        created.push(cmd);
      }

      if (created.length > 0) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'ADMS_DELETE_USER_ENQUEUED',
          entityType: 'DEVICE_COMMAND',
          entityId: created[0]!.id,
          newValues: {
            personId: dto.personId,
            deviceCount: created.length,
          },
        });
      }

      return { queuedCount: created.length, commands: created };
    });
  }

  /**
   * Enqueues DATA UPDATE USERINFO for all mapped students/teachers in the tenant onto a specific ADMS device.
   */
  async enqueueSyncAllMappingsToDevice(
    tenantId: string,
    deviceId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ queuedCount: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const device = await tx.device.findFirst({
        where: { tenantId, id: deviceId, status: 'ACTIVE' },
      });

      if (!device) {
        throw new NotFoundException(`Active device ${deviceId} not found`);
      }

      if (!device.serialNumber) {
        throw new BadRequestException(
          'Device must have a registered Serial Number for ADMS remote sync',
        );
      }

      const mappings = await tx.devicePersonMapping.findMany({
        where: { tenantId },
        include: {
          student: { select: { nameEn: true } },
          teacher: { select: { nameEn: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: MAX_BULK_SYNC_MAPPINGS,
      });

      let queuedCount = 0;
      for (const m of mappings) {
        if (!PIN_REGEX.test(m.personId)) continue;
        const rawName = m.student?.nameEn || m.teacher?.nameEn || `User ${m.personId}`;
        const safeName = sanitizeAdmsField(rawName, 40) || `User ${m.personId}`;
        const payloadText = `DATA UPDATE USERINFO PIN=${m.personId}\tName=${safeName}\tPri=0\tPasswd=\tCard=\tGrp=1\tTZ=0000000100000000`;

        await tx.deviceCommand.create({
          data: {
            tenantId,
            deviceId: device.id,
            commandType: 'UPSERT_USER',
            payloadText,
            targetPersonId: m.personId,
            status: 'PENDING',
            createdById: principal.userId,
          },
        });
        queuedCount++;
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADMS_BULK_SYNC_ENQUEUED',
        entityType: 'DEVICE',
        entityId: device.id,
        newValues: { queuedCount },
      });

      return { queuedCount };
    });
  }

  /**
   * Lists queued/sent/executed ADMS commands for the tenant (paginated, max 100).
   */
  async listCommands(
    tenantId: string,
    query?: ListDeviceCommandsQueryDto,
  ): Promise<{ data: DeviceCommand[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query?.deviceId) where.deviceId = query.deviceId;
      if (query?.status) where.status = query.status;

      const [data, total] = await Promise.all([
        tx.deviceCommand.findMany({
          where,
          include: {
            device: { select: { id: true, name: true, serialNumber: true, location: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.deviceCommand.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }

  private async resolveTargetAdmsDevicesTx(
    tx: Parameters<Parameters<TenantDbService['run']>[1]>[0],
    tenantId: string,
    deviceId?: string,
  ): Promise<Device[]> {
    if (deviceId) {
      const device = await tx.device.findFirst({
        where: { tenantId, id: deviceId, status: 'ACTIVE' },
      });
      if (!device) {
        throw new NotFoundException(`Active device ${deviceId} not found`);
      }
      if (!device.serialNumber) {
        throw new BadRequestException(
          'Selected device does not have a Serial Number configured for ADMS sync',
        );
      }
      return [device];
    }

    return tx.device.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        serialNumber: { not: null },
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
  }
}
