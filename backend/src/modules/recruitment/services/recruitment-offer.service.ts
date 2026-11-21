import * as crypto from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { PdfService } from '../../../core/pdf/pdf.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateOfferLetterDto,
  RespondOfferLetterDto,
} from '../dto/offer-letter.dto.js';
import type { OfferLetterDetail } from '../recruitment.types.js';

@Injectable()
export class RecruitmentOfferService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Optional()
    @Inject(PdfService)
    private readonly pdfService?: PdfService,
  ) {}

  async createOfferLetter(
    tenantId: string,
    dto: CreateOfferLetterDto,
    principal: AuthenticatedPrincipal,
  ): Promise<OfferLetterDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const applicant = await tx.recruitmentApplicant.findFirst({
        where: { tenantId, id: dto.applicantId },
        include: { jobPost: true },
      });
      if (!applicant) {
        throw new NotFoundException('Applicant not found');
      }

      // Check if offer already exists
      const existing = await tx.recruitmentOfferLetter.findFirst({
        where: { tenantId, applicantId: dto.applicantId },
      });
      if (existing) {
        throw new BadRequestException('An offer letter has already been issued for this applicant');
      }

      const grossSalary = BigInt(dto.offeredGrossSalaryMinorUnits);
      const joiningDate = new Date(dto.offeredJoiningDate);
      const deadline = new Date(dto.acceptanceDeadline);

      if (deadline > joiningDate) {
        throw new BadRequestException('Acceptance deadline cannot be later than joining date');
      }

      // Generate PDF checksum placeholder
      const dummyPdfContent = `OFFER_LETTER:${tenantId}:${applicant.id}:${grossSalary}:${joiningDate.toISOString()}`;
      const pdfChecksum = crypto.createHash('sha256').update(dummyPdfContent).digest('hex');

      const created = await tx.recruitmentOfferLetter.create({
        data: {
          tenantId,
          applicantId: dto.applicantId,
          designation: dto.designation,
          department: dto.department,
          employmentType: dto.employmentType,
          offeredGrossSalaryMinorUnits: grossSalary,
          offeredJoiningDate: joiningDate,
          acceptanceDeadline: deadline,
          terms: dto.terms ?? null,
          status: 'ISSUED',
          issuedById: principal.userId,
          pdfBufferChecksum: pdfChecksum,
        },
        include: { applicant: true },
      });

      // Update applicant stage to OFFER_PENDING
      await tx.recruitmentApplicant.update({
        where: { tenantId_id: { tenantId, id: dto.applicantId } },
        data: { stage: 'OFFER_PENDING' },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'RECRUITMENT_OFFER_LETTER_ISSUED',
        entityType: 'RecruitmentOfferLetter',
        entityId: created.id,
        newValues: { designation: created.designation, salary: created.offeredGrossSalaryMinorUnits.toString() },
      });

      return this.mapOffer(created);
    });
  }

  async respondOfferLetter(
    tenantId: string,
    offerLetterId: string,
    dto: RespondOfferLetterDto,
    principal: AuthenticatedPrincipal,
  ): Promise<OfferLetterDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const offer = await tx.recruitmentOfferLetter.findFirst({
        where: { tenantId, id: offerLetterId },
        include: { applicant: true },
      });
      if (!offer) {
        throw new NotFoundException('Offer letter not found');
      }

      if (offer.status !== 'ISSUED') {
        throw new BadRequestException(`Offer letter is already ${offer.status}`);
      }

      const now = new Date();
      if (offer.acceptanceDeadline < now) {
        await tx.recruitmentOfferLetter.update({
          where: { tenantId_id: { tenantId, id: offerLetterId } },
          data: { status: 'EXPIRED' },
        });
        throw new BadRequestException('Offer letter acceptance deadline has expired');
      }

      const newStatus = dto.action === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED';
      const newStage = dto.action === 'ACCEPT' ? 'OFFER_ACCEPTED' : 'REJECTED';

      const updated = await tx.recruitmentOfferLetter.update({
        where: { tenantId_id: { tenantId, id: offerLetterId } },
        data: {
          status: newStatus,
          acceptedAt: dto.action === 'ACCEPT' ? new Date() : null,
        },
        include: { applicant: true },
      });

      await tx.recruitmentApplicant.update({
        where: { tenantId_id: { tenantId, id: offer.applicantId } },
        data: {
          stage: newStage,
          rejectionReason: dto.rejectionReason ?? null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: `RECRUITMENT_OFFER_LETTER_${newStatus}`,
        entityType: 'RecruitmentOfferLetter',
        entityId: offer.id,
      });

      return this.mapOffer(updated);
    });
  }

  async getOfferLetterByApplicantId(tenantId: string, applicantId: string): Promise<OfferLetterDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const offer = await tx.recruitmentOfferLetter.findFirst({
        where: { tenantId, applicantId },
        include: { applicant: true },
      });
      if (!offer) {
        throw new NotFoundException('Offer letter not found for this applicant');
      }
      return this.mapOffer(offer);
    });
  }

  private mapOffer(o: any): OfferLetterDetail {
    return {
      id: o.id,
      tenantId: o.tenantId,
      applicantId: o.applicantId,
      applicantName: o.applicant?.name,
      designation: o.designation,
      department: o.department,
      employmentType: o.employmentType,
      offeredGrossSalaryMinorUnits: o.offeredGrossSalaryMinorUnits.toString(),
      offeredJoiningDate: o.offeredJoiningDate.toISOString().split('T')[0],
      acceptanceDeadline: o.acceptanceDeadline.toISOString().split('T')[0],
      terms: o.terms,
      status: o.status,
      issuedAt: o.issuedAt.toISOString(),
      acceptedAt: o.acceptedAt ? o.acceptedAt.toISOString() : null,
      pdfBufferChecksum: o.pdfBufferChecksum,
      createdAt: o.createdAt.toISOString(),
    };
  }
}
