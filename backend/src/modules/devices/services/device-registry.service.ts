import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  RegisterDeviceDto,
  RevokeDeviceDto,
  RotateDeviceSecretDto,
} from '../dto/register-device.dto.js';
import type { Device } from '@prisma/client';

export interface DeviceRegistrationResult {
  device: Omit<Device, 'credentialCipher'>;
  secret: string;
}

export interface SecretRotationResult {
  deviceId: string;
  secret: string;
  secretLastFour: string;
}

@Injectable()
export class DeviceRegistryService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Registers a new physical or virtual hardware device / bridge.
   * Generates a 256-bit cryptographically secure shared secret.
   * Returns the secret in plaintext ONCE; in DB it is encrypted with AES-256-GCM.
   */
  async registerDevice(
    tenantId: string,
    dto: RegisterDeviceDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DeviceRegistrationResult> {
    const rawSecret = crypto.randomBytes(32).toString('hex');
    const secretLastFour = rawSecret.slice(-4);
    const encryptedSecret = this.cipherService.encrypt(rawSecret);

    return this.tenantDb.run(tenantId, async (tx) => {
      const device = await tx.device.create({
        data: {
          tenantId,
          name: dto.name,
          deviceType: dto.deviceType,
          location: dto.location,
          ipAddress: dto.ipAddress ?? null,
          macAddress: dto.macAddress ?? null,
          serialNumber: dto.serialNumber ?? null,
          credentialCipher: encryptedSecret,
          secretLastFour,
          metadata: {},
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DEVICE_REGISTERED',
        entityType: 'DEVICE',
        entityId: device.id,
        newValues: {
          name: device.name,
          deviceType: device.deviceType,
          location: device.location,
          secretLastFour,
        },
      });

      const { credentialCipher: _omitted, ...safeDevice } = device;
      return {
        device: safeDevice,
        secret: rawSecret,
      };
    });
  }

  /**
   * Rotates credentials for a device, returning the new secret once.
   */
  async rotateSecret(
    tenantId: string,
    deviceId: string,
    dto: RotateDeviceSecretDto,
    principal: AuthenticatedPrincipal,
  ): Promise<SecretRotationResult> {
    const newSecret = crypto.randomBytes(32).toString('hex');
    const secretLastFour = newSecret.slice(-4);
    const encryptedSecret = this.cipherService.encrypt(newSecret);

    return this.tenantDb.run(tenantId, async (tx) => {
      const device = await tx.device.findFirst({
        where: { tenantId, id: deviceId },
      });

      if (!device) {
        throw new NotFoundException(`Device with ID ${deviceId} not found`);
      }

      if (device.status === 'REVOKED') {
        throw new BadRequestException('Cannot rotate credentials for a revoked device');
      }

      await tx.device.update({
        where: { tenantId_id: { tenantId, id: deviceId } },
        data: {
          credentialCipher: encryptedSecret,
          secretLastFour,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DEVICE_SECRET_ROTATED',
        entityType: 'DEVICE',
        entityId: deviceId,
        newValues: {
          reason: dto.reason,
          newSecretLastFour: secretLastFour,
        },
      });

      return {
        deviceId,
        secret: newSecret,
        secretLastFour,
      };
    });
  }

  /**
   * Immediately revokes a device's credentials and marks status as REVOKED.
   */
  async revokeDevice(
    tenantId: string,
    deviceId: string,
    dto: RevokeDeviceDto,
    principal: AuthenticatedPrincipal,
  ): Promise<Omit<Device, 'credentialCipher'>> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const device = await tx.device.findFirst({
        where: { tenantId, id: deviceId },
      });

      if (!device) {
        throw new NotFoundException(`Device with ID ${deviceId} not found`);
      }

      const updated = await tx.device.update({
        where: { tenantId_id: { tenantId, id: deviceId } },
        data: {
          status: 'REVOKED',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DEVICE_REVOKED',
        entityType: 'DEVICE',
        entityId: deviceId,
        newValues: {
          reason: dto.reason,
          status: 'REVOKED',
        },
      });

      const { credentialCipher: _omitted, ...safeDevice } = updated;
      return safeDevice;
    });
  }

  /**
   * Retrieves single device details safely.
   */
  async getDevice(tenantId: string, deviceId: string): Promise<Omit<Device, 'credentialCipher'>> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const device = await tx.device.findFirst({
        where: { tenantId, id: deviceId },
      });

      if (!device) {
        throw new NotFoundException(`Device with ID ${deviceId} not found`);
      }

      const { credentialCipher: _omitted, ...safeDevice } = device;
      return safeDevice;
    });
  }

  /**
   * Lists all devices for a tenant.
   */
  async listDevices(tenantId: string): Promise<Array<Omit<Device, 'credentialCipher'>>> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const devices = await tx.device.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
      });

      return devices.map((dev) => {
        const { credentialCipher: _omitted, ...safeDevice } = dev;
        return safeDevice;
      });
    });
  }
}
