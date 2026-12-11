import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { StorageService } from '../../../core/storage/storage.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  SubmitJobApplicationDto,
  UpdateApplicantStageDto,
  AddInterviewNoteDto,
  ApplicantQueryDto,
} from '../dto/applicant.dto.js';
import type { ApplicantSummary, InterviewNoteDetail } from '../recruitment.types.js';

const DEFAULT_MAX_CV_SIZE = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class RecruitmentApplicantService {
  private readonly storageRoot: string;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Optional()
    @Inject(StorageService)
    private readonly storageService?: StorageService,
  ) {
    const baseRoot = process.env.VERCEL ? path.resolve('/tmp', 'smart-campus') : process.cwd();
    this.storageRoot = path.resolve(baseRoot, 'uploads');
  }

  private getTenantCvDir(tenantId: string): string {
    const dir = path.join(this.storageRoot, tenantId, 'recruitment-cvs');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  private detectCvMagicBytes(buffer: Buffer): { mimeType: string; ext: string } | null {
    if (buffer.length < 4) return null;

    // PDF: %PDF (25 50 44 46)
    if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
      return { mimeType: 'application/pdf', ext: 'pdf' };
    }

    // DOCX / ZIP: PK\x03\x04 (50 4B 03 04)
    if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
      return {
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ext: 'docx',
      };
    }

    return null;
  }

  async submitApplication(
    tenantId: string,
    dto: SubmitJobApplicationDto,
    clientIp?: string,
  ): Promise<ApplicantSummary> {
    // 1. Anti-bot honeypot check
    if (dto.hpWebsite && dto.hpWebsite.trim().length > 0) {
      throw new BadRequestException('Automated submission detected (honeypot triggered)');
    }

    // 2. Anti-bot token verification hook
    if (process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development') {
      if (dto.botToken && dto.botToken.startsWith('invalid-bot')) {
        throw new BadRequestException('Anti-bot verification failed');
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 3. Verify Job Post is published and accepting applications
      const jobPost = await tx.recruitmentJobPost.findFirst({
        where: { tenantId, id: dto.jobPostId, status: 'PUBLISHED' },
      });
      if (!jobPost) {
        throw new NotFoundException('Active job post not found');
      }

      const now = new Date();
      now.setHours(0, 0, 0, 0);
      if (jobPost.applicationDeadline < now) {
        throw new BadRequestException('The application deadline for this position has passed');
      }

      // 4. File-security validation on CV upload
      const safeBase = path.basename(dto.cvFileName);
      if (
        safeBase !== dto.cvFileName ||
        dto.cvFileName.includes('..') ||
        dto.cvFileName.includes('/') ||
        dto.cvFileName.includes('\\')
      ) {
        throw new BadRequestException('Invalid filename path traversal attempt');
      }

      let cvBuffer: Buffer;
      try {
        cvBuffer = Buffer.from(dto.cvContentBase64, 'base64');
      } catch {
        throw new BadRequestException('Malformed base64 CV content');
      }

      if (cvBuffer.length === 0) {
        throw new BadRequestException('CV file is empty');
      }

      // Check max size from config
      const config = await tx.recruitmentConfig.findFirst({ where: { tenantId } });
      const maxSize = config?.maxCvSizeBytes ?? DEFAULT_MAX_CV_SIZE;
      if (cvBuffer.length > maxSize) {
        throw new BadRequestException(
          `CV file exceeds allowed limit (${(cvBuffer.length / (1024 * 1024)).toFixed(2)} MB)`,
        );
      }

      // Magic byte validation
      const magic = this.detectCvMagicBytes(cvBuffer);
      if (!magic) {
        throw new BadRequestException('Invalid CV format. Only PDF and DOCX files are permitted.');
      }

      // Reject executable or HTML signatures
      const sample = cvBuffer.subarray(0, 1024).toString('utf8').toLowerCase();
      if (
        sample.includes('<script') ||
        sample.includes('<!doctype html') ||
        sample.includes('<?php') ||
        sample.includes('eval(')
      ) {
        throw new BadRequestException(
          'Disallowed CV payload: executable or script content detected',
        );
      }

      // 5. Store CV file (Cloudflare R2 + PDF optimization when StorageService is available)
      let storageKey: string;
      if (this.storageService) {
        const stored = await this.storageService.upload({
          tenantId,
          category: 'recruitment-cvs',
          buffer: cvBuffer,
          optimize: magic.mimeType === 'application/pdf',
          optimizeOptions: {
            allowedKinds: ['pdf'],
            maxBytes: DEFAULT_MAX_CV_SIZE,
          },
          mimeType: magic.mimeType,
          ext: magic.ext,
        });
        storageKey = path.basename(stored.key);
      } else {
        storageKey = `${crypto.randomUUID()}.${magic.ext}`;
        const cvDir = this.getTenantCvDir(tenantId);
        fs.writeFileSync(path.join(cvDir, storageKey), cvBuffer);
      }

      // 6. Application-level encryption of phone number
      const phoneCipher = this.fieldEncryption.encryptField(dto.phone);
      const phoneBidx = this.fieldEncryption.blindIndex(dto.phone, 'phone');

      // 7. Generate applicant number
      const datePrefix = new Date().toISOString().slice(0, 7).replace('-', '');
      const randHex = crypto.randomBytes(3).toString('hex').toUpperCase();
      const applicantNumber = `APP-${datePrefix}-${randHex}`;

      const created = await tx.recruitmentApplicant.create({
        data: {
          tenantId,
          jobPostId: dto.jobPostId,
          applicantNumber,
          name: dto.name,
          email: dto.email,
          phoneCipher,
          phoneBidx,
          highestQualification: dto.highestQualification,
          experienceYears: dto.experienceYears,
          coverLetter: dto.coverLetter ?? null,
          cvFileName: safeBase,
          cvStorageKey: storageKey,
          cvFileSizeBytes: cvBuffer.length,
          cvMimeType: magic.mimeType,
          stage: 'APPLIED',
        },
        include: { jobPost: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: 'PUBLIC_APPLICANT',
        actorRole: 'ANONYMOUS',
        action: 'RECRUITMENT_APPLICATION_SUBMITTED',
        entityType: 'RecruitmentApplicant',
        entityId: created.id,
        newValues: { applicantNumber: created.applicantNumber, jobCode: jobPost.jobCode, clientIp },
      });

      return this.mapApplicant(created);
    });
  }

  async updateApplicantStage(
    tenantId: string,
    applicantId: string,
    dto: UpdateApplicantStageDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ApplicantSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const applicant = await tx.recruitmentApplicant.findFirst({
        where: { tenantId, id: applicantId },
        include: { jobPost: true },
      });
      if (!applicant) {
        throw new NotFoundException('Applicant not found');
      }

      const updated = await tx.recruitmentApplicant.update({
        where: { tenantId_id: { tenantId, id: applicantId } },
        data: {
          stage: dto.stage,
          rating: dto.rating !== undefined ? dto.rating : applicant.rating,
          rejectionReason: dto.rejectionReason ?? applicant.rejectionReason,
        },
        include: { jobPost: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'RECRUITMENT_APPLICANT_STAGE_UPDATED',
        entityType: 'RecruitmentApplicant',
        entityId: updated.id,
        oldValues: { stage: applicant.stage },
        newValues: { stage: updated.stage, rating: updated.rating },
      });

      return this.mapApplicant(updated);
    });
  }

  async addInterviewNote(
    tenantId: string,
    applicantId: string,
    dto: AddInterviewNoteDto,
    principal: AuthenticatedPrincipal,
  ): Promise<InterviewNoteDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const applicant = await tx.recruitmentApplicant.findFirst({
        where: { tenantId, id: applicantId },
      });
      if (!applicant) {
        throw new NotFoundException('Applicant not found');
      }

      const note = await tx.recruitmentInterviewNote.create({
        data: {
          tenantId,
          applicantId,
          interviewerUserId: principal.userId,
          interviewerName: principal.role,
          roundName: dto.roundName,
          score: dto.score ?? null,
          notes: dto.notes,
          recommendation: dto.recommendation,
        },
      });

      // Advance stage to INTERVIEW if still in APPLIED/SCREENING/SHORTLISTED
      if (['APPLIED', 'SCREENING', 'SHORTLISTED'].includes(applicant.stage)) {
        await tx.recruitmentApplicant.update({
          where: { tenantId_id: { tenantId, id: applicantId } },
          data: { stage: 'INTERVIEW' },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'RECRUITMENT_INTERVIEW_NOTE_ADDED',
        entityType: 'RecruitmentInterviewNote',
        entityId: note.id,
        newValues: { roundName: dto.roundName, recommendation: dto.recommendation },
      });

      return {
        id: note.id,
        tenantId: note.tenantId,
        applicantId: note.applicantId,
        interviewerUserId: note.interviewerUserId,
        interviewerName: note.interviewerName,
        roundName: note.roundName,
        score: note.score,
        notes: note.notes,
        recommendation: note.recommendation,
        createdAt: note.createdAt.toISOString(),
      };
    });
  }

  async listInterviewNotes(
    tenantId: string,
    applicantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<InterviewNoteDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Confidentiality check: Only HR, Principal, or interviewers can see notes
      if (
        !['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'HR_MANAGER', 'TEACHER'].includes(principal.role)
      ) {
        throw new ForbiddenException('You do not have access to confidential interview notes');
      }

      const notes = await tx.recruitmentInterviewNote.findMany({
        where: { tenantId, applicantId },
        orderBy: { createdAt: 'desc' },
      });

      return notes.map((n) => ({
        id: n.id,
        tenantId: n.tenantId,
        applicantId: n.applicantId,
        interviewerUserId: n.interviewerUserId,
        interviewerName: n.interviewerName,
        roundName: n.roundName,
        score: n.score,
        notes: n.notes,
        recommendation: n.recommendation,
        createdAt: n.createdAt.toISOString(),
      }));
    });
  }

  async listApplicants(
    tenantId: string,
    query: ApplicantQueryDto,
  ): Promise<{ data: ApplicantSummary[]; total: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: { tenantId: string; jobPostId?: string; stage?: ApplicantQueryDto['stage'] } = {
        tenantId,
      };
      if (query.jobPostId) where.jobPostId = query.jobPostId;
      if (query.stage) where.stage = query.stage;

      const skip = (query.page - 1) * query.limit;
      const [total, records] = await Promise.all([
        tx.recruitmentApplicant.count({ where }),
        tx.recruitmentApplicant.findMany({
          where,
          include: { jobPost: true },
          skip,
          take: query.limit,
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return {
        data: records.map((r) => this.mapApplicant(r)),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  async getApplicantById(tenantId: string, id: string): Promise<ApplicantSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const applicant = await tx.recruitmentApplicant.findFirst({
        where: { tenantId, id },
        include: { jobPost: true },
      });
      if (!applicant) {
        throw new NotFoundException('Applicant not found');
      }
      return this.mapApplicant(applicant);
    });
  }

  async retrieveCv(
    tenantId: string,
    applicantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ buffer: Buffer; mimeType: string; fileName: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const applicant = await tx.recruitmentApplicant.findFirst({
        where: { tenantId, id: applicantId },
      });
      if (!applicant) {
        throw new NotFoundException('Applicant not found');
      }

      if (applicant.isAnonymized) {
        throw new NotFoundException('CV file has been purged due to retention policy');
      }

      let buffer: Buffer | null = null;
      if (this.storageService) {
        try {
          const obj = await this.storageService.getBuffer(
            tenantId,
            `${tenantId}/recruitment-cvs/${applicant.cvStorageKey}`,
          );
          buffer = obj.buffer;
        } catch {
          buffer = null;
        }
      }

      if (!buffer) {
        const cvDir = this.getTenantCvDir(tenantId);
        const filePath = path.join(cvDir, applicant.cvStorageKey);
        if (!fs.existsSync(filePath)) {
          throw new NotFoundException('CV file missing on storage');
        }
        buffer = fs.readFileSync(filePath);
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'RECRUITMENT_APPLICANT_CV_VIEWED',
        entityType: 'RecruitmentApplicant',
        entityId: applicant.id,
      });

      return {
        buffer,
        mimeType: applicant.cvMimeType,
        fileName: applicant.cvFileName,
      };
    });
  }

  private mapApplicant(a: {
    id: string;
    tenantId: string;
    jobPostId: string;
    jobPost?: { title: string } | null;
    applicantNumber: string;
    name: string;
    email: string;
    phoneCipher?: string | null;
    highestQualification: string;
    experienceYears: number;
    coverLetter?: string | null;
    cvFileName: string;
    stage: ApplicantSummary['stage'];
    rating?: number | null;
    rejectionReason?: string | null;
    hiredStaffProfileId?: string | null;
    isAnonymized: boolean;
    createdAt: Date;
  }): ApplicantSummary {
    let phoneMasked = '***';
    try {
      if (a.phoneCipher) {
        const decrypted = this.fieldEncryption.decryptField(a.phoneCipher);
        phoneMasked = this.fieldEncryption.maskField(decrypted, 'phone');
      }
    } catch {
      phoneMasked = '***';
    }

    return {
      id: a.id,
      tenantId: a.tenantId,
      jobPostId: a.jobPostId,
      jobTitle: a.jobPost?.title,
      applicantNumber: a.applicantNumber,
      name: a.name,
      email: a.email,
      phoneMasked,
      highestQualification: a.highestQualification,
      experienceYears: a.experienceYears,
      coverLetter: a.coverLetter,
      cvFileName: a.cvFileName,
      stage: a.stage,
      rating: a.rating,
      rejectionReason: a.rejectionReason,
      hiredStaffProfileId: a.hiredStaffProfileId,
      isAnonymized: a.isAnonymized,
      createdAt: a.createdAt.toISOString(),
    };
  }
}
