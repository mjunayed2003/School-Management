import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CmsContentStatus } from '../cms.types.js';
import type { CreateStaffProfileDto, UpdateStaffProfileDto } from '../dto/staff.dto.js';
import { CmsCacheService } from './cms-cache.service.js';

@Injectable()
export class CmsDirectoryService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(CmsCacheService) private readonly cacheService: CmsCacheService,
  ) {}

  async createProfile(tenantId: string, dto: CreateStaffProfileDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.cmsStaffProfile.create({
        data: {
          tenantId,
          name: dto.name,
          nameBn: dto.nameBn ?? null,
          designation: dto.designation,
          designationBn: dto.designationBn ?? null,
          department: dto.department ?? null,
          photoUrl: dto.photoUrl ?? null,
          bio: dto.bio ?? null,
          isPublic: dto.isPublic ?? false,
          orderIndex: dto.orderIndex ?? 0,
          status: dto.status ?? CmsContentStatus.PUBLISHED,
        },
      });

      this.cacheService.invalidate(tenantId);
      return profile;
    });
  }

  async updateProfile(tenantId: string, profileId: string, dto: UpdateStaffProfileDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.cmsStaffProfile.findFirst({
        where: { id: profileId, tenantId, deletedAt: null },
      });

      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      const updated = await tx.cmsStaffProfile.update({
        where: { tenantId_id: { tenantId, id: profileId } },
        data: {
          name: dto.name ?? profile.name,
          nameBn: dto.nameBn !== undefined ? dto.nameBn : profile.nameBn,
          designation: dto.designation ?? profile.designation,
          designationBn:
            dto.designationBn !== undefined ? dto.designationBn : profile.designationBn,
          department: dto.department !== undefined ? dto.department : profile.department,
          photoUrl: dto.photoUrl !== undefined ? dto.photoUrl : profile.photoUrl,
          bio: dto.bio !== undefined ? dto.bio : profile.bio,
          isPublic: dto.isPublic !== undefined ? dto.isPublic : profile.isPublic,
          orderIndex: dto.orderIndex !== undefined ? dto.orderIndex : profile.orderIndex,
          status: dto.status ?? profile.status,
        },
      });

      this.cacheService.invalidate(tenantId);
      return updated;
    });
  }

  async listProfiles(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsStaffProfile.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
      });
    });
  }

  async deleteProfile(tenantId: string, profileId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsStaffProfile.findFirst({
        where: { id: profileId, tenantId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Staff profile not found');
      }
      const deleted = await tx.cmsStaffProfile.update({
        where: { tenantId_id: { tenantId, id: profileId } },
        data: { deletedAt: new Date(), isPublic: false },
      });
      this.cacheService.invalidate(tenantId);
      return deleted;
    });
  }
}
