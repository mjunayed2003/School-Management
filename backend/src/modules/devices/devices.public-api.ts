import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import type { DeviceAnomalyStatus } from './devices.types.js';

export interface DevicesPublicService {
  getDeviceStatus(
    tenantId: string,
    deviceId: string,
  ): Promise<{ id: string; name: string; status: string; lastSeenAt: Date | null } | null>;

  listActiveDevices(
    tenantId: string,
  ): Promise<Array<{ id: string; name: string; deviceType: string; location: string }>>;

  countPendingAnomalies(tenantId: string): Promise<number>;
}

@Injectable()
export class DevicesPublicServiceImpl implements DevicesPublicService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async getDeviceStatus(
    tenantId: string,
    deviceId: string,
  ): Promise<{ id: string; name: string; status: string; lastSeenAt: Date | null } | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const dev = await tx.device.findFirst({
        where: { tenantId, id: deviceId },
        select: { id: true, name: true, status: true, lastSeenAt: true },
      });
      return dev;
    });
  }

  async listActiveDevices(
    tenantId: string,
  ): Promise<Array<{ id: string; name: string; deviceType: string; location: string }>> {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.device.findMany({
        where: { tenantId, status: 'ACTIVE' },
        select: { id: true, name: true, deviceType: true, location: true },
        orderBy: { name: 'asc' },
      });
    });
  }

  async countPendingAnomalies(tenantId: string): Promise<number> {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.deviceEventAnomaly.count({
        where: { tenantId, status: 'PENDING_REVIEW' as DeviceAnomalyStatus },
      });
    });
  }
}
