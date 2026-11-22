import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { CreatePlanDto, CreatePlanVersionDto } from '../dto/plan.dto.js';

@Injectable()
export class PlansService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Creates a new plan category (Basic, Standard, Premium).
   */
  async createPlan(dto: CreatePlanDto, actorId: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Create platform subscription plan tier', actorId },
      async (tx) => {
        const existing = await tx.subscriptionPlan.findUnique({
          where: { tier: dto.tier },
        });

        if (existing) {
          throw new ConflictException(`Subscription plan for tier '${dto.tier}' already exists`);
        }

        return tx.subscriptionPlan.create({
          data: {
            tier: dto.tier,
            name: dto.name,
            nameBn: dto.nameBn,
            description: dto.description ?? null,
            isActive: true,
          },
        });
      },
    );
  }

  /**
   * Creates a new version for a plan.
   * Plan versions are strictly IMMUTABLE once created to ensure existing subscriptions remain grandfathered.
   */
  async createPlanVersion(dto: CreatePlanVersionDto, actorId: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Publish new subscription plan version', actorId },
      async (tx) => {
        const plan = await tx.subscriptionPlan.findUnique({
          where: { id: dto.planId },
          include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
        });

        if (!plan) {
          throw new NotFoundException(`Subscription plan '${dto.planId}' not found`);
        }

        const nextVersion = (plan.versions[0]?.version ?? 0) + 1;
        const effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : new Date();

        // Expire previous version's effectiveTo date if not grandfathered
        if (plan.versions[0]) {
          await tx.subscriptionPlanVersion.update({
            where: { id: plan.versions[0].id },
            data: { effectiveTo: effectiveFrom },
          });
        }

        return tx.subscriptionPlanVersion.create({
          data: {
            planId: dto.planId,
            version: nextVersion,
            perStudentMonthlyPoisha: dto.perStudentMonthlyPoisha,
            minimumMonthlyFeePoisha: dto.minimumMonthlyFeePoisha,
            includedModules: dto.includedModules as unknown as Prisma.InputJsonValue,
            annualDiscountBasisPoints: dto.annualDiscountBasisPoints,
            oneTimeSetupFeePoisha: dto.oneTimeSetupFeePoisha,
            trialPeriodDays: dto.trialPeriodDays,
            effectiveFrom,
            isGrandfathered: false,
          },
        });
      },
    );
  }

  /**
   * Lists all plans and their active versions.
   */
  async listPlans() {
    return this.tenantDb.runPlatform(
      { reason: 'List subscription plans', actorId: 'system' },
      async (tx) => {
        return tx.subscriptionPlan.findMany({
          include: {
            versions: {
              orderBy: { version: 'desc' },
            },
          },
          orderBy: { createdAt: 'asc' },
        });
      },
    );
  }

  /**
   * Retrieves a plan version by ID.
   */
  async getPlanVersionById(versionId: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Fetch plan version by id', actorId: 'system' },
      async (tx) => {
        const version = await tx.subscriptionPlanVersion.findUnique({
          where: { id: versionId },
          include: { plan: true },
        });

        if (!version) {
          throw new NotFoundException(`Subscription plan version '${versionId}' not found`);
        }

        return version;
      },
    );
  }
}
