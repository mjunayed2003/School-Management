import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { ComplaintsService } from '../services/complaints.service.js';
import { ComplaintsPermissionGuard } from '../guards/complaints-permission.guard.js';

describe('Complaints & Suggestions Security Suite: Anonymous Tracking, Privacy & SLA', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const AUTH_STUDENT_USER = 'user-student-1';
  const OTHER_STUDENT_USER = 'user-student-2';
  const ADMIN_USER = 'user-admin-1';

  const AUTH_STUDENT_ACTOR: AuthenticatedPrincipal = {
    userId: AUTH_STUDENT_USER,
    tenantId: TENANT_A,
    role: 'STUDENT',
  };

  const OTHER_STUDENT_ACTOR: AuthenticatedPrincipal = {
    userId: OTHER_STUDENT_USER,
    tenantId: TENANT_A,
    role: 'STUDENT',
  };

  const ADMIN_ACTOR: AuthenticatedPrincipal = {
    userId: ADMIN_USER,
    tenantId: TENANT_A,
    role: 'ADMIN',
  };

  let mockTenantDb: any;
  let mockAuditService: any;
  let complaintsService: ComplaintsService;

  let complaintsDb: any[] = [];
  let notesDb: any[] = [];

  beforeEach(() => {
    complaintsDb = [];
    notesDb = [];

    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    const mockTx: any = {
      complaint: {
        create: vi.fn().mockImplementation(({ data }: any) => {
          const rec = {
            id: `cmp-${complaintsDb.length + 1}`,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
            attachments: [],
            notes: [],
          };
          complaintsDb.push(rec);
          return rec;
        }),
        findUnique: vi.fn().mockImplementation(({ where }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const tenantId =
            where.tenantId_id?.tenantId || where.tenantId_trackingCode?.tenantId || where.tenantId;
          const trackingCode = where.tenantId_trackingCode?.trackingCode || where.trackingCode;

          return (
            complaintsDb.find((c) => {
              if (tenantId && c.tenantId !== tenantId) return false;
              if (c.deletedAt) return false;
              if (id && c.id !== id) return false;
              if (trackingCode && c.trackingCode !== trackingCode) return false;
              return true;
            }) || null
          );
        }),
        findMany: vi.fn().mockImplementation(({ where }: any) => {
          return complaintsDb.filter((c) => {
            if (c.tenantId !== where.tenantId) return false;
            if (c.deletedAt) return false;
            if (where.submitterUserId && c.submitterUserId !== where.submitterUserId) return false;
            if (where.status && c.status !== where.status) return false;
            if (where.category && c.category !== where.category) return false;
            if (where.priority && c.priority !== where.priority) return false;
            if (where.type && c.type !== where.type) return false;
            return true;
          });
        }),
        count: vi.fn().mockImplementation(({ where }: any) => {
          return complaintsDb.filter((c) => {
            if (c.tenantId !== where.tenantId) return false;
            if (c.deletedAt) return false;
            return true;
          }).length;
        }),
        update: vi.fn().mockImplementation(({ where, data }: any) => {
          const id = where.tenantId_id?.id;
          const cmp = complaintsDb.find((c) => c.id === id);
          if (cmp) Object.assign(cmp, data, { updatedAt: new Date() });
          return cmp;
        }),
      },
      complaintNote: {
        create: vi.fn().mockImplementation(({ data }: any) => {
          const note = {
            id: `note-${notesDb.length + 1}`,
            ...data,
            createdAt: new Date(),
          };
          notesDb.push(note);
          const parent = complaintsDb.find((c) => c.id === data.complaintId);
          if (parent) {
            parent.notes = parent.notes || [];
            parent.notes.push(note);
          }
          return note;
        }),
      },
      user: {
        findUnique: vi.fn().mockImplementation(({ where }: any) => {
          const id = where.tenantId_id?.id;
          const tenantId = where.tenantId_id?.tenantId;
          if (tenantId !== TENANT_A) return null;
          if (id === AUTH_STUDENT_USER) return { id, fullName: 'Tasnim Student', deletedAt: null };
          if (id === OTHER_STUDENT_USER) return { id, fullName: 'Rafi Student', deletedAt: null };
          if (id === ADMIN_USER) return { id, fullName: 'Principal Rahman', deletedAt: null };
          return null;
        }),
        findMany: vi.fn().mockImplementation(({ where }: any) => {
          if (where.tenantId !== TENANT_A) return [];
          const ids: string[] = where.id?.in ?? [];
          return ids
            .map((id) => {
              if (id === AUTH_STUDENT_USER) return { id, fullName: 'Tasnim Student' };
              if (id === OTHER_STUDENT_USER) return { id, fullName: 'Rafi Student' };
              if (id === ADMIN_USER) return { id, fullName: 'Principal Rahman' };
              return null;
            })
            .filter(Boolean);
        }),
      },
    };

    mockTenantDb = {
      run: vi.fn().mockImplementation((tenantId: string, cb: any) => cb(mockTx)),
    };

    complaintsService = new ComplaintsService(mockTenantDb, mockAuditService);
  });

  describe('Anonymous Submission & Privacy Protections', () => {
    it('creates anonymous complaint with zero submitter PII or IP address stored', async () => {
      const res = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'INFRASTRUCTURE',
          title: 'Broken desk in Room 204',
          description: 'Two desks are damaged and unstable.',
          isAnonymous: true,
          priority: 'NORMAL',
        },
        undefined, // No authenticated principal
      );

      expect(res.trackingCode).toMatch(/^CMP-[A-F0-9]{16}$/);

      const stored = complaintsDb[0];
      expect(stored.isAnonymous).toBe(true);
      expect(stored.submitterUserId).toBeNull();
      expect(stored.submitterRole).toBeNull();

      // Audit log must also not leak submitter userId
      expect(mockAuditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          userId: null,
          actorRole: null,
        }),
      );
    });

    it('allows anonymous submitter to track status via trackingCode without seeing internal investigation notes', async () => {
      const created = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'SUGGESTION',
          category: 'CANTEEN',
          title: 'Healthy food options',
          description: 'Please add fresh fruits to the cafeteria.',
          isAnonymous: true,
        },
        undefined,
      );

      // Staff adds an internal investigation note
      await complaintsService.addInternalNote(
        TENANT_A,
        created.id,
        {
          note: 'Investigated catering contract. Vendor cannot supply fruits until next month.',
          isInternal: true,
        },
        ADMIN_ACTOR,
      );

      // Public status lookup via trackingCode
      const publicStatus = await complaintsService.getPublicStatus(TENANT_A, created.trackingCode);
      expect(publicStatus.trackingCode).toBe(created.trackingCode);
      expect(publicStatus.status).toBe('OPEN');
      expect(publicStatus.title).toBe('Healthy food options');

      // Ensure no notes, investigator names, or internal data are exposed
      expect((publicStatus as any).notes).toBeUndefined();
      expect((publicStatus as any).submitterUserId).toBeUndefined();
    });
  });

  describe('Access Control & IDOR Protections', () => {
    it('prevents non-admin user from viewing other users private complaints', async () => {
      const created = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'ACADEMIC',
          title: 'Marking discrepancy',
          description: 'Review requested on term test.',
          isAnonymous: false,
        },
        AUTH_STUDENT_ACTOR,
      );

      // Other student tries to access it
      await expect(
        complaintsService.getComplaintById(TENANT_A, created.id, OTHER_STUDENT_ACTOR),
      ).rejects.toThrow(ForbiddenException);
    });

    it('strips internal notes when original non-admin submitter reads their own complaint', async () => {
      const created = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'ACADEMIC',
          title: 'Marking discrepancy',
          description: 'Review requested on term test.',
          isAnonymous: false,
        },
        AUTH_STUDENT_ACTOR,
      );

      await complaintsService.addInternalNote(
        TENANT_A,
        created.id,
        {
          note: 'Confidential staff assessment note',
          isInternal: true,
        },
        ADMIN_ACTOR,
      );

      const view = await complaintsService.getComplaintById(
        TENANT_A,
        created.id,
        AUTH_STUDENT_ACTOR,
      );
      expect(view.notes).toHaveLength(0); // internal note stripped
    });

    it('displays internal notes to administrator', async () => {
      const created = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'ACADEMIC',
          title: 'Marking discrepancy',
          description: 'Review requested on term test.',
          isAnonymous: false,
        },
        AUTH_STUDENT_ACTOR,
      );

      await complaintsService.addInternalNote(
        TENANT_A,
        created.id,
        {
          note: 'Confidential staff assessment note',
          isInternal: true,
        },
        ADMIN_ACTOR,
      );

      const view = await complaintsService.getComplaintById(TENANT_A, created.id, ADMIN_ACTOR);
      expect(view.notes).toHaveLength(1);
      expect(view.notes?.[0]?.note).toBe('Confidential staff assessment note');
    });
  });

  describe('SLA Due Date Calculation & Cross-Tenant Isolation', () => {
    it('sets SLA dueDate according to severity priority', async () => {
      const normalCmp = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'SAFETY',
          title: 'Issue 1',
          description: 'Description 1',
          priority: 'NORMAL',
        },
        ADMIN_ACTOR,
      );

      const urgentCmp = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'SAFETY',
          title: 'Issue 2',
          description: 'Description 2',
          priority: 'URGENT',
        },
        ADMIN_ACTOR,
      );

      const normalStored = complaintsDb.find((c) => c.id === normalCmp.id);
      const urgentStored = complaintsDb.find((c) => c.id === urgentCmp.id);

      const normalDue = new Date(normalStored.dueDate);
      const urgentDue = new Date(urgentStored.dueDate);
      const now = Date.now();

      // Normal is ~7 days, critical is ~1 day
      expect(normalDue.getTime() - now).toBeGreaterThan(5 * 86400000);
      expect(urgentDue.getTime() - now).toBeLessThan(2 * 86400000);
    });

    it('enforces cross-tenant isolation for complaint tracking and management', async () => {
      const createdA = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'OTHER',
          title: 'Tenant A complaint',
          description: 'Details',
          isAnonymous: true,
        },
        undefined,
      );

      // Attempt public tracking under Tenant B
      await expect(
        complaintsService.getPublicStatus(TENANT_B, createdA.trackingCode),
      ).rejects.toThrow(NotFoundException);

      // Attempt admin management under Tenant B
      const TENANT_B_ADMIN: AuthenticatedPrincipal = {
        userId: 'admin-b',
        tenantId: TENANT_B,
        role: 'ADMIN',
      };

      await expect(
        complaintsService.getComplaintById(TENANT_B, createdA.id, TENANT_B_ADMIN),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects complaint attachments with disallowed MIME types or executable extensions', async () => {
      // Disallowed executable / script
      await expect(
        complaintsService.submitComplaint(TENANT_A, {
          type: 'COMPLAINT',
          category: 'OTHER',
          title: 'Payload test',
          description: 'Testing attachments',
          attachments: [
            {
              fileName: 'payload.exe',
              mimeType: 'application/x-msdownload',
              base64Payload: Buffer.from('MZ\x90\x00').toString('base64'),
              fileSizeBytes: 4,
            },
          ],
        }),
      ).rejects.toThrow(BadRequestException);

      // Disallowed content mismatch (magic bytes do not match declared PDF)
      await expect(
        complaintsService.submitComplaint(TENANT_A, {
          type: 'COMPLAINT',
          category: 'OTHER',
          title: 'Fake PDF test',
          description: 'Testing magic bytes',
          attachments: [
            {
              fileName: 'fake.pdf',
              mimeType: 'application/pdf',
              base64Payload: Buffer.from('<html><script>evil()</script></html>').toString('base64'),
              fileSizeBytes: 33,
            },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects complaint submission with invalid non-UUID tenant ID format', async () => {
      await expect(
        complaintsService.submitComplaint('not-a-valid-uuid', {
          type: 'COMPLAINT',
          category: 'OTHER',
          title: 'Invalid tenant',
          description: 'Details',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Manager Inbox Summary, Routing, IDOR & RBAC Hardening', () => {
    it('returns summary counts, priority filter, and resolves non-anonymous submitter names only', async () => {
      await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'FACILITY',
          priority: 'URGENT',
          title: 'Urgent water pipe leak',
          description: 'Water leaking near computer lab.',
          isAnonymous: false,
        },
        AUTH_STUDENT_ACTOR,
      );

      await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'SUGGESTION',
          category: 'CANTEEN',
          priority: 'LOW',
          title: 'More seating in canteen',
          description: 'Need extra benches.',
          isAnonymous: true,
        },
        AUTH_STUDENT_ACTOR,
      );

      // Force one open complaint overdue
      complaintsDb[0].dueDate = new Date(Date.now() - 3600 * 1000);

      const res = await complaintsService.listComplaints(
        TENANT_A,
        { priority: 'URGENT', page: 1, limit: 20 },
        ADMIN_ACTOR,
      );

      expect(res.summary).toEqual({
        open: 2,
        inProgress: 0,
        resolved: 0,
        closed: 0,
        overdue: 1,
        total: 2,
      });
      expect(res.meta.totalPages).toBe(1);
      expect(res.data).toHaveLength(1);
      expect(res.data[0]?.submitterName).toBe('Tasnim Student');

      const anonList = await complaintsService.listComplaints(
        TENANT_A,
        { priority: 'LOW' },
        ADMIN_ACTOR,
      );
      expect(anonList.data[0]?.isAnonymous).toBe(true);
      expect(anonList.data[0]?.submitterName).toBeNull();
    });

    it('rejects assigning a cross-tenant or nonexistent userId and allows valid assignedRole update', async () => {
      const created = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'DISCIPLINE',
          title: 'Playground safety report',
          description: 'Fence gate broken.',
          isAnonymous: false,
        },
        AUTH_STUDENT_ACTOR,
      );

      await expect(
        complaintsService.updateComplaintStatus(
          TENANT_A,
          created.id,
          {
            status: 'IN_PROGRESS',
            assignedUserId: '99999999-9999-4999-8999-999999999999',
          },
          ADMIN_ACTOR,
        ),
      ).rejects.toThrow(NotFoundException);

      const updated = await complaintsService.updateComplaintStatus(
        TENANT_A,
        created.id,
        {
          status: 'IN_PROGRESS',
          assignedRole: 'DISCIPLINE_COMMITTEE',
          assignedUserId: ADMIN_USER,
        },
        ADMIN_ACTOR,
      );

      expect(updated.assignedRole).toBe('DISCIPLINE_COMMITTEE');
      expect(updated.assignedUserId).toBe(ADMIN_USER);
    });

    it('stores User.fullName on internal notes instead of exposing email PII', async () => {
      const created = await complaintsService.submitComplaint(
        TENANT_A,
        {
          type: 'COMPLAINT',
          category: 'ACADEMIC',
          title: 'Syllabus clarification',
          description: 'Need updated exam dates.',
        },
        AUTH_STUDENT_ACTOR,
      );

      const actorWithEmail: AuthenticatedPrincipal = {
        ...ADMIN_ACTOR,
        email: 'principal.secret@school.bd',
      };

      const note = await complaintsService.addInternalNote(
        TENANT_A,
        created.id,
        { note: 'Coordinating with Academic Coordinator', isInternal: true },
        actorWithEmail,
      );

      expect(note.authorName).toBe('Principal Rahman');
      expect(note.authorName).not.toContain('principal.secret@school.bd');
    });

    it('enforces complaint.manage RBAC on ComplaintsPermissionGuard', () => {
      const reflector = {
        getAllAndOverride: vi.fn().mockReturnValue('complaint.manage'),
      } as any;
      const guard = new ComplaintsPermissionGuard(reflector);

      const makeCtx = (user: AuthenticatedPrincipal) =>
        ({
          getHandler: () => ({}),
          getClass: () => ({}),
          switchToHttp: () => ({ getRequest: () => ({ user }) }),
        }) as any;

      expect(() => guard.canActivate(makeCtx(AUTH_STUDENT_ACTOR))).toThrow(ForbiddenException);
      expect(() =>
        guard.canActivate(makeCtx({ userId: 'u-t', tenantId: TENANT_A, role: 'TEACHER' })),
      ).toThrow(ForbiddenException);
      expect(guard.canActivate(makeCtx(ADMIN_ACTOR))).toBe(true);
    });
  });
});
