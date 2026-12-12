import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { MessagingService } from '../services/messaging.service.js';
import { MessagingAttachmentsService } from '../services/messaging-attachments.service.js';
import { MessagingPermissionGuard } from '../guards/messaging-permission.guard.js';
import { scanForAbuse } from '../utils/abuse-filter.util.js';

describe('Messaging Security Suite: Isolation, Abuse Filter, Privacy & Access Boundaries', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const GUARDIAN_USER = 'user-guardian-1';
  const GUARDIAN_CHILD_STUDENT_ID = 'student-child-1';
  const SECTION_ASSIGNED = 'section-class-7a';
  const SECTION_OTHER = 'section-class-10b';

  const ASSIGNED_TEACHER_USER = 'user-teacher-assigned';
  const UNRELATED_TEACHER_USER = 'user-teacher-unrelated';
  const PRINCIPAL_USER = 'user-principal';
  const OUTSIDER_USER = 'user-outsider';

  const GUARDIAN_ACTOR: AuthenticatedPrincipal = {
    userId: GUARDIAN_USER,
    tenantId: TENANT_A,
    role: 'GUARDIAN',
  };

  const ASSIGNED_TEACHER_ACTOR: AuthenticatedPrincipal = {
    userId: ASSIGNED_TEACHER_USER,
    tenantId: TENANT_A,
    role: 'TEACHER',
  };

  const PRINCIPAL_ACTOR: AuthenticatedPrincipal = {
    userId: PRINCIPAL_USER,
    tenantId: TENANT_A,
    role: 'PRINCIPAL',
  };

  const OUTSIDER_ACTOR: AuthenticatedPrincipal = {
    userId: OUTSIDER_USER,
    tenantId: TENANT_A,
    role: 'GUARDIAN',
  };

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockFieldEncryption: any;
  let mockGuardiansService: any;
  let mockStudentsService: any;
  let mockTeachersService: any;
  let mockNotificationsService: any;

  let messagingService: MessagingService;

  // In-memory data store for transactions
  let conversationsDb: any[] = [];
  let messagesDb: any[] = [];
  let reportsDb: any[] = [];
  let blocksDb: any[] = [];
  let configDb: any[] = [];

  beforeEach(() => {
    conversationsDb = [];
    messagesDb = [];
    reportsDb = [];
    blocksDb = [];
    configDb = [];

    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockFieldEncryption = {
      encryptField: vi.fn().mockImplementation((val: string) => `ENC:${val}`),
      decryptField: vi
        .fn()
        .mockImplementation((val: string) => (val.startsWith('ENC:') ? val.slice(4) : val)),
    };

    mockGuardiansService = {
      getLinkedStudentIdsForGuardian: vi
        .fn()
        .mockImplementation((tenantId: string, guardianUserId: string) => {
          if (guardianUserId === GUARDIAN_USER) {
            return Promise.resolve([GUARDIAN_CHILD_STUDENT_ID]);
          }
          return Promise.resolve([]);
        }),
    };

    mockStudentsService = {
      getStudentById: vi.fn().mockImplementation((tenantId: string, studentId: string) => {
        if (studentId === GUARDIAN_CHILD_STUDENT_ID) {
          return Promise.resolve({
            id: GUARDIAN_CHILD_STUDENT_ID,
            currentSectionId: SECTION_ASSIGNED,
          });
        }
        return Promise.resolve(null);
      }),
    };

    mockTeachersService = {
      getTeacherAssignedSectionIds: vi
        .fn()
        .mockImplementation((tenantId: string, teacherUserId: string) => {
          if (teacherUserId === ASSIGNED_TEACHER_USER) {
            return Promise.resolve([SECTION_ASSIGNED]);
          }
          if (teacherUserId === UNRELATED_TEACHER_USER) {
            return Promise.resolve([SECTION_OTHER]);
          }
          return Promise.resolve([]);
        }),
    };

    mockNotificationsService = {
      sendSms: vi.fn().mockResolvedValue({ status: 'SENT' }),
    };

    const mockTx: any = {
      conversation: {
        findFirst: vi.fn().mockImplementation(({ where }: any) => {
          return (
            conversationsDb.find((c) => {
              if (c.tenantId !== where.tenantId) return false;
              if (where.deletedAt === null && c.deletedAt !== null) return false;
              if (where.id && c.id !== where.id) return false;
              if (where.guardianUserId && c.guardianUserId !== where.guardianUserId) return false;
              if (where.staffUserId && c.staffUserId !== where.staffUserId) return false;
              if (where.studentId !== undefined && c.studentId !== where.studentId) return false;
              return true;
            }) || null
          );
        }),
        findUnique: vi.fn().mockImplementation(({ where }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const tenantId = where.tenantId_id?.tenantId || where.tenantId;
          return (
            conversationsDb.find(
              (c) => c.id === id && (!tenantId || c.tenantId === tenantId) && !c.deletedAt,
            ) || null
          );
        }),
        create: vi.fn().mockImplementation(({ data }: any) => {
          const rec = {
            id: `conv-${conversationsDb.length + 1}`,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          conversationsDb.push(rec);
          return rec;
        }),
        findMany: vi.fn().mockImplementation(({ where }: any) => {
          return conversationsDb.filter((c) => {
            if (c.tenantId !== where.tenantId) return false;
            if (where.deletedAt === null && c.deletedAt !== null) return false;
            if (where.OR) {
              const matches = where.OR.some((cond: any) => {
                if (cond.guardianUserId && c.guardianUserId === cond.guardianUserId) return true;
                if (cond.staffUserId && c.staffUserId === cond.staffUserId) return true;
                return false;
              });
              if (!matches) return false;
            }
            return true;
          });
        }),
        update: vi.fn().mockImplementation(({ where, data }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const conv = conversationsDb.find((c) => c.id === id);
          if (conv) Object.assign(conv, data);
          return conv;
        }),
      },
      conversationMessage: {
        create: vi.fn().mockImplementation(({ data }: any) => {
          const msg = {
            id: `msg-${messagesDb.length + 1}`,
            ...data,
            deletedAt: null,
            createdAt: new Date(),
            attachments: [],
          };
          messagesDb.push(msg);
          return msg;
        }),
        findUnique: vi.fn().mockImplementation(({ where }: any) => {
          const id = where.tenantId_id?.id || where.id;
          return messagesDb.find((m) => m.id === id && !m.deletedAt) || null;
        }),
        findMany: vi.fn().mockImplementation(({ where }: any) => {
          return messagesDb.filter((m) => {
            if (m.tenantId !== where.tenantId) return false;
            if (m.conversationId !== where.conversationId) return false;
            if (where.deletedAt === null && m.deletedAt !== null) return false;
            return true;
          });
        }),
        count: vi.fn().mockImplementation(({ where }: any) => {
          return messagesDb.filter((m) => {
            if (m.tenantId !== where.tenantId) return false;
            if (where.conversationId && m.conversationId !== where.conversationId) return false;
            if (where.senderUserId && m.senderUserId !== where.senderUserId) return false;
            if (where.createdAt?.gte && m.createdAt < where.createdAt.gte) return false;
            return true;
          }).length;
        }),
        update: vi.fn().mockImplementation(({ where, data }: any) => {
          const id = where.tenantId_id?.id;
          const msg = messagesDb.find((m) => m.id === id);
          if (msg) Object.assign(msg, data);
          return msg;
        }),
        deleteMany: vi.fn().mockImplementation(({ where }: any) => {
          const initialLen = messagesDb.length;
          messagesDb = messagesDb.filter((m) => {
            if (m.tenantId !== where.tenantId) return true;
            if (where.createdAt?.lt && m.createdAt >= where.createdAt.lt) return true;
            if (where.reports?.none?.status === 'PENDING') {
              const hasPendingReport = reportsDb.some(
                (r) => r.messageId === m.id && r.status === 'PENDING',
              );
              if (hasPendingReport) return true;
            }
            return false;
          });
          return { count: initialLen - messagesDb.length };
        }),
      },
      messageReport: {
        create: vi.fn().mockImplementation(({ data }: any) => {
          const rep = { id: `rep-${reportsDb.length + 1}`, ...data, createdAt: new Date() };
          reportsDb.push(rep);
          return rep;
        }),
        findFirst: vi.fn().mockImplementation(({ where }: any) => {
          return (
            reportsDb.find((r) => {
              if (r.tenantId !== where.tenantId) return false;
              if (where.conversationId && r.conversationId !== where.conversationId) return false;
              if (where.status && r.status !== where.status) return false;
              return true;
            }) || null
          );
        }),
        findUnique: vi.fn().mockImplementation(({ where }: any) => {
          const key = where.tenantId_id;
          return reportsDb.find((r) => r.id === key?.id && r.tenantId === key?.tenantId) || null;
        }),
        findMany: vi.fn().mockImplementation(({ where }: any) => {
          return reportsDb
            .filter(
              (r) => r.tenantId === where.tenantId && (!where.status || r.status === where.status),
            )
            .map((r) => ({
              ...r,
              message: messagesDb.find((m) => m.id === r.messageId),
            }));
        }),
        update: vi.fn().mockImplementation(({ where, data }: any) => {
          const rep = reportsDb.find((r) => r.id === where.tenantId_id?.id);
          if (rep) Object.assign(rep, data);
          return rep;
        }),
      },
      userBlock: {
        findFirst: vi.fn().mockImplementation(({ where }: any) => {
          return (
            blocksDb.find(
              (b) =>
                b.tenantId === where.tenantId &&
                ((b.blockerUserId === where.OR?.[0]?.blockerUserId &&
                  b.blockedUserId === where.OR?.[0]?.blockedUserId) ||
                  (b.blockerUserId === where.OR?.[1]?.blockerUserId &&
                    b.blockedUserId === where.OR?.[1]?.blockedUserId)),
            ) || null
          );
        }),
        create: vi.fn().mockImplementation(({ data }: any) => {
          const blk = { id: `blk-${blocksDb.length + 1}`, ...data, createdAt: new Date() };
          blocksDb.push(blk);
          return blk;
        }),
        upsert: vi.fn().mockImplementation(({ where, create, update }: any) => {
          const key = where.tenantId_blockerUserId_blockedUserId;
          let blk = blocksDb.find(
            (b) =>
              b.tenantId === key?.tenantId &&
              b.blockerUserId === key?.blockerUserId &&
              b.blockedUserId === key?.blockedUserId,
          );
          if (!blk) {
            blk = { id: `blk-${blocksDb.length + 1}`, ...create, createdAt: new Date() };
            blocksDb.push(blk);
          } else {
            Object.assign(blk, update);
          }
          return blk;
        }),
        deleteMany: vi.fn().mockImplementation(({ where }: any) => {
          blocksDb = blocksDb.filter(
            (b) =>
              !(
                b.tenantId === where.tenantId &&
                b.blockerUserId === where.blockerUserId &&
                b.blockedUserId === where.blockedUserId
              ),
          );
          return { count: 1 };
        }),
      },
      messagingConfig: {
        findUnique: vi.fn().mockImplementation(({ where }: any) => {
          return configDb.find((c) => c.tenantId === where.tenantId) || null;
        }),
        create: vi.fn().mockImplementation(({ data }: any) => {
          const cfg = { id: `cfg-1`, ...data };
          configDb.push(cfg);
          return cfg;
        }),
        upsert: vi.fn().mockImplementation(({ where, create, update }: any) => {
          let cfg = configDb.find((c) => c.tenantId === where.tenantId);
          if (!cfg) {
            cfg = { id: `cfg-1`, ...create };
            configDb.push(cfg);
          } else {
            Object.assign(cfg, update);
          }
          return cfg;
        }),
      },
      user: {
        findUnique: vi.fn().mockImplementation(({ where }: any) => {
          const id = where.tenantId_id?.id;
          if (id === ASSIGNED_TEACHER_USER || id === UNRELATED_TEACHER_USER) {
            return {
              id,
              tenantId: TENANT_A,
              fullName: 'Teacher Name',
              userRoles: [{ role: { name: 'TEACHER' } }],
            };
          }
          if (id === PRINCIPAL_USER) {
            return {
              id,
              tenantId: TENANT_A,
              fullName: 'Principal User',
              userRoles: [{ role: { name: 'PRINCIPAL' } }],
            };
          }
          return null;
        }),
        findMany: vi.fn().mockImplementation(({ where }: any) => {
          const ids: string[] = where.id?.in ?? [];
          return ids
            .map((id) => {
              if (id === GUARDIAN_USER) {
                return {
                  id,
                  fullName: 'Sultana Razia',
                  userRoles: [{ role: { name: 'GUARDIAN' } }],
                };
              }
              if (id === ASSIGNED_TEACHER_USER) {
                return {
                  id,
                  fullName: 'Abdullah Sir',
                  userRoles: [{ role: { name: 'TEACHER' } }],
                };
              }
              if (id === PRINCIPAL_USER) {
                return {
                  id,
                  fullName: 'Principal Rahman',
                  userRoles: [{ role: { name: 'PRINCIPAL' } }],
                };
              }
              return null;
            })
            .filter(Boolean);
        }),
      },
    };

    mockTenantDb = {
      run: vi.fn().mockImplementation((tenantId: string, cb: any) => cb(mockTx)),
    };

    const mockAttachmentsService = {
      uploadAttachment: vi.fn(),
      getDownloadStream: vi.fn(),
    };

    messagingService = new MessagingService(
      mockTenantDb,
      mockAuditService,
      mockFieldEncryption,
      mockAttachmentsService as any,
      mockStudentsService,
      mockGuardiansService,
      mockTeachersService,
      mockNotificationsService,
    );
  });

  describe('Relationship Authorization & Forgery Defenses', () => {
    it('rejects conversation initiation with unrelated teacher (forged recipient)', async () => {
      await expect(
        messagingService.getOrCreateConversation(
          TENANT_A,
          {
            recipientUserId: UNRELATED_TEACHER_USER,
            studentId: GUARDIAN_CHILD_STUDENT_ID,
            initialMessage: 'Hello unrelated teacher',
          },
          GUARDIAN_ACTOR,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows conversation initiation between guardian and teacher of assigned child section', async () => {
      const conv = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'Assalamu alaikum, how is my child doing?',
        },
        GUARDIAN_ACTOR,
      );

      expect(conv).toBeDefined();
      expect(conv.guardianUserId).toBe(GUARDIAN_USER);
      expect(conv.staffUserId).toBe(ASSIGNED_TEACHER_USER);
      expect(conversationsDb).toHaveLength(1);
      expect(messagesDb).toHaveLength(1);
    });

    it('prohibits arbitrary outsider from reading conversation messages', async () => {
      const conv = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'Private discussion',
        },
        GUARDIAN_ACTOR,
      );

      await expect(
        messagingService.getConversationMessages(TENANT_A, conv.id, {}, OUTSIDER_ACTOR),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks message sending if recipient has blocked sender', async () => {
      const conv = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'First message',
        },
        GUARDIAN_ACTOR,
      );

      // Teacher blocks guardian
      await messagingService.blockUser(
        TENANT_A,
        { blockedUserId: GUARDIAN_USER, reason: 'Harassment' },
        ASSIGNED_TEACHER_ACTOR,
      );

      // Guardian attempts to send message
      await expect(
        messagingService.sendMessage(
          TENANT_A,
          conv.id,
          { content: 'Second message' },
          GUARDIAN_ACTOR,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Content Privacy & Notification Safety (No PII/Message Leakage)', () => {
    it('encrypts message at rest using FieldEncryption and decrypts upon read by participant', async () => {
      const conv = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'Secret homework guidance',
        },
        GUARDIAN_ACTOR,
      );

      // Verify encryption at rest
      const storedMsg = messagesDb[0];
      expect(storedMsg.contentEncrypted).toBe('ENC:Secret homework guidance');

      // Verify authorized participant reads decrypted content
      const history = await messagingService.getConversationMessages(
        TENANT_A,
        conv.id,
        {},
        GUARDIAN_ACTOR,
      );
      expect(history.data[0]?.content).toBe('Secret homework guidance');
    });

    it('never leaks message text into SMS or notifications (strictly generic text)', async () => {
      // Disable quiet hours for daytime notification test
      configDb.push({
        id: 'cfg-test',
        tenantId: TENANT_A,
        quietHoursEnabled: false,
        quietHoursStartUtc: '16:00',
        quietHoursEndUtc: '01:00',
        retentionDays: 365,
        allowStudentMessaging: false,
        profanityFilterEnabled: true,
        customBlockedWords: [],
      });

      await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'Sensitive student health matter: fever 102F',
        },
        GUARDIAN_ACTOR,
      );

      expect(mockNotificationsService.sendSms).toHaveBeenCalledTimes(1);
      const callArgs = mockNotificationsService.sendSms.mock.calls[0];
      const smsPayload = callArgs[1];

      // CRITICAL: SMS must NOT contain 'fever', 'health', or any actual message body!
      expect(smsPayload.message).toBe(
        'Smart Campus: You have received a new message on the portal.',
      );
      expect(smsPayload.message).not.toContain('fever');
      expect(smsPayload.message).not.toContain('health');
    });
  });

  describe('Abuse Filter & Moderation Queue', () => {
    it('detects abusive content and flags message for moderation', async () => {
      await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'You are an idiot and a moron teacher',
        },
        GUARDIAN_ACTOR,
      );

      expect(messagesDb[0].isAbuseFlagged).toBe(true);
      expect(reportsDb).toHaveLength(1);
      expect(reportsDb[0].reason).toContain('AUTOMATED_PROFANITY_FILTER');
    });

    it('correctly checks bilingual profanity detection and leetspeak bypass attempts', () => {
      expect(scanForAbuse('You are an @sshole').isAbusive).toBe(true);
      expect(scanForAbuse('খানকির পোলা তুই').isAbusive).toBe(true);
      expect(scanForAbuse('Normal polite communication for school').isAbusive).toBe(false);
    });
  });

  describe('Admin Snooping Defense & Audited Reported-Message Review', () => {
    it('forbids Principal/Admin from reading conversation without an active report review path', async () => {
      // Normal conversation without report
      const conv = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'Private parent-teacher conference details',
        },
        GUARDIAN_ACTOR,
      );

      // Principal attempts direct read -> FORBIDDEN!
      await expect(
        messagingService.getConversationMessages(TENANT_A, conv.id, {}, PRINCIPAL_ACTOR),
      ).rejects.toThrow(ForbiddenException);
    });

    it('permits Principal review ONLY when user files formal report, and audits access', async () => {
      const conv = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'Reportable offensive message',
        },
        GUARDIAN_ACTOR,
      );

      const msgId = messagesDb[0].id;

      // Teacher reports the message
      await messagingService.reportMessage(
        TENANT_A,
        conv.id,
        msgId,
        { reason: 'Severe harassment' },
        ASSIGNED_TEACHER_ACTOR,
      );

      // Now Principal reads via audited moderation path
      const history = await messagingService.getConversationMessages(
        TENANT_A,
        conv.id,
        {},
        PRINCIPAL_ACTOR,
      );
      expect(history.data).toHaveLength(1);
      expect(mockAuditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: 'ADMIN_REPORT_REVIEW_ACCESS',
          entityType: 'Conversation',
          entityId: conv.id,
        }),
      );
    });
  });

  describe('Data Retention & Multi-Tenant Isolation', () => {
    it('retention cleanup deletes expired messages older than policy window', async () => {
      // Message created 400 days ago
      const oldDate = new Date(Date.now() - 400 * 86400000);
      messagesDb.push({
        id: 'msg-old',
        tenantId: TENANT_A,
        conversationId: 'conv-1',
        senderUserId: GUARDIAN_USER,
        contentEncrypted: 'ENC:old',
        createdAt: oldDate,
        deletedAt: null,
      });

      // Message created today
      messagesDb.push({
        id: 'msg-new',
        tenantId: TENANT_A,
        conversationId: 'conv-1',
        senderUserId: GUARDIAN_USER,
        contentEncrypted: 'ENC:new',
        createdAt: new Date(),
        deletedAt: null,
      });

      const res = await messagingService.cleanupExpiredMessages(TENANT_A);
      expect(res.deletedCount).toBe(1);
      expect(messagesDb.some((m) => m.id === 'msg-old')).toBe(false);
      expect(messagesDb.some((m) => m.id === 'msg-new')).toBe(true);
    });

    it('retention cleanup preserves messages with pending abuse reports (evidence preservation)', async () => {
      const oldDate = new Date(Date.now() - 400 * 86400000);
      const reportedOldMsg = {
        id: 'msg-reported-old',
        tenantId: TENANT_A,
        conversationId: 'conv-1',
        senderUserId: GUARDIAN_USER,
        contentEncrypted: 'ENC:threat',
        createdAt: oldDate,
        deletedAt: null,
      };
      messagesDb.push(reportedOldMsg);

      reportsDb.push({
        id: 'rep-pending-1',
        tenantId: TENANT_A,
        messageId: 'msg-reported-old',
        status: 'PENDING',
      });

      const res = await messagingService.cleanupExpiredMessages(TENANT_A);
      expect(res.deletedCount).toBe(0);
      expect(messagesDb.some((m) => m.id === 'msg-reported-old')).toBe(true);
    });

    it('rejects message reports from non-participants (IDOR mitigation)', async () => {
      const conv = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'Private discussion',
        },
        GUARDIAN_ACTOR,
      );

      const msg = messagesDb.find((m) => m.conversationId === conv.id);

      // Outsider actor (not guardian, not assigned teacher) attempts to report
      await expect(
        messagingService.reportMessage(
          TENANT_A,
          conv.id,
          msg.id,
          { reason: 'Frivolous report to trigger admin review' },
          OUTSIDER_ACTOR,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('scanForAbuse detects zero-width and delimiter-spaced evasive profanities', () => {
      // Zero-width characters inside Bangla slur
      const zwBangla = 'হা\u200Cরা\u200Dমি';
      const res1 = scanForAbuse(zwBangla);
      expect(res1.isAbusive).toBe(true);
      expect(res1.matchedTerms).toContain('হারামি');

      // Delimiter-spaced English profanity
      const spacedEnglish = 'f.u.c.k';
      const res2 = scanForAbuse(spacedEnglish);
      expect(res2.isAbusive).toBe(true);
      expect(res2.matchedTerms).toContain('fuck');
    });

    it('maintains strict cross-tenant isolation: Tenant B cannot access Tenant A conversation', async () => {
      const convA = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'Tenant A confidential conversation',
        },
        GUARDIAN_ACTOR,
      );

      const TENANT_B_ACTOR: AuthenticatedPrincipal = {
        userId: GUARDIAN_USER,
        tenantId: TENANT_B,
        role: 'GUARDIAN',
      };

      await expect(
        messagingService.getConversationMessages(TENANT_B, convA.id, {}, TENANT_B_ACTOR),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Moderation Queue, Enforcement Actions & Attachments Secret Hygiene', () => {
    it('returns filtered, paginated, actor-enriched moderation queue with summary counts', async () => {
      const conv = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'You are an idiot teacher',
        },
        GUARDIAN_ACTOR,
      );

      // Add a second benign message and manually report it, then dismiss it
      const sent2 = await messagingService.sendMessage(
        TENANT_A,
        conv.id,
        { content: 'Follow-up schedule note' },
        GUARDIAN_ACTOR,
      );
      const rep2 = await messagingService.reportMessage(
        TENANT_A,
        conv.id,
        sent2.id,
        { reason: 'False positive check' },
        ASSIGNED_TEACHER_ACTOR,
      );
      await messagingService.reviewReport(
        TENANT_A,
        rep2.id,
        { status: 'DISMISSED', actionTaken: 'NONE' },
        PRINCIPAL_ACTOR,
      );

      const pendingRes = await messagingService.listModerationQueue(TENANT_A, PRINCIPAL_ACTOR, {
        status: 'PENDING',
        page: 1,
        limit: 10,
      });

      expect(pendingRes.summary).toEqual({
        pending: 1,
        reviewed: 0,
        actionTaken: 0,
        dismissed: 1,
        total: 2,
      });
      expect(pendingRes.data).toHaveLength(1);
      expect(pendingRes.data[0]?.reporter?.fullName).toBe('Sultana Razia');
      expect(pendingRes.data[0]?.message?.sender?.fullName).toBe('Sultana Razia');
      expect(pendingRes.data[0]?.message?.content).toBe('You are an idiot teacher');

      const dismissedSearch = await messagingService.listModerationQueue(
        TENANT_A,
        PRINCIPAL_ACTOR,
        { status: 'DISMISSED', search: 'schedule' },
      );
      expect(dismissedSearch.data).toHaveLength(1);
      expect(dismissedSearch.data[0]?.reporter?.fullName).toBe('Abdullah Sir');
    });

    it('enforces USER_BLOCKED action on conversation + userBlock table and prevents duplicate review', async () => {
      const conv = await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'Abusive harassment message',
        },
        GUARDIAN_ACTOR,
      );
      const msg = messagesDb.find((m) => m.conversationId === conv.id);
      const rep = await messagingService.reportMessage(
        TENANT_A,
        conv.id,
        msg.id,
        { reason: 'Repeated harassment' },
        ASSIGNED_TEACHER_ACTOR,
      );

      const reviewRes = await messagingService.reviewReport(
        TENANT_A,
        rep.id,
        { status: 'ACTION_TAKEN', actionTaken: 'USER_BLOCKED', notes: 'Persistent abuse' },
        PRINCIPAL_ACTOR,
      );
      expect(reviewRes).toEqual({
        success: true,
        status: 'ACTION_TAKEN',
        actionTaken: 'USER_BLOCKED',
      });

      expect(conversationsDb[0].isBlocked).toBe(true);
      expect(blocksDb).toHaveLength(1);
      expect(blocksDb[0].blockedUserId).toBe(GUARDIAN_USER);
      expect(messagesDb[0].moderationStatus).toBe('BLOCKED');

      // Negative test: re-reviewing finalized report is rejected
      await expect(
        messagingService.reviewReport(
          TENANT_A,
          rep.id,
          { status: 'DISMISSED', actionTaken: 'NONE' },
          PRINCIPAL_ACTOR,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects Tenant B moderator trying to review Tenant A report (cross-tenant isolation)', async () => {
      await messagingService.getOrCreateConversation(
        TENANT_A,
        {
          recipientUserId: ASSIGNED_TEACHER_USER,
          studentId: GUARDIAN_CHILD_STUDENT_ID,
          initialMessage: 'You are an idiot',
        },
        GUARDIAN_ACTOR,
      );
      const repId = reportsDb[0].id;
      const tenantBPrincipal: AuthenticatedPrincipal = {
        userId: 'user-principal-b',
        tenantId: TENANT_B,
        role: 'PRINCIPAL',
      };

      await expect(
        messagingService.reviewReport(
          TENANT_B,
          repId,
          { status: 'ACTION_TAKEN', actionTaken: 'MESSAGE_DELETED' },
          tenantBPrincipal,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('denies TEACHER or GUARDIAN from message.moderate permission on MessagingPermissionGuard', () => {
      const reflector = {
        getAllAndOverride: vi.fn().mockReturnValue('message.moderate'),
      } as any;
      const guard = new MessagingPermissionGuard(reflector);

      const makeCtx = (user: AuthenticatedPrincipal) =>
        ({
          getHandler: () => ({}),
          getClass: () => ({}),
          switchToHttp: () => ({ getRequest: () => ({ user }) }),
        }) as any;

      expect(() => guard.canActivate(makeCtx(GUARDIAN_ACTOR))).toThrow(ForbiddenException);
      expect(() => guard.canActivate(makeCtx(ASSIGNED_TEACHER_ACTOR))).toThrow(ForbiddenException);
      expect(guard.canActivate(makeCtx(PRINCIPAL_ACTOR))).toBe(true);
    });

    it('requires configured jwtAccessSecret in MessagingAttachmentsService (no hardcoded fallback)', () => {
      const emptyConfig = { get: vi.fn().mockReturnValue(undefined) } as any;
      expect(() => new MessagingAttachmentsService(mockTenantDb, emptyConfig)).toThrow(
        'JWT_ACCESS_SECRET must be configured',
      );

      const validConfig = {
        get: vi.fn().mockReturnValue({ unwrap: () => 'test-signing-secret-at-least-32-chars!!' }),
      } as any;
      const attSvc = new MessagingAttachmentsService(mockTenantDb, validConfig);
      const url = attSvc.generateSignedAttachmentUrl(TENANT_A, 'att-1');
      expect(url).toContain('/api/v1/messaging/attachments/att-1/download?');
      expect(url).not.toContain('tenantId=');
    });
  });
});
