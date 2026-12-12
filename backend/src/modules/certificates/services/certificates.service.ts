import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import type { Prisma, CertificateStatus, CertificateTypeCode } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { FinancePublicApi } from '../../finance/finance.public-api.js';
import { CertificateCounterService } from './certificate-counter.service.js';
import { CertificatePdfService } from './certificate-pdf.service.js';
import type {
  ApproveCertificateDto,
  IssueCertificateDto,
  RequestCertificateDto,
  ReviewCertificateDto,
  RevokeCertificateDto,
  SaveCertificateTemplateDto,
} from '../dto/certificate.dto.js';
import type {
  CertificatePublicVerificationResult,
  CertificateRenderData,
} from '../certificate.types.js';

@Injectable()
export class CertificatesService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(CertificateCounterService)
    private readonly counterService: CertificateCounterService,
    @Inject(CertificatePdfService)
    private readonly pdfService: CertificatePdfService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Inject('FINANCE_PUBLIC_API')
    private readonly financeApi: FinancePublicApi,
  ) {}

  /**
   * Saves or updates a certificate template for a tenant.
   */
  async saveTemplate(
    tenantId: string,
    dto: SaveCertificateTemplateDto,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const template = await tx.certificateTemplate.upsert({
        where: {
          tenantId_typeCode: {
            tenantId,
            typeCode: dto.typeCode,
          },
        },
        create: {
          tenantId,
          typeCode: dto.typeCode,
          titleBn: dto.titleBn,
          titleEn: dto.titleEn,
          bodyTemplateBn: dto.bodyTemplateBn,
          bodyTemplateEn: dto.bodyTemplateEn,
          requireDuesCleared: dto.requireDuesCleared,
          isDefault: dto.isDefault,
        },
        update: {
          titleBn: dto.titleBn,
          titleEn: dto.titleEn,
          bodyTemplateBn: dto.bodyTemplateBn,
          bodyTemplateEn: dto.bodyTemplateEn,
          requireDuesCleared: dto.requireDuesCleared,
          isDefault: dto.isDefault,
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'CertificateTemplate',
          entityId: template.id,
          action: 'UPDATE',
          oldValues: null,
          newValues: { typeCode: dto.typeCode, titleEn: dto.titleEn },
        });
      }

      return template;
    });
  }

  /**
   * Retrieves certificate template for a given type code.
   */
  async getTemplate(tenantId: string, typeCode: CertificateTypeCode) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.certificateTemplate.findUnique({
        where: {
          tenantId_typeCode: {
            tenantId,
            typeCode,
          },
        },
      });
    });
  }

  /**
   * Requests a certificate.
   * Object-level security: Guardians can only request certificates for their linked children.
   * Transfer Certificates (TC) check that outstanding dues are cleared.
   */
  async requestCertificate(
    tenantId: string,
    dto: RequestCertificateDto,
    principal: AuthenticatedPrincipal,
  ) {
    // 1. Verify student exists in tenant
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // 2. IDOR check: If role is GUARDIAN, verify student is linked to this guardian
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linkedGuardians = await this.studentsService.getLinkedGuardianIdsForStudent(
        tenantId,
        dto.studentId,
      );
      if (!linkedGuardians.includes(principal.userId)) {
        throw new ForbiddenException(
          'Access denied: You can only request certificates for linked children',
        );
      }
    }

    // 3. TC dues check
    const template = await this.getTemplate(tenantId, dto.typeCode);
    const requiresDuesCleared =
      dto.typeCode === 'TRANSFER_CERTIFICATE' || (template?.requireDuesCleared ?? false);

    if (requiresDuesCleared) {
      try {
        const balance = await this.financeApi.getStudentBalance(tenantId, dto.studentId);
        if (balance.currentBalancePoisha > 0n) {
          throw new BadRequestException(
            `Cannot request Transfer Certificate: outstanding dues of ${Number(balance.currentBalancePoisha) / 100} BDT must be cleared first.`,
          );
        }
      } catch (err: unknown) {
        if (err instanceof BadRequestException) throw err;
        // Proceed if finance balance check unavailable
      }
    }

    // 4. Create certificate record in REQUESTED status
    return this.tenantDb.run(tenantId, async (tx) => {
      // Temporary placeholder certificate number until approved and issued
      const tempNumber = `REQ-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const verificationCode = crypto.randomBytes(16).toString('hex');

      const cert = await tx.certificateRecord.create({
        data: {
          tenantId,
          certificateNumber: tempNumber,
          typeCode: dto.typeCode,
          studentId: dto.studentId,
          academicYearId: dto.academicYearId ?? null,
          status: 'REQUESTED',
          verificationCode,
          reason: dto.reason ?? null,
          customFields: (dto.customFields as Prisma.InputJsonValue) ?? {},
          requestedById: principal.userId,
          requestedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'CertificateRecord',
        entityId: cert.id,
        action: 'CREATE',
        oldValues: null,
        newValues: {
          typeCode: dto.typeCode,
          studentId: dto.studentId,
          status: 'REQUESTED',
        },
      });

      return cert;
    });
  }

  /**
   * Reviews a requested certificate.
   */
  async reviewCertificate(
    tenantId: string,
    certificateId: string,
    dto: ReviewCertificateDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cert = await tx.certificateRecord.findUnique({
        where: { tenantId_id: { tenantId, id: certificateId } },
      });

      if (!cert) {
        throw new NotFoundException('Certificate request not found');
      }

      if (cert.status !== 'REQUESTED') {
        throw new BadRequestException(`Cannot review certificate in ${cert.status} status`);
      }

      const updated = await tx.certificateRecord.update({
        where: { tenantId_id: { tenantId, id: cert.id } },
        data: {
          status: 'REVIEWED',
          reviewedById: principal.userId,
          reviewedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'CertificateRecord',
        entityId: cert.id,
        action: 'UPDATE',
        oldValues: { status: cert.status },
        newValues: { status: 'REVIEWED', notes: dto.notes },
      });

      return updated;
    });
  }

  /**
   * Approves a certificate request.
   * SECURITY RULE (Maker-Checker): Requester CANNOT approve their own request!
   */
  async approveCertificate(
    tenantId: string,
    certificateId: string,
    dto: ApproveCertificateDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cert = await tx.certificateRecord.findUnique({
        where: { tenantId_id: { tenantId, id: certificateId } },
      });

      if (!cert) {
        throw new NotFoundException('Certificate request not found');
      }

      if (cert.status !== 'REQUESTED' && cert.status !== 'REVIEWED') {
        throw new BadRequestException(`Cannot approve certificate in ${cert.status} status`);
      }

      // MAKER-CHECKER ENFORCEMENT
      if (cert.requestedById === principal.userId) {
        throw new ForbiddenException(
          'Maker-checker policy violation: The requester cannot approve their own certificate request',
        );
      }

      const updated = await tx.certificateRecord.update({
        where: { tenantId_id: { tenantId, id: cert.id } },
        data: {
          status: 'APPROVED',
          approvedById: principal.userId,
          approvedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'CertificateRecord',
        entityId: cert.id,
        action: 'UPDATE',
        oldValues: { status: cert.status },
        newValues: { status: 'APPROVED', notes: dto.notes },
      });

      return updated;
    });
  }

  /**
   * Issues an approved certificate.
   * Generates a gap-free sequential certificate number using row-level locking.
   * If TC, transitions student status to TRANSFERRED and audits.
   * If duplicate copy, marks isDuplicate = true and logs duplicate issue.
   */
  async issueCertificate(
    tenantId: string,
    certificateId: string,
    dto: IssueCertificateDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cert = await tx.certificateRecord.findUnique({
        where: { tenantId_id: { tenantId, id: certificateId } },
        include: {
          student: true,
          tenant: true,
        },
      });

      if (!cert) {
        throw new NotFoundException('Certificate not found');
      }

      const isDuplicateRequest = dto.isDuplicate || cert.status === 'ISSUED';

      if (!isDuplicateRequest && cert.status !== 'APPROVED') {
        throw new BadRequestException(
          `Cannot issue certificate in ${cert.status} status. It must be APPROVED first.`,
        );
      }

      // 1. TC verification: Ensure dues are still cleared before physical issuance
      if (cert.typeCode === 'TRANSFER_CERTIFICATE') {
        try {
          const balance = await this.financeApi.getStudentBalance(tenantId, cert.studentId);
          if (balance.currentBalancePoisha > 0n) {
            throw new BadRequestException(
              `Cannot issue Transfer Certificate: outstanding dues of ${Number(balance.currentBalancePoisha) / 100} BDT must be cleared first.`,
            );
          }
        } catch (err: unknown) {
          if (err instanceof BadRequestException) throw err;
        }

        // Updating student status to TRANSFERRED
        await this.studentsService.updateStudentPlacement(
          tenantId,
          cert.studentId,
          { status: 'TRANSFERRED' },
          principal,
        );
      }

      // 2. Generate sequential gap-free certificate number if initial issue
      let finalCertNumber = cert.certificateNumber;
      if (cert.status !== 'ISSUED') {
        finalCertNumber = await this.counterService.generateNextCertificateNumber(
          tx,
          tenantId,
          cert.typeCode,
        );
      }

      const newDuplicateCount = isDuplicateRequest ? cert.duplicateCount + 1 : cert.duplicateCount;

      const updated = await tx.certificateRecord.update({
        where: { tenantId_id: { tenantId, id: cert.id } },
        data: {
          certificateNumber: finalCertNumber,
          status: 'ISSUED',
          issuedById: principal.userId,
          issuedAt: new Date(),
          isDuplicate: isDuplicateRequest,
          duplicateCount: newDuplicateCount,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'CertificateRecord',
        entityId: cert.id,
        action: 'UPDATE',
        oldValues: { status: cert.status, isDuplicate: cert.isDuplicate },
        newValues: {
          status: 'ISSUED',
          certificateNumber: finalCertNumber,
          isDuplicate: isDuplicateRequest,
          duplicateCount: newDuplicateCount,
        },
      });

      return updated;
    });
  }

  /**
   * Revokes a certificate with reason.
   */
  async revokeCertificate(
    tenantId: string,
    certificateId: string,
    dto: RevokeCertificateDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cert = await tx.certificateRecord.findUnique({
        where: { tenantId_id: { tenantId, id: certificateId } },
      });

      if (!cert) {
        throw new NotFoundException('Certificate not found');
      }

      if (cert.status === 'REVOKED') {
        throw new BadRequestException('Certificate is already revoked');
      }

      const updated = await tx.certificateRecord.update({
        where: { tenantId_id: { tenantId, id: cert.id } },
        data: {
          status: 'REVOKED',
          revocationReason: dto.reason,
          revokedAt: new Date(),
          revokedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'CertificateRecord',
        entityId: cert.id,
        action: 'UPDATE',
        oldValues: { status: cert.status },
        newValues: { status: 'REVOKED', revocationReason: dto.reason },
      });

      return updated;
    });
  }

  /**
   * Generates certificate PDF for download/printing.
   */
  async getCertificatePdf(
    tenantId: string,
    certificateId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<Buffer> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cert = await tx.certificateRecord.findUnique({
        where: { tenantId_id: { tenantId, id: certificateId } },
        include: {
          student: true,
          tenant: true,
        },
      });

      if (!cert) {
        throw new NotFoundException('Certificate not found');
      }

      // IDOR check: Guardians and students can only view linked/own certificates
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'GUARDIAN') {
        const linked = await this.studentsService.getLinkedGuardianIdsForStudent(
          tenantId,
          cert.studentId,
        );
        if (!linked.includes(principal.userId)) {
          throw new ForbiddenException(
            'Access denied: You can only view certificates of linked children',
          );
        }
      } else if (role === 'STUDENT') {
        const ownsCert =
          cert.requestedById === principal.userId || cert.student?.userId === principal.userId;
        if (!ownsCert) {
          throw new ForbiddenException(
            'Access denied: Students can only view their own certificates',
          );
        }
      }

      if (cert.status !== 'ISSUED') {
        throw new BadRequestException(
          `Certificate PDF is only available for ISSUED certificates (current status: ${cert.status})`,
        );
      }

      const template = await tx.certificateTemplate.findUnique({
        where: { tenantId_typeCode: { tenantId, typeCode: cert.typeCode } },
      });

      const verificationUrl = `https://${cert.tenant.subdomain}.campus.bd/verify/cert/${cert.verificationCode}`;

      const renderData: CertificateRenderData = {
        certificateNumber: cert.certificateNumber,
        typeCode: cert.typeCode,
        titleBn: template?.titleBn || 'প্রত্যয়ন পত্র',
        titleEn: template?.titleEn || 'Certificate',
        bodyBn: template?.bodyTemplateBn || 'অত্র প্রতিষ্ঠানের একজন নিয়মিত শিক্ষার্থী ছিলেন।',
        bodyEn: template?.bodyTemplateEn || 'Was a bona fide student of this institution.',
        studentNameBn: cert.student.nameBn,
        studentNameEn: cert.student.nameEn,
        studentCode: cert.student.studentCode,
        institutionNameBn: cert.tenant.nameBn || cert.tenant.name,
        institutionNameEn: cert.tenant.nameEn || cert.tenant.name,
        issueDate: cert.issuedAt
          ? cert.issuedAt.toISOString().split('T')[0]!
          : new Date().toISOString().split('T')[0]!,
        isDuplicate: cert.isDuplicate,
        verificationCode: cert.verificationCode,
        verificationUrl,
      };

      return this.pdfService.generateCertificatePdf(renderData);
    });
  }

  /**
   * PUBLIC, RATE-LIMITED Verification Endpoint.
   * Returns minimal non-PII data to prevent enumeration and leaks.
   */
  async verifyCertificatePublic(
    tenantId: string,
    code: string,
  ): Promise<CertificatePublicVerificationResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cert = await tx.certificateRecord.findFirst({
        where: { tenantId, verificationCode: code },
        include: {
          student: {
            select: {
              nameBn: true,
              nameEn: true,
            },
          },
          tenant: {
            select: {
              name: true,
              nameBn: true,
              nameEn: true,
            },
          },
        },
      });

      if (!cert) {
        return {
          isValid: false,
          status: 'NOT_FOUND',
          message: 'সনদটি ডাটাবেজে খুঁজে পাওয়া যায়নি।',
        };
      }

      if (cert.status === 'REVOKED') {
        return {
          isValid: false,
          status: 'REVOKED',
          certificateNumber: cert.certificateNumber,
          typeCode: cert.typeCode,
          institutionName: cert.tenant.nameBn || cert.tenant.name,
          revokedAt: cert.revokedAt ? cert.revokedAt.toISOString().split('T')[0] : null,
          revocationReason: cert.revocationReason,
          message: 'এই সনদটি বাতিল (REVOKED) করা হয়েছে।',
        };
      }

      if (cert.status !== 'ISSUED') {
        return {
          isValid: false,
          status: 'INVALID_STATUS',
          certificateNumber: cert.certificateNumber,
          typeCode: cert.typeCode,
          message: 'সনদটি এখনও যথাযথ কর্তৃপক্ষ কর্তৃক ইস্যু করা হয়নি বা অনুমোদন সম্পন্ন হয়নি।',
        };
      }

      // Mask student name for public privacy protection
      const rawName = cert.student.nameBn || cert.student.nameEn || '';
      const maskedName = rawName
        .split(/\s+/)
        .map((p) => (p.length <= 2 ? p[0] + '*' : p[0] + '*'.repeat(Math.min(p.length - 1, 4))))
        .join(' ');

      return {
        isValid: true,
        status: 'VALID',
        certificateNumber: cert.certificateNumber,
        typeCode: cert.typeCode,
        studentName: maskedName,
        institutionName: cert.tenant.nameBn || cert.tenant.name,
        issueDate: cert.issuedAt ? cert.issuedAt.toISOString().split('T')[0] : undefined,
        isDuplicate: cert.isDuplicate,
        duplicateCount: cert.duplicateCount,
      };
    });
  }

  /**
   * Lists certificates with server-side pagination and filters.
   */
  async listCertificates(
    tenantId: string,
    query: {
      studentId?: string | undefined;
      typeCode?: CertificateTypeCode | undefined;
      status?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const whereClause: Prisma.CertificateRecordWhereInput = {
        tenantId,
      };

      // IDOR restriction for Guardian/Student: only show certificates for own/linked records
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'GUARDIAN') {
        const studentLinks = await tx.studentGuardian.findMany({
          where: { tenantId, guardianId: principal.userId },
          select: { studentId: true },
        });
        const allowedIds = studentLinks.map((s) => s.studentId);
        whereClause.studentId = { in: allowedIds };
      } else if (role === 'STUDENT') {
        whereClause.OR = [
          { requestedById: principal.userId },
          { student: { userId: principal.userId } },
        ];
      } else if (query.studentId) {
        whereClause.studentId = query.studentId;
      }

      if (query.typeCode) {
        whereClause.typeCode = query.typeCode;
      }
      if (query.status) {
        whereClause.status = query.status as CertificateStatus;
      }

      const [total, data] = await Promise.all([
        tx.certificateRecord.count({ where: whereClause }),
        tx.certificateRecord.findMany({
          where: whereClause,
          include: {
            student: {
              select: {
                studentCode: true,
                nameBn: true,
                nameEn: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
      ]);

      return {
        data,
        meta: {
          page,
          limit,
          totalItems: total,
          totalPages: Math.ceil(total / limit),
          hasNextPage: page * limit < total,
          hasPreviousPage: page > 1,
        },
      };
    });
  }
}
