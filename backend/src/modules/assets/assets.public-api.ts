import { Injectable, Inject } from '@nestjs/common';
import { AssetRegistryService } from './services/asset-registry.service.js';
import { FacilityBookingService } from './services/facility-booking.service.js';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type { CreateRoomBookingDto } from './dto/booking.dto.js';
import type { AssetDetail, RoomBookingDetail } from './assets.types.js';
import { RoomBookingStatus } from '@prisma/client';

@Injectable()
export class AssetsPublicService {
  constructor(
    @Inject(AssetRegistryService)
    private readonly assetRegistry: AssetRegistryService,
    @Inject(FacilityBookingService)
    private readonly bookingService: FacilityBookingService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async getAssetByTag(tenantId: string, assetTag: string): Promise<AssetDetail | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const asset = await tx.asset.findFirst({
        where: { tenantId, assetTag },
        include: { category: true, locationRoom: true, documents: true },
      });
      return asset ? this.assetRegistry['mapAsset'](asset) : null;
    });
  }

  async isRoomAvailable(
    tenantId: string,
    roomId: string,
    startTime: Date,
    endTime: Date,
  ): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const conflict = await tx.facilityRoomBooking.findFirst({
        where: {
          tenantId,
          roomId,
          status: { in: [RoomBookingStatus.PENDING, RoomBookingStatus.APPROVED] },
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
      });
      return !conflict;
    });
  }

  async bookRoom(
    tenantId: string,
    dto: CreateRoomBookingDto,
    principal: AuthenticatedPrincipal,
  ): Promise<RoomBookingDetail> {
    return this.bookingService.createBooking(tenantId, dto, principal);
  }
}
