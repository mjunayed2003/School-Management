import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateJobPostDto,
  UpdateJobPostDto,
  JobPostQueryDto,
} from '../dto/job-post.dto.js';
import type { JobPostSummary } from '../recruitment.types.js';

@Injectable()
export class RecruitmentJobService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createJobPost(
    tenantId: string,
    dto: CreateJobPostDto,
    principal: AuthenticatedPrincipal,
  ): Promise<JobPostSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.recruitmentJobPost.findFirst({
        where: { tenantId, jobCode: dto.jobCode },
      });
      if (existing) {
        throw new BadRequestException(`Job code '${dto.jobCode}' already exists`);
      }

      const created = await tx.recruitmentJobPost.create({
        data: {
          tenantId,
          jobCode: dto.jobCode,
          title: dto.title,
          titleBn: dto.titleBn ?? null,
          department: dto.department,
          designation: dto.designation,
          employmentType: dto.employmentType,
          vacancyCount: dto.vacancyCount,
          jobDescription: dto.jobDescription,
          requirements: dto.requirements,
          minExperienceYears: dto.minExperienceYears,
          salaryRange: dto.salaryRange ?? null,
          applicationDeadline: new Date(dto.applicationDeadline),
          status: 'DRAFT',
          isPublic: dto.isPublic,
          createdById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'RECRUITMENT_JOB_POST_CREATED',
        entityType: 'RecruitmentJobPost',
        entityId: created.id,
        newValues: { jobCode: created.jobCode, title: created.title },
      });

      return this.mapJobPost(created);
    });
  }

  async updateJobPost(
    tenantId: string,
    id: string,
    dto: UpdateJobPostDto,
    principal: AuthenticatedPrincipal,
  ): Promise<JobPostSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.recruitmentJobPost.findFirst({
        where: { tenantId, id },
      });
      if (!existing) {
        throw new NotFoundException('Job post not found');
      }

      const updateData: any = {};
      if (dto.title) updateData.title = dto.title;
      if (dto.titleBn !== undefined) updateData.titleBn = dto.titleBn;
      if (dto.department) updateData.department = dto.department;
      if (dto.designation) updateData.designation = dto.designation;
      if (dto.employmentType) updateData.employmentType = dto.employmentType;
      if (dto.vacancyCount !== undefined) updateData.vacancyCount = dto.vacancyCount;
      if (dto.jobDescription) updateData.jobDescription = dto.jobDescription;
      if (dto.requirements) updateData.requirements = dto.requirements;
      if (dto.minExperienceYears !== undefined) updateData.minExperienceYears = dto.minExperienceYears;
      if (dto.salaryRange !== undefined) updateData.salaryRange = dto.salaryRange;
      if (dto.applicationDeadline) updateData.applicationDeadline = new Date(dto.applicationDeadline);
      if (dto.status) {
        updateData.status = dto.status;
        if (dto.status === 'PUBLISHED' && !existing.publishedAt) {
          updateData.publishedAt = new Date();
        } else if (dto.status === 'CLOSED' && !existing.closedAt) {
          updateData.closedAt = new Date();
        }
      }
      if (dto.isPublic !== undefined) updateData.isPublic = dto.isPublic;

      const updated = await tx.recruitmentJobPost.update({
        where: { tenantId_id: { tenantId, id } },
        data: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'RECRUITMENT_JOB_POST_UPDATED',
        entityType: 'RecruitmentJobPost',
        entityId: updated.id,
      });

      return this.mapJobPost(updated);
    });
  }

  async publishJobPost(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<JobPostSummary> {
    return this.updateJobPost(tenantId, id, { status: 'PUBLISHED' }, principal);
  }

  async closeJobPost(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<JobPostSummary> {
    return this.updateJobPost(tenantId, id, { status: 'CLOSED' }, principal);
  }

  async getJobPostById(tenantId: string, id: string): Promise<JobPostSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const post = await tx.recruitmentJobPost.findFirst({
        where: { tenantId, id },
      });
      if (!post) {
        throw new NotFoundException('Job post not found');
      }
      return this.mapJobPost(post);
    });
  }

  async listJobPosts(
    tenantId: string,
    query: JobPostQueryDto,
  ): Promise<{ data: JobPostSummary[]; total: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: any = { tenantId };
      if (query.department) where.department = query.department;
      if (query.status) where.status = query.status;
      if (query.isPublic !== undefined) where.isPublic = query.isPublic;

      const skip = (query.page - 1) * query.limit;
      const [total, records] = await Promise.all([
        tx.recruitmentJobPost.count({ where }),
        tx.recruitmentJobPost.findMany({
          where,
          skip,
          take: query.limit,
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return {
        data: records.map((r) => this.mapJobPost(r)),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  async listPublicJobPosts(tenantId: string): Promise<JobPostSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      const records = await tx.recruitmentJobPost.findMany({
        where: {
          tenantId,
          status: 'PUBLISHED',
          isPublic: true,
          applicationDeadline: { gte: now },
        },
        orderBy: { publishedAt: 'desc' },
      });

      return records.map((r) => this.mapJobPost(r));
    });
  }

  private mapJobPost(post: any): JobPostSummary {
    return {
      id: post.id,
      tenantId: post.tenantId,
      jobCode: post.jobCode,
      title: post.title,
      titleBn: post.titleBn,
      department: post.department,
      designation: post.designation,
      employmentType: post.employmentType,
      vacancyCount: post.vacancyCount,
      jobDescription: post.jobDescription,
      requirements: post.requirements,
      minExperienceYears: post.minExperienceYears,
      salaryRange: post.salaryRange,
      applicationDeadline: post.applicationDeadline.toISOString().split('T')[0],
      status: post.status,
      isPublic: post.isPublic,
      publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
      closedAt: post.closedAt ? post.closedAt.toISOString() : null,
      createdAt: post.createdAt.toISOString(),
    };
  }
}
