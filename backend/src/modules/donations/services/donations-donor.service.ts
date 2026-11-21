import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateDonorDto,
  UpdateDonorDto,
  DonorQueryDto,
} from '../dto/donor.dto.js';
import type { DonorDetail } from '../donations.types.js';

@Injectable()
export class DonationsDonorService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly encryptionService: FieldEncryptionService,
  ) {}

  async createDonor(
    tenantId: string,
    dto: CreateDonorDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DonorDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const phoneBidx = this.encryptionService.blindIndex(dto.phone, 'phone');

      const existing = await tx.donor.findFirst({
        where: { tenantId, phoneBidx },
      });
      if (existing) {
        throw new BadRequestException('A donor with this phone number is already registered');
      }

      // Generate donor number
      const count = await tx.donor.count({ where: { tenantId } });
      const donorNumber = `DNR-${String(count + 1).padStart(5, '0')}`;

      const phoneCipher = this.encryptionService.encryptField(dto.phone);
      const emailCipher = dto.email ? this.encryptionService.encryptField(dto.email) : null;
      const emailBidx = dto.email ? this.encryptionService.blindIndex(dto.email, 'email') : null;
      const addressCipher = dto.address ? this.encryptionService.encryptField(dto.address) : null;

      const donor = await tx.donor.create({
        data: {
          tenantId,
          donorNumber,
          name: dto.name,
          nameBn: dto.nameBn,
          phoneCipher,
          phoneBidx,
          emailCipher,
          emailBidx,
          addressCipher,
          isAnonymous: dto.isAnonymous,
          taxId: dto.taxId,
          notes: dto.notes,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DONOR_REGISTERED',
        entityType: 'Donor',
        entityId: donor.id,
        newValues: {
          donorNumber,
          name: dto.isAnonymous ? '[ANONYMOUS]' : dto.name,
          isAnonymous: dto.isAnonymous,
        },
      });

      return this.mapDonor(donor, principal, dto.phone, dto.email, dto.address);
    });
  }

  async updateDonor(
    tenantId: string,
    id: string,
    dto: UpdateDonorDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DonorDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.donor.findFirst({
        where: { tenantId, id },
      });
      if (!existing) {
        throw new NotFoundException('Donor not found');
      }

      let phoneCipher = existing.phoneCipher;
      let phoneBidx = existing.phoneBidx;
      if (dto.phone) {
        phoneCipher = this.encryptionService.encryptField(dto.phone);
        phoneBidx = this.encryptionService.blindIndex(dto.phone, 'phone');
      }

      let emailCipher = existing.emailCipher;
      let emailBidx = existing.emailBidx;
      if (dto.email !== undefined) {
        emailCipher = dto.email ? this.encryptionService.encryptField(dto.email) : null;
        emailBidx = dto.email ? this.encryptionService.blindIndex(dto.email, 'email') : null;
      }

      let addressCipher = existing.addressCipher;
      if (dto.address !== undefined) {
        addressCipher = dto.address ? this.encryptionService.encryptField(dto.address) : null;
      }

      const updated = await tx.donor.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          phoneCipher,
          phoneBidx,
          emailCipher,
          emailBidx,
          addressCipher,
          ...(dto.isAnonymous !== undefined ? { isAnonymous: dto.isAnonymous } : {}),
          ...(dto.taxId !== undefined ? { taxId: dto.taxId } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DONOR_UPDATED',
        entityType: 'Donor',
        entityId: id,
        oldValues: { isAnonymous: existing.isAnonymous },
        newValues: { isAnonymous: updated.isAnonymous },
      });

      return this.mapDonor(updated, principal);
    });
  }

  async getDonor(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<DonorDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const donor = await tx.donor.findFirst({
        where: { tenantId, id },
        include: { receipts: true },
      });
      if (!donor) throw new NotFoundException('Donor not found');
      return this.mapDonor(donor, principal);
    });
  }

  async listDonors(
    tenantId: string,
    query: DonorQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: DonorDetail[]; total: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };

      if (query.phone) {
        where.phoneBidx = this.encryptionService.blindIndex(query.phone, 'phone');
      }
      if (query.email) {
        where.emailBidx = this.encryptionService.blindIndex(query.email, 'email');
      }
      if (query.search) {
        where.OR = [
          { name: { contains: query.search, mode: 'insensitive' } },
          { donorNumber: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      const [total, items] = await Promise.all([
        tx.donor.count({ where }),
        tx.donor.findMany({
          where,
          include: { receipts: true },
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      ]);

      return {
        data: items.map((d) => this.mapDonor(d, principal)),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  private mapDonor(
    donor: any,
    principal: AuthenticatedPrincipal,
    plainPhone?: string,
    plainEmail?: string,
    plainAddress?: string,
  ): DonorDetail {
    const isPrivileged =
      principal.role === 'ADMIN' ||
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ACCOUNTANT' ||
      principal.role === 'PRINCIPAL';

    let phone = plainPhone;
    if (!phone) {
      try {
        phone = this.encryptionService.decryptField(donor.phoneCipher);
      } catch {
        phone = '***-PROTECTED-***';
      }
    }

    let email: string | null | undefined = plainEmail;
    if (!email && donor.emailCipher) {
      try {
        email = this.encryptionService.decryptField(donor.emailCipher);
      } catch {
        email = null;
      }
    }

    let address: string | null | undefined = plainAddress;
    if (!address && donor.addressCipher) {
      try {
        address = this.encryptionService.decryptField(donor.addressCipher);
      } catch {
        address = null;
      }
    }

    // If anonymous and non-privileged, mask details
    let displayName = donor.name;
    let displayNameBn = donor.nameBn;
    if (donor.isAnonymous && !isPrivileged) {
      displayName = 'Anonymous Donor (দাতা)';
      displayNameBn = 'বেনামী দাতা';
      phone = this.encryptionService.maskField(phone, 'phone');
      if (email) email = this.encryptionService.maskField(email, 'email');
      address = null;
    }

    const totalDonated = (donor.receipts || []).reduce(
      (sum: bigint, r: any) => sum + r.amountMinorUnits,
      0n,
    );

    return {
      id: donor.id,
      tenantId: donor.tenantId,
      donorNumber: donor.donorNumber,
      name: displayName,
      nameBn: displayNameBn,
      phone,
      email,
      address,
      isAnonymous: donor.isAnonymous,
      taxId: donor.taxId,
      totalDonatedMinorUnits: totalDonated.toString(),
      receiptsCount: donor.receipts?.length || 0,
      createdAt: donor.createdAt.toISOString(),
      updatedAt: donor.updatedAt.toISOString(),
    };
  }
}
