import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TicketCategory, TicketPriority, TicketSenderType, TicketStatus } from '@prisma/client';
import { TenantSupportService } from '../services/tenant-support.service.js';
import { PlatformSupportService } from '../services/platform-support.service.js';
import { SupportSlaService } from '../services/support-sla.service.js';
import { SupportPermissionGuard } from '../guards/support-permission.guard.js';
import { TenantSupportController } from '../controllers/tenant-support.controller.js';
import { createTicketSchema } from '../dto/create-ticket.dto.js';
import { tenantCreateTicketMessageSchema } from '../dto/ticket-message.dto.js';

describe('Support Tickets Security & Isolation Tests', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';
  const TICKET_ID_A = '33333333-3333-3333-3333-333333333333';
  const AGENT_ID = '44444444-4444-4444-4444-444444444444';
  const CREATOR_ID = '55555555-5555-5555-5555-555555555555';

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockEventBus: any;
  let mockSlaService: any;
  let mockAttachmentService: any;
  let mockTokenService: any;

  beforeEach(() => {
    mockTenantDb = {
      run: vi.fn(),
      runPlatform: vi.fn(),
    };
    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };
    mockEventBus = {
      emit: vi.fn().mockResolvedValue(undefined),
    };
    mockSlaService = {
      calculateSlaDeadlines: vi.fn().mockReturnValue({
        slaTargetFirstResponseAt: new Date(Date.now() + 4 * 3600 * 1000),
        slaTargetResolutionAt: new Date(Date.now() + 24 * 3600 * 1000),
      }),
      checkAndFlagSlaBreaches: vi.fn(),
    };
    mockAttachmentService = {
      validateAttachments: vi.fn().mockReturnValue([]),
    };
    mockTokenService = {
      generateAccessToken: vi.fn().mockReturnValue('mock-jwt-impersonation-token'),
    };
  });

  describe('1. Cross-Tenant Ticket Isolation', () => {
    it('prevents Tenant B from retrieving Tenant A tickets (NotFoundException)', async () => {
      const mockTx = {
        supportTicket: {
          findUnique: vi.fn().mockResolvedValue(null), // Row-level boundary filters out Tenant A
        },
      };

      mockTenantDb.run = vi.fn().mockImplementation((tenantId, cb) => {
        expect(tenantId).toBe(TENANT_B);
        return cb(mockTx);
      });

      const service = new TenantSupportService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockSlaService,
        mockAttachmentService,
      );

      await expect(service.getTicketDetails(TENANT_B, TICKET_ID_A)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('2. Internal Notes Confidentiality', () => {
    it('strictly hides internal notes from tenant ticket view', async () => {
      let messageQueryFilter: any;

      const mockTx = {
        supportTicket: {
          findUnique: vi.fn().mockImplementation((args) => {
            messageQueryFilter = args.include?.messages?.where;
            return Promise.resolve({
              id: TICKET_ID_A,
              tenantId: TENANT_A,
              ticketNumber: 'TCK-202611-00001',
              subject: 'Gradebook Sync Error',
              status: TicketStatus.OPEN,
              messages: [
                {
                  id: 'msg-1',
                  senderType: TicketSenderType.TENANT_USER,
                  content: 'Grades are not displaying',
                  isInternalNote: false,
                },
              ],
            });
          }),
        },
      };

      mockTenantDb.run = vi.fn().mockImplementation((tenantId, cb) => cb(mockTx));

      const service = new TenantSupportService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockSlaService,
        mockAttachmentService,
      );

      const result = await service.getTicketDetails(TENANT_A, TICKET_ID_A);

      // Verify that query filter explicitly demanded isInternalNote: false
      expect(messageQueryFilter).toEqual({ isInternalNote: false });
      expect(result.messages).toHaveLength(1);
      expect(result.messages.every((m: any) => !m.isInternalNote)).toBe(true);
    });

    it('returns internal notes when platform support agent inspects ticket', async () => {
      const mockTicket = {
        id: TICKET_ID_A,
        tenantId: TENANT_A,
        ticketNumber: 'TCK-202611-00001',
        messages: [
          { id: 'msg-1', content: 'Customer issue', isInternalNote: false },
          { id: 'note-1', content: 'Agent private investigation note', isInternalNote: true },
        ],
      };

      const mockTx = {
        supportTicket: {
          findUnique: vi.fn().mockResolvedValue(mockTicket),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts, cb) => cb(mockTx));

      const platformService = new PlatformSupportService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockAttachmentService,
        mockTokenService,
      );

      const result = await platformService.getTicketDetails(TICKET_ID_A);

      expect(result.messages).toHaveLength(2);
      expect(result.messages.some((m) => m.isInternalNote)).toBe(true);
    });
  });

  describe('3. Student and Guardian Access Block', () => {
    it('blocks student role from accessing support tickets with ForbiddenException', () => {
      const mockReflector = {
        getAllAndOverride: vi.fn().mockReturnValue('support.create'),
      };
      const guard = new SupportPermissionGuard(mockReflector as any);

      const mockContext: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: {
              userId: 'student-uuid-1',
              tenantId: TENANT_A,
              role: 'STUDENT',
              permissions: ['support.create'],
            },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      };

      expect(() => guard.canActivate(mockContext)).toThrow(
        'Students and guardians cannot create or access platform support tickets',
      );
    });

    it('blocks guardian role from accessing support tickets with ForbiddenException', () => {
      const mockReflector = {
        getAllAndOverride: vi.fn().mockReturnValue('support.read'),
      };
      const guard = new SupportPermissionGuard(mockReflector as any);

      const mockContext: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: {
              userId: 'guardian-uuid-1',
              tenantId: TENANT_A,
              role: 'GUARDIAN',
            },
          }),
        }),
        getHandler: () => ({}),
        getClass: () => ({}),
      };

      expect(() => guard.canActivate(mockContext)).toThrow(
        'Students and guardians cannot create or access platform support tickets',
      );
    });
  });

  describe('4. Ticket-Linked Support Agent Impersonation & Audit Trail', () => {
    it('requires a written reason of at least 10 characters linking to ticket context', async () => {
      const platformService = new PlatformSupportService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockAttachmentService,
        mockTokenService,
      );

      // Short reasons rejected
      await expect(
        platformService.startTicketImpersonation(
          TICKET_ID_A,
          { reason: 'fix error' }, // Only 9 chars
          AGENT_ID,
        ),
      ).rejects.toThrow();
    });

    it('creates time-limited, read-only impersonation session linked to ticket and audits in tenant hash chain', async () => {
      const mockTicket = {
        id: TICKET_ID_A,
        tenantId: TENANT_A,
        ticketNumber: 'TCK-202611-00001',
        creatorUserId: CREATOR_ID,
        tenant: { id: TENANT_A, status: 'ACTIVE' },
      };

      const mockTargetUser = {
        id: CREATOR_ID,
        tenantId: TENANT_A,
        userRoles: [{ role: { name: 'ADMIN' } }],
      };

      const mockSession = {
        id: 'session-uuid-1',
        ticketId: TICKET_ID_A,
        tenantId: TENANT_A,
        isReadOnly: true,
      };

      const mockTx = {
        supportTicket: {
          findUnique: vi.fn().mockResolvedValue(mockTicket),
        },
        user: {
          findFirst: vi.fn().mockResolvedValue(mockTargetUser),
        },
        impersonationSession: {
          create: vi.fn().mockResolvedValue(mockSession),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts, cb) => cb(mockTx));

      const platformService = new PlatformSupportService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockAttachmentService,
        mockTokenService,
      );

      const result = await platformService.startTicketImpersonation(
        TICKET_ID_A,
        {
          reason: 'Investigating database sync failure on attendance module',
          durationMinutes: 15,
        },
        AGENT_ID,
        '10.0.0.1',
      );

      expect(result.sessionId).toBe('session-uuid-1');
      expect(result.ticketId).toBe(TICKET_ID_A);
      expect(result.isReadOnly).toBe(true);

      // Verify token carries isReadOnly and isImpersonating flags
      expect(mockTokenService.generateAccessToken).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: CREATOR_ID,
          tenantId: TENANT_A,
          isImpersonating: true,
          isReadOnly: true,
          impersonatedBy: AGENT_ID,
        }),
        15 * 60,
      );

      // Verify recorded in tenant audit log chain
      expect(mockAuditService.record).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          tenantId: TENANT_A,
          userId: CREATOR_ID,
          action: 'SUPPORT_IMPERSONATION_STARTED',
          entityType: 'impersonation_sessions',
          entityId: 'session-uuid-1',
          newValues: expect.objectContaining({
            ticketId: TICKET_ID_A,
            impersonatedBy: AGENT_ID,
            isReadOnly: true,
          }),
        }),
      );

      // Verify event emitted
      expect(mockEventBus.emit).toHaveBeenCalled();
    });

    it('rejects startTicketImpersonation on RESOLVED or CLOSED support tickets', async () => {
      const mockResolvedTicket = {
        id: TICKET_ID_A,
        tenantId: TENANT_A,
        ticketNumber: 'TCK-202611-00001',
        creatorUserId: CREATOR_ID,
        status: TicketStatus.RESOLVED, // Closed / resolved
        tenant: { id: TENANT_A, status: 'ACTIVE' },
      };

      const mockTx = {
        supportTicket: {
          findUnique: vi.fn().mockResolvedValue(mockResolvedTicket),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts, cb) => cb(mockTx));

      const platformService = new PlatformSupportService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockAttachmentService,
        mockTokenService,
      );

      await expect(
        platformService.startTicketImpersonation(
          TICKET_ID_A,
          {
            reason: 'Investigating issue on resolved ticket without tenant active request',
            durationMinutes: 15,
          },
          AGENT_ID,
          '10.0.0.1',
        ),
      ).rejects.toThrow('Impersonation is strictly limited to active tickets');
    });
  });

  describe('5. SLA Breach Detection Worker', () => {
    it('detects and flags first response and resolution SLA breaches on time-travel fixture', async () => {
      const now = new Date('2026-11-21T16:00:00.000Z');

      const breachedResponseTicket = {
        id: 'ticket-breached-1',
        tenantId: TENANT_A,
        ticketNumber: 'TCK-202611-00001',
        slaTargetFirstResponseAt: new Date(now.getTime() - 2 * 3600 * 1000), // 2 hours overdue
        firstRespondedAt: null,
        slaFirstResponseBreached: false,
      };

      const breachedResolutionTicket = {
        id: 'ticket-breached-2',
        tenantId: TENANT_A,
        ticketNumber: 'TCK-202611-00002',
        slaTargetResolutionAt: new Date(now.getTime() - 5 * 3600 * 1000), // 5 hours overdue
        resolvedAt: null,
        slaResolutionBreached: false,
      };

      const mockTx = {
        supportTicket: {
          findMany: vi
            .fn()
            .mockResolvedValueOnce([breachedResponseTicket]) // First call for response breaches
            .mockResolvedValueOnce([breachedResolutionTicket]), // Second call for resolution breaches
          update: vi.fn().mockResolvedValue({}),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts, cb) => cb(mockTx));

      const realSlaService = new SupportSlaService(mockTenantDb, mockAuditService, mockEventBus);

      const result = await realSlaService.checkAndFlagSlaBreaches(now);

      expect(result.firstResponseBreaches).toBe(1);
      expect(result.resolutionBreaches).toBe(1);

      // Verify first response breach marked
      expect(mockTx.supportTicket.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ticket-breached-1' },
          data: expect.objectContaining({ slaFirstResponseBreached: true }),
        }),
      );

      // Verify resolution breach marked
      expect(mockTx.supportTicket.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ticket-breached-2' },
          data: expect.objectContaining({ slaResolutionBreached: true }),
        }),
      );

      // Verify domain events emitted for both breaches
      expect(mockEventBus.emit).toHaveBeenCalledTimes(2);
    });
  });

  describe('6. Satisfaction Rating Rules', () => {
    it('forbids submitting rating on an unresolved ticket', async () => {
      const mockTx = {
        supportTicket: {
          findUnique: vi.fn().mockResolvedValue({
            id: TICKET_ID_A,
            tenantId: TENANT_A,
            status: TicketStatus.OPEN, // Not resolved or closed
            satisfactionRating: null,
          }),
        },
      };

      mockTenantDb.run = vi.fn().mockImplementation((tenantId, cb) => cb(mockTx));

      const service = new TenantSupportService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockSlaService,
        mockAttachmentService,
      );

      await expect(
        service.rateSatisfaction(TENANT_A, TICKET_ID_A, { rating: 5 }, CREATOR_ID),
      ).rejects.toThrow('Satisfaction rating can only be submitted after ticket resolution');
    });

    it('forbids duplicate rating submission', async () => {
      const mockTx = {
        supportTicket: {
          findUnique: vi.fn().mockResolvedValue({
            id: TICKET_ID_A,
            tenantId: TENANT_A,
            status: TicketStatus.RESOLVED,
            satisfactionRating: 4, // Already rated
          }),
        },
      };

      mockTenantDb.run = vi.fn().mockImplementation((tenantId, cb) => cb(mockTx));

      const service = new TenantSupportService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockSlaService,
        mockAttachmentService,
      );

      await expect(
        service.rateSatisfaction(TENANT_A, TICKET_ID_A, { rating: 5 }, CREATOR_ID),
      ).rejects.toThrow('A satisfaction rating has already been submitted for this ticket');
    });
  });

  describe('7. Reopening Resolved Tickets on Customer Reply', () => {
    it('reopens a RESOLVED support ticket to IN_PROGRESS when customer posts a new reply', async () => {
      let updatedStatus: TicketStatus | undefined;

      const mockTx = {
        supportTicket: {
          findUnique: vi.fn().mockResolvedValue({
            id: TICKET_ID_A,
            tenantId: TENANT_A,
            ticketNumber: 'TCK-202611-00001',
            status: TicketStatus.RESOLVED,
          }),
          update: vi.fn().mockImplementation(({ data }) => {
            updatedStatus = data.status;
            return Promise.resolve({ id: TICKET_ID_A, ...data });
          }),
        },
        supportTicketMessage: {
          create: vi.fn().mockResolvedValue({
            id: 'msg-reply-1',
            ticketId: TICKET_ID_A,
            tenantId: TENANT_A,
            content: 'The bug is still happening for student #12!',
            isInternalNote: false,
          }),
        },
      };

      mockTenantDb.run = vi.fn().mockImplementation((tenantId, cb) => cb(mockTx));

      const service = new TenantSupportService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockSlaService,
        mockAttachmentService,
      );

      await service.postMessage(
        TENANT_A,
        TICKET_ID_A,
        { content: 'The bug is still happening for student #12!', attachments: [] },
        CREATOR_ID,
      );

      expect(updatedStatus).toBe(TicketStatus.IN_PROGRESS);
    });
  });

  describe('8. Strict DTO Allowlists & Controller Query Validation', () => {
    it('rejects unknown fields in createTicketSchema and blocks isInternalNote in tenantCreateTicketMessageSchema', () => {
      const badTicket = createTicketSchema.safeParse({
        category: TicketCategory.TECHNICAL,
        priority: TicketPriority.HIGH,
        subject: 'Attendance sync issue',
        description: 'Detailed description of the problem spanning ten characters.',
        tenantId: TENANT_B, // unknown field forbidden by .strict()
      });
      expect(badTicket.success).toBe(false);

      const badMsg = tenantCreateTicketMessageSchema.safeParse({
        content: 'Customer reply attempt',
        isInternalNote: true, // forbidden for tenant users
      });
      expect(badMsg.success).toBe(false);
    });

    it('TenantSupportController converts invalid status/category query and invalid bodies to BadRequestException', async () => {
      const mockService = {
        createTicket: vi.fn(),
        listTickets: vi.fn(),
        getTicketDetails: vi.fn(),
        postMessage: vi.fn(),
        rateSatisfaction: vi.fn(),
      } as any;

      const controller = new TenantSupportController(mockService);

      await expect(
        controller.listTickets({ status: 'BOGUS_STATUS' }, { user: { tenantId: TENANT_A } } as any),
      ).rejects.toThrow(BadRequestException);

      await expect(
        controller.createTicket({ subject: 'hi', description: 'short' }, {
          user: { tenantId: TENANT_A, userId: CREATOR_ID },
        } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
