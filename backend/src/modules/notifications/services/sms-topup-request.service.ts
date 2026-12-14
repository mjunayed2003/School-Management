import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService, UUID_REGEX } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { StorageService } from '../../../core/storage/storage.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateSmsTopupRequestDto } from '../dto/notification.dto.js';
import type {
  PlatformSmsTopupRequestItem,
  SmsTopupPaymentMethod,
  SmsTopupProofUrlResponse,
  SmsTopupRequestItem,
  SmsTopupRequestStatus,
  SmsTopupSummaryStats,
  WalletSummary,
} from '../notifications.types.js';
import { SmsWalletService } from './sms-wallet.service.js';

const MAX_PAGE_LIMIT = 50;
const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB
const PROOF_SIGNED_URL_TTL_SECONDS = 300; // 5 minutes
const VALID_STATUSES: readonly SmsTopupRequestStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];
const VALID_METHODS: readonly SmsTopupPaymentMethod[] = ['BKASH', 'NAGAD', 'ROCKET', 'BANK'];

interface RawTopupRequestRow {
  id: string;
  tenantId: string;
  requestedBy: string;
  amountPoisha: bigint;
  paymentMethod: string;
  transactionId: string;
  senderNumberEnc: string | null;
  proofStorageKey: string | null;
  proofMimeType: string | null;
  proofSizeBytes: number | null;
  note: string | null;
  status: string;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface RawPlatformTopupRequestRow extends RawTopupRequestRow {
  tenant: {
    id: string;
    name: string;
    nameBn: string | null;
    subdomain: string;
  };
}

function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  return code === 'P2002';
}

@Injectable()
export class SmsTopupRequestService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(SmsWalletService)
    private readonly walletService: SmsWalletService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(StorageService)
    private readonly storageService: StorageService,
  ) {}

  /**
   * Institution submits a manual SMS wallet recharge request (Amount + TrxID).
   * Balance is NOT credited until a platform Super Admin reviews and approves it.
   */
  async submitRequest(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    dto: CreateSmsTopupRequestDto,
    ipAddress?: string,
  ): Promise<SmsTopupRequestItem> {
    const normalizedTrxId = dto.transactionId.trim().toUpperCase();
    const trimmedSender = dto.senderNumber?.trim();
    const senderNumberEnc = trimmedSender ? this.fieldEncryption.encryptField(trimmedSender) : null;
    const senderNumberMasked = trimmedSender
      ? this.fieldEncryption.maskField(trimmedSender, 'phone')
      : null;

    // 1. Platform-wide replay protection: prevent reusing an active or already-credited TrxID
    const existingActive = await this.tenantDb.runPlatform(
      {
        reason: 'Duplicate SMS top-up transaction ID check',
        actorId: principal.userId,
      },
      async (tx) => {
        return tx.smsTopupRequest.findFirst({
          where: {
            paymentMethod: dto.paymentMethod,
            transactionId: normalizedTrxId,
            status: { in: ['PENDING', 'APPROVED'] },
          },
          select: { id: true },
        });
      },
    );

    if (existingActive) {
      throw new ConflictException(
        'This transaction ID has already been submitted or processed. Please check your transaction ID.',
      );
    }

    // 2. If a payment screenshot was provided, validate magic bytes, compress to WebP via Sharp,
    //    and upload tenant-scoped object to Cloudflare R2 (or local fallback).
    let proofStorageKey: string | null = null;
    let proofMimeType: string | null = null;
    let proofSizeBytes: number | null = null;
    let proofProvider: 'r2' | 'local' | null = null;

    if (dto.paymentProofBase64) {
      const rawBuffer = this.decodeBase64Payload(dto.paymentProofBase64);
      const stored = await this.storageService.upload({
        tenantId,
        category: 'sms-topup-proofs',
        buffer: rawBuffer,
        optimize: true,
        optimizeOptions: {
          allowedKinds: ['image'],
          maxBytes: MAX_PROOF_BYTES,
          maxWidth: 1600,
          maxHeight: 1600,
          quality: 78,
          outputFormat: 'webp',
        },
      });
      proofStorageKey = stored.key;
      proofMimeType = stored.mimeType;
      proofSizeBytes = stored.sizeBytes;
      proofProvider = stored.provider;
    }

    // 3. Create tenant-scoped top-up request + immutable audit log in one transaction
    try {
      const created = await this.tenantDb.run(
        { tenantId, userId: principal.userId },
        async (tx) => {
          const row = await tx.smsTopupRequest.create({
            data: {
              tenantId,
              requestedBy: principal.userId,
              amountPoisha: BigInt(dto.amountPoisha),
              paymentMethod: dto.paymentMethod,
              transactionId: normalizedTrxId,
              senderNumberEnc,
              proofStorageKey,
              proofMimeType,
              proofSizeBytes,
              note: dto.note?.trim() || null,
              status: 'PENDING',
            },
          });

          await this.auditService.record(tx, {
            tenantId,
            userId: principal.userId,
            actorRole: principal.role,
            action: 'SMS_TOPUP_REQUEST_SUBMITTED',
            entityType: 'SmsTopupRequest',
            entityId: row.id,
            newValues: {
              amountPoisha: dto.amountPoisha,
              paymentMethod: dto.paymentMethod,
              transactionId: normalizedTrxId,
              senderNumberMasked,
              hasPaymentProof: Boolean(proofStorageKey),
              proofSizeBytes,
              proofProvider,
              status: 'PENDING',
            },
            ipAddress: ipAddress ?? null,
          });

          return row;
        },
      );

      appLogger.info(
        {
          tenantId,
          requestId: created.id,
          paymentMethod: dto.paymentMethod,
          amountPoisha: dto.amountPoisha,
          hasPaymentProof: Boolean(proofStorageKey),
          proofProvider,
        },
        '[SmsTopupRequestService] Manual SMS top-up request submitted',
      );

      return this.mapTenantItem(created, senderNumberMasked);
    } catch (err: unknown) {
      // Clean up orphaned R2/local proof file if DB transaction failed
      if (proofStorageKey) {
        await this.storageService.delete(tenantId, proofStorageKey).catch(() => undefined);
      }
      if (isUniqueConstraintError(err)) {
        throw new ConflictException(
          'This transaction ID has already been submitted or processed. Please check your transaction ID.',
        );
      }
      throw err;
    }
  }

  /**
   * Lists paginated manual SMS top-up requests for a single institution (tenant-scoped RLS).
   */
  async listTenantRequests(
    tenantId: string,
    query: { page?: number; limit?: number; status?: string } = {},
  ): Promise<{
    items: SmsTopupRequestItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(MAX_PAGE_LIMIT, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const statusFilter = this.parseStatusFilter(query.status);

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.SmsTopupRequestWhereInput = {
        tenantId,
        ...(statusFilter ? { status: statusFilter } : {}),
      };

      const [rows, total] = await Promise.all([
        tx.smsTopupRequest.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.smsTopupRequest.count({ where }),
      ]);

      return {
        items: rows.map((row) => this.mapTenantItem(row)),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    });
  }

  /**
   * Lists manual SMS top-up requests across all institutions for Super Admin review.
   */
  async listPlatformRequests(
    actorId: string,
    query: {
      page?: number;
      limit?: number;
      status?: string;
      paymentMethod?: string;
      search?: string;
    } = {},
  ): Promise<{
    items: PlatformSmsTopupRequestItem[];
    summary: SmsTopupSummaryStats;
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(MAX_PAGE_LIMIT, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const statusFilter = this.parseStatusFilter(query.status);
    const methodFilter = this.parseMethodFilter(query.paymentMethod);
    const trimmedSearch = query.search?.trim();

    return this.tenantDb.runPlatform(
      { reason: 'Platform: List manual SMS top-up requests', actorId },
      async (tx) => {
        const where: Prisma.SmsTopupRequestWhereInput = {
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(methodFilter ? { paymentMethod: methodFilter } : {}),
          ...(trimmedSearch
            ? {
                OR: [
                  { transactionId: { contains: trimmedSearch, mode: 'insensitive' } },
                  { tenant: { name: { contains: trimmedSearch, mode: 'insensitive' } } },
                  { tenant: { nameBn: { contains: trimmedSearch, mode: 'insensitive' } } },
                  { tenant: { subdomain: { contains: trimmedSearch, mode: 'insensitive' } } },
                ],
              }
            : {}),
        };

        const [rows, total, pendingAgg, approvedCount, rejectedCount] = await Promise.all([
          tx.smsTopupRequest.findMany({
            where,
            orderBy: [{ createdAt: 'desc' }],
            skip,
            take: limit,
            include: {
              tenant: {
                select: {
                  id: true,
                  name: true,
                  nameBn: true,
                  subdomain: true,
                },
              },
            },
          }),
          tx.smsTopupRequest.count({ where }),
          tx.smsTopupRequest.aggregate({
            where: { status: 'PENDING' },
            _count: { id: true },
            _sum: { amountPoisha: true },
          }),
          tx.smsTopupRequest.count({ where: { status: 'APPROVED' } }),
          tx.smsTopupRequest.count({ where: { status: 'REJECTED' } }),
        ]);

        return {
          items: rows.map((row) => this.mapPlatformItem(row)),
          summary: {
            pendingCount: pendingAgg._count.id,
            approvedCount,
            rejectedCount,
            pendingAmountPoisha: Number(pendingAgg._sum.amountPoisha ?? 0n),
          },
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          },
        };
      },
    );
  }

  /**
   * Super Admin approves a PENDING SMS top-up request.
   * Atomically transitions status PENDING -> APPROVED, credits the tenant's SMS wallet,
   * appends the wallet ledger entry, and writes an immutable audit record in ONE transaction.
   */
  async approveRequest(
    actorId: string,
    ipAddress: string,
    requestId: string,
    reviewNote?: string,
  ): Promise<{ request: SmsTopupRequestItem; wallet: WalletSummary }> {
    if (!UUID_REGEX.test(requestId)) {
      throw new BadRequestException('Invalid top-up request ID');
    }

    // 1. Resolve request & tenantId under audited platform context
    const found = await this.tenantDb.runPlatform(
      { reason: `Platform: Lookup SMS top-up request '${requestId}' for approval`, actorId },
      async (tx) => {
        return tx.smsTopupRequest.findUnique({
          where: { id: requestId },
        });
      },
    );

    if (!found) {
      throw new NotFoundException('SMS top-up request not found');
    }

    if (found.status !== 'PENDING') {
      throw new ConflictException(
        `SMS top-up request has already been ${found.status.toLowerCase()}`,
      );
    }

    const amountPoisha = Number(found.amountPoisha);
    const cleanedNote = reviewNote?.trim() || 'Approved by Super Admin';
    const reviewedAt = new Date();

    // 2. Execute atomic tenant-scoped transaction: status transition + wallet credit + audit
    return this.tenantDb.run({ tenantId: found.tenantId, userId: actorId }, async (tx) => {
      const updatedCount = await tx.smsTopupRequest.updateMany({
        where: {
          id: requestId,
          tenantId: found.tenantId,
          status: 'PENDING',
        },
        data: {
          status: 'APPROVED',
          reviewedBy: actorId,
          reviewedAt,
          reviewNote: cleanedNote,
        },
      });

      if (updatedCount.count === 0) {
        throw new ConflictException('SMS top-up request has already been processed');
      }

      const superAdminPrincipal: AuthenticatedPrincipal = {
        userId: actorId,
        tenantId: found.tenantId,
        role: 'SUPER_ADMIN',
        userType: 'super_admin',
      };

      const wallet = await this.walletService.topupWallet(
        found.tenantId,
        amountPoisha,
        {
          idempotencyKey: `sms_topup_req:${requestId}`,
          referenceType: 'MANUAL_TOPUP_REQUEST',
          referenceId: found.transactionId,
          description: `Manual SMS Top-up (${found.paymentMethod}) - ${found.transactionId}`,
          principal: superAdminPrincipal,
        },
        tx,
      );

      await this.auditService.record(tx, {
        tenantId: found.tenantId,
        userId: actorId,
        actorRole: 'SUPER_ADMIN',
        action: 'SMS_TOPUP_REQUEST_APPROVED',
        entityType: 'SmsTopupRequest',
        entityId: requestId,
        oldValues: { status: 'PENDING' },
        newValues: {
          status: 'APPROVED',
          amountPoisha,
          paymentMethod: found.paymentMethod,
          transactionId: found.transactionId,
          reviewNote: cleanedNote,
          walletBalanceAfterPoisha: wallet.balancePoisha,
        },
        ipAddress,
      });

      const updatedRow = await tx.smsTopupRequest.findUniqueOrThrow({
        where: { tenantId_id: { tenantId: found.tenantId, id: requestId } },
      });

      appLogger.info(
        {
          tenantId: found.tenantId,
          requestId,
          actorId,
          amountPoisha,
          walletBalanceAfterPoisha: wallet.balancePoisha,
        },
        '[SmsTopupRequestService] SMS top-up request approved and wallet credited',
      );

      return {
        request: this.mapTenantItem(updatedRow),
        wallet,
      };
    });
  }

  /**
   * Super Admin rejects a PENDING SMS top-up request with a mandatory reason.
   * Never modifies the tenant's SMS wallet balance.
   */
  async rejectRequest(
    actorId: string,
    ipAddress: string,
    requestId: string,
    reviewNote: string,
  ): Promise<SmsTopupRequestItem> {
    if (!UUID_REGEX.test(requestId)) {
      throw new BadRequestException('Invalid top-up request ID');
    }

    const cleanedNote = reviewNote.trim();
    if (cleanedNote.length < 3) {
      throw new BadRequestException('Rejection reason must be at least 3 characters');
    }

    const found = await this.tenantDb.runPlatform(
      { reason: `Platform: Lookup SMS top-up request '${requestId}' for rejection`, actorId },
      async (tx) => {
        return tx.smsTopupRequest.findUnique({
          where: { id: requestId },
        });
      },
    );

    if (!found) {
      throw new NotFoundException('SMS top-up request not found');
    }

    if (found.status !== 'PENDING') {
      throw new ConflictException(
        `SMS top-up request has already been ${found.status.toLowerCase()}`,
      );
    }

    const reviewedAt = new Date();

    return this.tenantDb.run({ tenantId: found.tenantId, userId: actorId }, async (tx) => {
      const updatedCount = await tx.smsTopupRequest.updateMany({
        where: {
          id: requestId,
          tenantId: found.tenantId,
          status: 'PENDING',
        },
        data: {
          status: 'REJECTED',
          reviewedBy: actorId,
          reviewedAt,
          reviewNote: cleanedNote,
        },
      });

      if (updatedCount.count === 0) {
        throw new ConflictException('SMS top-up request has already been processed');
      }

      await this.auditService.record(tx, {
        tenantId: found.tenantId,
        userId: actorId,
        actorRole: 'SUPER_ADMIN',
        action: 'SMS_TOPUP_REQUEST_REJECTED',
        entityType: 'SmsTopupRequest',
        entityId: requestId,
        oldValues: { status: 'PENDING' },
        newValues: {
          status: 'REJECTED',
          amountPoisha: Number(found.amountPoisha),
          paymentMethod: found.paymentMethod,
          transactionId: found.transactionId,
          reviewNote: cleanedNote,
        },
        ipAddress,
      });

      const updatedRow = await tx.smsTopupRequest.findUniqueOrThrow({
        where: { tenantId_id: { tenantId: found.tenantId, id: requestId } },
      });

      appLogger.info(
        {
          tenantId: found.tenantId,
          requestId,
          actorId,
        },
        '[SmsTopupRequestService] SMS top-up request rejected',
      );

      return this.mapTenantItem(updatedRow);
    });
  }

  /**
   * Returns a short-lived signed URL (Cloudflare R2) or authenticated file URL for a tenant's own proof screenshot.
   */
  async getTenantProofUrl(tenantId: string, requestId: string): Promise<SmsTopupProofUrlResponse> {
    if (!UUID_REGEX.test(requestId)) {
      throw new BadRequestException('Invalid top-up request ID');
    }

    const row = await this.tenantDb.run(tenantId, async (tx) => {
      return tx.smsTopupRequest.findFirst({
        where: { id: requestId, tenantId },
        select: {
          tenantId: true,
          proofStorageKey: true,
          proofMimeType: true,
          proofSizeBytes: true,
        },
      });
    });

    if (!row || !row.proofStorageKey) {
      throw new NotFoundException('Payment screenshot not found');
    }

    const signedUrl = await this.storageService.getSignedReadUrl(
      tenantId,
      row.proofStorageKey,
      PROOF_SIGNED_URL_TTL_SECONDS,
    );

    if (signedUrl) {
      return {
        url: signedUrl,
        expiresInSeconds: PROOF_SIGNED_URL_TTL_SECONDS,
        mimeType: row.proofMimeType ?? 'image/webp',
        sizeBytes: row.proofSizeBytes,
        provider: 'r2',
      };
    }

    return {
      url: `/api/v1/notifications/wallet/topup-requests/${requestId}/proof/file`,
      expiresInSeconds: PROOF_SIGNED_URL_TTL_SECONDS,
      mimeType: row.proofMimeType ?? 'image/webp',
      sizeBytes: row.proofSizeBytes,
      provider: 'local',
    };
  }

  /**
   * Reads the raw proof image buffer strictly scoped to the requesting tenant.
   */
  async getTenantProofBuffer(
    tenantId: string,
    requestId: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    if (!UUID_REGEX.test(requestId)) {
      throw new BadRequestException('Invalid top-up request ID');
    }

    const row = await this.tenantDb.run(tenantId, async (tx) => {
      return tx.smsTopupRequest.findFirst({
        where: { id: requestId, tenantId },
        select: { proofStorageKey: true, proofMimeType: true },
      });
    });

    if (!row || !row.proofStorageKey) {
      throw new NotFoundException('Payment screenshot not found');
    }

    const { buffer, mimeType } = await this.storageService.getBuffer(tenantId, row.proofStorageKey);
    return { buffer, mimeType: mimeType ?? row.proofMimeType ?? 'image/webp' };
  }

  /**
   * Returns a short-lived signed URL (Cloudflare R2) or authenticated file URL for Super Admin verification.
   */
  async getPlatformProofUrl(actorId: string, requestId: string): Promise<SmsTopupProofUrlResponse> {
    if (!UUID_REGEX.test(requestId)) {
      throw new BadRequestException('Invalid top-up request ID');
    }

    const row = await this.tenantDb.runPlatform(
      { reason: `Platform: View SMS top-up proof URL for '${requestId}'`, actorId },
      async (tx) => {
        return tx.smsTopupRequest.findUnique({
          where: { id: requestId },
          select: {
            tenantId: true,
            proofStorageKey: true,
            proofMimeType: true,
            proofSizeBytes: true,
          },
        });
      },
    );

    if (!row || !row.proofStorageKey) {
      throw new NotFoundException('Payment screenshot not found');
    }

    const signedUrl = await this.storageService.getSignedReadUrl(
      row.tenantId,
      row.proofStorageKey,
      PROOF_SIGNED_URL_TTL_SECONDS,
    );

    if (signedUrl) {
      return {
        url: signedUrl,
        expiresInSeconds: PROOF_SIGNED_URL_TTL_SECONDS,
        mimeType: row.proofMimeType ?? 'image/webp',
        sizeBytes: row.proofSizeBytes,
        provider: 'r2',
      };
    }

    return {
      url: `/api/v1/platform/sms-topup-requests/${requestId}/proof/file`,
      expiresInSeconds: PROOF_SIGNED_URL_TTL_SECONDS,
      mimeType: row.proofMimeType ?? 'image/webp',
      sizeBytes: row.proofSizeBytes,
      provider: 'local',
    };
  }

  /**
   * Reads the raw proof image buffer for authenticated Super Admin review.
   */
  async getPlatformProofBuffer(
    actorId: string,
    requestId: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    if (!UUID_REGEX.test(requestId)) {
      throw new BadRequestException('Invalid top-up request ID');
    }

    const row = await this.tenantDb.runPlatform(
      { reason: `Platform: Stream SMS top-up proof for '${requestId}'`, actorId },
      async (tx) => {
        return tx.smsTopupRequest.findUnique({
          where: { id: requestId },
          select: { tenantId: true, proofStorageKey: true, proofMimeType: true },
        });
      },
    );

    if (!row || !row.proofStorageKey) {
      throw new NotFoundException('Payment screenshot not found');
    }

    const { buffer, mimeType } = await this.storageService.getBuffer(
      row.tenantId,
      row.proofStorageKey,
    );
    return { buffer, mimeType: mimeType ?? row.proofMimeType ?? 'image/webp' };
  }

  private decodeBase64Payload(raw: string): Buffer {
    const trimmed = raw.trim();
    const commaIdx = trimmed.indexOf(',');
    const pureBase64 =
      trimmed.startsWith('data:') && commaIdx !== -1 ? trimmed.slice(commaIdx + 1) : trimmed;

    if (!/^[A-Za-z0-9+/=\s]+$/.test(pureBase64)) {
      throw new BadRequestException('Invalid Base64 image payload');
    }

    const buffer = Buffer.from(pureBase64, 'base64');
    if (buffer.length === 0) {
      throw new BadRequestException('Payment screenshot cannot be empty');
    }
    if (buffer.length > MAX_PROOF_BYTES) {
      throw new BadRequestException('Payment screenshot exceeds maximum allowed size of 5 MB');
    }
    return buffer;
  }

  private parseStatusFilter(raw?: string): SmsTopupRequestStatus | undefined {
    if (!raw || raw.toUpperCase() === 'ALL') return undefined;
    const upper = raw.toUpperCase() as SmsTopupRequestStatus;
    if (!VALID_STATUSES.includes(upper)) {
      throw new BadRequestException('Invalid status filter');
    }
    return upper;
  }

  private parseMethodFilter(raw?: string): SmsTopupPaymentMethod | undefined {
    if (!raw || raw.toUpperCase() === 'ALL') return undefined;
    const upper = raw.toUpperCase() as SmsTopupPaymentMethod;
    if (!VALID_METHODS.includes(upper)) {
      throw new BadRequestException('Invalid payment method filter');
    }
    return upper;
  }

  private decryptSenderSafely(enc: string | null): string | null {
    if (!enc) return null;
    try {
      return this.fieldEncryption.decryptField(enc);
    } catch {
      return null;
    }
  }

  private mapTenantItem(
    row: RawTopupRequestRow,
    precomputedMasked?: string | null,
  ): SmsTopupRequestItem {
    let senderNumberMasked: string | null = null;
    if (precomputedMasked !== undefined) {
      senderNumberMasked = precomputedMasked;
    } else if (row.senderNumberEnc) {
      const plain = this.decryptSenderSafely(row.senderNumberEnc);
      senderNumberMasked = plain ? this.fieldEncryption.maskField(plain, 'phone') : '****';
    }

    return {
      id: row.id,
      tenantId: row.tenantId,
      requestedBy: row.requestedBy,
      amountPoisha: Number(row.amountPoisha),
      paymentMethod: row.paymentMethod as SmsTopupPaymentMethod,
      transactionId: row.transactionId,
      senderNumberMasked,
      hasPaymentProof: Boolean(row.proofStorageKey),
      proofMimeType: row.proofMimeType ?? null,
      proofSizeBytes: row.proofSizeBytes ?? null,
      note: row.note,
      status: row.status as SmsTopupRequestStatus,
      reviewedBy: row.reviewedBy,
      reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
      reviewNote: row.reviewNote,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapPlatformItem(row: RawPlatformTopupRequestRow): PlatformSmsTopupRequestItem {
    const plainSender = this.decryptSenderSafely(row.senderNumberEnc);
    const masked = plainSender ? this.fieldEncryption.maskField(plainSender, 'phone') : null;

    return {
      ...this.mapTenantItem(row, masked),
      senderNumber: plainSender,
      tenant: {
        id: row.tenant.id,
        name: row.tenant.name,
        nameBn: row.tenant.nameBn,
        subdomain: row.tenant.subdomain,
      },
    };
  }
}
