import { describe, expect, it } from 'vitest';
import { PlanTier, TicketPriority } from '@prisma/client';
import { SupportSlaService } from '../services/support-sla.service.js';
import { SupportAttachmentService } from '../services/support-attachment.service.js';

describe('Support SLA Calculation & Attachment Security Tests', () => {
  const slaService = new SupportSlaService({} as any, {} as any, {} as any);
  const attachmentService = new SupportAttachmentService();

  describe('1. SLA Calculation per Plan Tier', () => {
    it.each([
      {
        tier: PlanTier.PREMIUM,
        priority: TicketPriority.URGENT,
        expectedResponseHours: 1,
        expectedResolutionHours: 6,
      },
      {
        tier: PlanTier.PREMIUM,
        priority: TicketPriority.HIGH,
        expectedResponseHours: 2,
        expectedResolutionHours: 12,
      },
      {
        tier: PlanTier.STANDARD,
        priority: TicketPriority.MEDIUM,
        expectedResponseHours: 8,
        expectedResolutionHours: 48,
      },
      {
        tier: PlanTier.BASIC,
        priority: TicketPriority.LOW,
        expectedResponseHours: 48,
        expectedResolutionHours: 120,
      },
      {
        tier: PlanTier.BASIC,
        priority: TicketPriority.URGENT,
        expectedResponseHours: 4,
        expectedResolutionHours: 24,
      },
    ])(
      'computes correct SLA deadlines for $tier tier with $priority priority',
      ({ tier, priority, expectedResponseHours, expectedResolutionHours }) => {
        const baseDate = new Date('2026-11-21T10:00:00.000Z');
        const deadlines = slaService.calculateSlaDeadlines(tier, priority, baseDate);

        const responseDiffHours =
          (deadlines.slaTargetFirstResponseAt.getTime() - baseDate.getTime()) / (1000 * 60 * 60);
        const resolutionDiffHours =
          (deadlines.slaTargetResolutionAt.getTime() - baseDate.getTime()) / (1000 * 60 * 60);

        expect(responseDiffHours).toBe(expectedResponseHours);
        expect(resolutionDiffHours).toBe(expectedResolutionHours);
      },
    );
  });

  describe('2. Attachment Security Validation', () => {
    const tenantId = '11111111-1111-1111-1111-111111111111';
    const ticketId = '22222222-2222-2222-2222-222222222222';

    it('accepts valid PDF, PNG, and JPEG attachments within size limits', () => {
      const pdfBuffer = Buffer.from('%PDF-1.4 valid pdf content');
      const result = attachmentService.validateAndSanitizeAttachment(tenantId, ticketId, {
        originalName: 'invoice_error.pdf',
        mimeType: 'application/pdf',
        sizeBytes: pdfBuffer.length,
        buffer: pdfBuffer,
      });

      expect(result.originalName).toBe('invoice_error.pdf');
      expect(result.mimeType).toBe('application/pdf');
      expect(result.storagePath).toContain(`/attachments/support/${tenantId}/${ticketId}/`);
      expect(result.checksumSha256).toHaveLength(64);
    });

    it('rejects executable and script files (.exe, .sh, .bat, .php)', () => {
      expect(() =>
        attachmentService.validateAndSanitizeAttachment(tenantId, ticketId, {
          originalName: 'payload.exe',
          mimeType: 'application/x-msdownload',
          sizeBytes: 1024,
        }),
      ).toThrow(/is not permitted/);

      expect(() =>
        attachmentService.validateAndSanitizeAttachment(tenantId, ticketId, {
          originalName: 'exploit.php',
          mimeType: 'application/x-php',
          sizeBytes: 1024,
        }),
      ).toThrow(/is not permitted/);

      expect(() =>
        attachmentService.validateAndSanitizeAttachment(tenantId, ticketId, {
          originalName: 'script.sh',
          mimeType: 'text/x-shellscript',
          sizeBytes: 1024,
        }),
      ).toThrow(/is not permitted/);
    });

    it('rejects SVG files to prevent stored XSS script injection', () => {
      expect(() =>
        attachmentService.validateAndSanitizeAttachment(tenantId, ticketId, {
          originalName: 'diagram.svg',
          mimeType: 'image/svg+xml',
          sizeBytes: 2048,
        }),
      ).toThrow(/is not permitted/);
    });

    it('rejects files exceeding 5MB size limit', () => {
      const oversizedBytes = 6 * 1024 * 1024; // 6MB
      expect(() =>
        attachmentService.validateAndSanitizeAttachment(tenantId, ticketId, {
          originalName: 'large_dump.pdf',
          mimeType: 'application/pdf',
          sizeBytes: oversizedBytes,
        }),
      ).toThrow(/Attachment exceeds maximum allowed size/);
    });

    it('rejects message containing more than 3 attachments', () => {
      const fourAttachments = [
        { originalName: 'a.pdf', mimeType: 'application/pdf', sizeBytes: 100 },
        { originalName: 'b.pdf', mimeType: 'application/pdf', sizeBytes: 100 },
        { originalName: 'c.pdf', mimeType: 'application/pdf', sizeBytes: 100 },
        { originalName: 'd.pdf', mimeType: 'application/pdf', sizeBytes: 100 },
      ];

      expect(() =>
        attachmentService.validateAttachments(tenantId, ticketId, fourAttachments),
      ).toThrow(/A message cannot contain more than 3 attachments/);
    });

    it('sanitizes path traversal attempts in attachment filenames', () => {
      expect(() =>
        attachmentService.validateAndSanitizeAttachment(tenantId, ticketId, {
          originalName: '../../etc/passwd.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
        }),
      ).toThrow(/path traversal/);
    });

    it('rejects spoofed file headers via magic bytes inspection', () => {
      const fakePngBuffer = Buffer.from('NOT_A_REAL_PNG_HEADER_PAYLOAD');
      expect(() =>
        attachmentService.validateAndSanitizeAttachment(tenantId, ticketId, {
          originalName: 'fake.png',
          mimeType: 'image/png',
          sizeBytes: fakePngBuffer.length,
          buffer: fakePngBuffer,
        }),
      ).toThrow(/File header does not match declared PNG image format/);
    });
  });
});
