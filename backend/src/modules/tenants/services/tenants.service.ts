import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma, Tenant } from '@prisma/client';
import { TENANT_ROLES } from '@smart-campus/shared';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { CreateTenantDto } from '../dto/create-tenant.dto.js';
import type { UpdateTenantDto } from '../dto/update-tenant.dto.js';
import { validateSubdomain } from '../subdomain.validator.js';

@Injectable()
export class TenantsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Provisions a new tenant with validated unique subdomain, initial system roles,
   * and immutable audit log in a single transaction.
   */
  async createTenant(
    dto: CreateTenantDto,
    actor: { actorId: string; actorRole: string },
  ): Promise<Tenant> {
    // 1. Validate and normalize subdomain with reserved words check
    const validation = validateSubdomain(dto.subdomain);
    if (!validation.isValid) {
      throw new BadRequestException(validation.error);
    }

    const subdomain = validation.normalizedSubdomain;

    // 2. Execute tenant creation via Platform Context (cross-tenant table)
    return this.tenantDb.runPlatform(
      {
        reason: `Provisioning tenant '${subdomain}' (${dto.nameEn})`,
        actorId: actor.actorId,
      },
      async (tx) => {
        // Check uniqueness of subdomain & slug (case-insensitive)
        const existing = await tx.tenant.findFirst({
          where: {
            OR: [
              { subdomain: { equals: subdomain, mode: 'insensitive' } },
              { slug: { equals: subdomain, mode: 'insensitive' } },
            ],
          },
          select: { id: true },
        });

        if (existing) {
          throw new ConflictException(`Subdomain '${subdomain}' is already taken`);
        }

        // Create tenant (also guard against concurrent unique-constraint race)
        let tenant: Tenant;
        try {
          tenant = await tx.tenant.create({
            data: {
              name: dto.nameEn,
              nameEn: dto.nameEn,
              nameBn: dto.nameBn,
              subdomain,
              slug: subdomain,
              type: dto.institutionType,
              institutionType: dto.institutionType,
              plan: dto.plan,
              createdBy: actor.actorId,
            },
          });
        } catch (err: unknown) {
          if (
            typeof err === 'object' &&
            err !== null &&
            (err as { code?: string }).code === 'P2002'
          ) {
            throw new ConflictException(`Subdomain '${subdomain}' is already taken`);
          }
          throw err;
        }

        // Seed initial system roles for this tenant (excluding platform-only roles like SUPER_ADMIN)
        const rolesData = TENANT_ROLES.map((roleName) => ({
          tenantId: tenant.id,
          name: roleName,
          description: `System role for ${roleName}`,
          isSystem: true,
          createdBy: actor.actorId,
        }));

        await tx.role.createMany({
          data: rolesData,
          skipDuplicates: true,
        });

        // Record audit entry in the same transaction
        await this.auditService.record(tx, {
          tenantId: tenant.id,
          userId: actor.actorId,
          actorRole: actor.actorRole,
          action: 'TENANT_CREATED',
          entityType: 'Tenant',
          entityId: tenant.id,
          oldValues: null,
          newValues: {
            nameEn: tenant.nameEn,
            nameBn: tenant.nameBn,
            subdomain: tenant.subdomain,
            institutionType: tenant.institutionType,
            plan: tenant.plan,
            status: tenant.status,
          },
        });

        return tenant;
      },
    );
  }

  /**
   * Updates an existing tenant and records audit log in the same transaction.
   */
  async updateTenant(
    tenantId: string,
    dto: UpdateTenantDto,
    actor: { actorId: string; actorRole: string },
  ): Promise<Tenant> {
    return this.tenantDb.runWithTenant(tenantId, async (tx) => {
      const existing = await tx.tenant.findUnique({
        where: { id: tenantId },
      });

      if (!existing) {
        throw new NotFoundException(`Tenant '${tenantId}' not found`);
      }

      const updateData: Prisma.TenantUpdateInput = {};
      if (dto.nameEn !== undefined) {
        updateData.nameEn = dto.nameEn;
        updateData.name = dto.nameEn;
      }
      if (dto.nameBn !== undefined) updateData.nameBn = dto.nameBn;
      if (dto.institutionType !== undefined) {
        updateData.institutionType = dto.institutionType;
        updateData.type = dto.institutionType;
      }
      if (dto.plan !== undefined) updateData.plan = dto.plan;
      if (dto.status !== undefined) updateData.status = dto.status;
      updateData.updatedBy = actor.actorId;

      const updated = await tx.tenant.update({
        where: { id: tenantId },
        data: updateData,
      });

      // Record audit in the same transaction
      await this.auditService.record(tx, {
        tenantId,
        userId: actor.actorId,
        actorRole: actor.actorRole,
        action: 'TENANT_UPDATED',
        entityType: 'Tenant',
        entityId: tenantId,
        oldValues: {
          nameEn: existing.nameEn,
          nameBn: existing.nameBn,
          institutionType: existing.institutionType,
          plan: existing.plan,
          status: existing.status,
        },
        newValues: {
          nameEn: updated.nameEn,
          nameBn: updated.nameBn,
          institutionType: updated.institutionType,
          plan: updated.plan,
          status: updated.status,
        },
      });

      return updated;
    });
  }

  /**
   * Retrieves a tenant by ID.
   */
  async findById(tenantId: string): Promise<Tenant> {
    return this.tenantDb.runPlatform(
      { reason: `Lookup tenant ${tenantId}`, actorId: 'system' },
      async (tx) => {
        const tenant = await tx.tenant.findUnique({
          where: { id: tenantId },
        });

        if (!tenant) {
          throw new NotFoundException(`Tenant '${tenantId}' not found`);
        }

        return tenant;
      },
    );
  }

  /**
   * Retrieves a tenant by its unique subdomain.
   */
  async findBySubdomain(subdomain: string): Promise<Tenant> {
    const normalized = subdomain.trim().toLowerCase();

    return this.tenantDb.runPlatform(
      { reason: `Lookup tenant by subdomain ${normalized}`, actorId: 'system' },
      async (tx) => {
        const tenant = await tx.tenant.findUnique({
          where: { subdomain: normalized },
        });

        if (!tenant) {
          throw new NotFoundException(`Tenant with subdomain '${normalized}' not found`);
        }

        return tenant;
      },
    );
  }
}
