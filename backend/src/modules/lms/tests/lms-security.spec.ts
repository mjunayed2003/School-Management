import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { LmsPublishStatus, LmsVideoProvider } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { LmsCourseService } from '../services/lms-course.service.js';
import { LmsLessonService } from '../services/lms-lesson.service.js';
import { LmsMaterialService } from '../services/lms-material.service.js';
import { LmsAssignmentService } from '../services/lms-assignment.service.js';
import { LmsLiveService } from '../services/lms-live.service.js';
import { LmsProgressService } from '../services/lms-progress.service.js';
import { LmsDiscussionService } from '../services/lms-discussion.service.js';
import { sanitizeLmsRichText } from '../utils/lms-html-sanitizer.js';
import { validateLmsVideoUrl } from '../utils/video-validator.js';
import { validateLmsMeetingUrl } from '../utils/meeting-validator.js';

describe('LMS Module Security & Adversarial Test Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const tenantA = '11111111-1111-1111-1111-111111111111';

  const teacher1UserId = '33333333-3333-3333-3333-333333333333';
  const teacher2UserId = '44444444-4444-4444-4444-444444444444';
  const student1UserId = '55555555-5555-5555-5555-555555555555';
  const student2UserId = '66666666-6666-6666-6666-666666666666';
  const guardian1UserId = '77777777-7777-7777-7777-777777777777';

  const teacher1Id = 't-001';
  const teacher2Id = 't-002';
  const student1Id = 's-001';
  const student2Id = 's-002';
  const guardian1Id = 'g-001';

  const sectionA = 'sec-alpha';

  const mockAuditService: Partial<AuditService> = {
    record: vi.fn().mockResolvedValue(undefined as any),
  };

  const mockConfigService = {
    get: vi.fn().mockImplementation((key: string) => {
      if (key === 'STORAGE_ROOT') return 'd:/test-storage/lms';
      if (key === 'LMS_SECRET' || key === 'JWT_SECRET')
        return 'test-secret-at-least-32-characters-long';
      return null;
    }),
  };

  const mockAcademicApi = {
    isTeacherAssignedToSectionSubject: vi.fn(),
  };

  const teacher1Principal: AuthenticatedPrincipal = {
    userId: teacher1UserId,
    tenantId: tenantA,
    role: 'TEACHER',
    permissions: ['lms.teach', 'lms.read'],
  };

  const teacher2Principal: AuthenticatedPrincipal = {
    userId: teacher2UserId,
    tenantId: tenantA,
    role: 'TEACHER',
    permissions: ['lms.teach', 'lms.read'],
  };

  const student1Principal: AuthenticatedPrincipal = {
    userId: student1UserId,
    tenantId: tenantA,
    role: 'STUDENT',
    permissions: ['lms.read'],
  };

  const student2Principal: AuthenticatedPrincipal = {
    userId: student2UserId,
    tenantId: tenantA,
    role: 'STUDENT',
    permissions: ['lms.read'],
  };

  const guardian1Principal: AuthenticatedPrincipal = {
    userId: guardian1UserId,
    tenantId: tenantA,
    role: 'GUARDIAN',
    permissions: ['lms.read'],
  };

  // ==========================================================================
  // 1. Enrollment Boundary: Unenrolled Students Blocked
  // ==========================================================================
  describe('Derived Enrollment Access Control', () => {
    it('unenrolled student cannot access a course (403 Forbidden)', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsCourse: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'course-1',
                tenantId: tenantA,
                sectionId: sectionA,
                status: LmsPublishStatus.PUBLISHED,
                modules: [],
                assignments: [],
                liveSessions: [],
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student2Id,
                tenantId: tenantA,
                userId: student2UserId,
              }),
            },
            studentEnrollment: {
              // Student 2 is NOT enrolled in sectionA
              findFirst: vi.fn().mockResolvedValue(null),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );

      await expect(courseService.getCourse(tenantA, 'course-1', student2Principal)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('enrolled student can access published course', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsCourse: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'course-1',
                tenantId: tenantA,
                sectionId: sectionA,
                status: LmsPublishStatus.PUBLISHED,
                modules: [
                  {
                    id: 'm1',
                    isPublished: true,
                    lessons: [
                      {
                        id: 'l1',
                        status: LmsPublishStatus.PUBLISHED,
                        releaseDate: new Date(Date.now() - 3600000),
                      },
                    ],
                  },
                ],
                assignments: [],
                liveSessions: [],
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1Id,
                tenantId: tenantA,
                userId: student1UserId,
              }),
            },
            studentEnrollment: {
              // Student 1 IS enrolled in sectionA
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                studentId: student1Id,
                sectionId: sectionA,
                status: 'ACTIVE',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );

      const res = await courseService.getCourse(tenantA, 'course-1', student1Principal);
      expect(res.id).toBe('course-1');
      expect(res.modules.length).toBe(1);
    });
  });

  // ==========================================================================
  // 2. Guardian Confidentiality: Views Only Own Child
  // ==========================================================================
  describe('Guardian Child Confidentiality', () => {
    it('guardian querying a student who is not their child is blocked (403 Forbidden)', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsCourse: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'course-1',
                tenantId: tenantA,
                modules: [],
              }),
            },
            guardian: {
              findFirst: vi.fn().mockResolvedValue({
                id: guardian1Id,
                tenantId: tenantA,
                userId: guardian1UserId,
              }),
            },
            studentGuardian: {
              // Guardian 1 is linked to student1, NOT student2
              findFirst: vi.fn().mockResolvedValue(null),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );
      const progressService = new LmsProgressService(
        mockTenantDb as TenantDbService,
        courseService,
      );

      await expect(
        progressService.getStudentProgress(
          tenantA,
          'course-1',
          student2Id, // Not guardian1's child
          guardian1Principal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ==========================================================================
  // 3. Teacher Scoping: Cannot Edit Unassigned Courses
  // ==========================================================================
  describe('Teacher Course Assignment Enforcement', () => {
    it('unassigned teacher cannot update a course (403 Forbidden)', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsCourse: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'course-1',
                tenantId: tenantA,
                teacherId: teacher1Id, // Assigned to teacher 1
              }),
            },
            teacher: {
              findFirst: vi.fn().mockResolvedValue({
                id: teacher2Id, // Caller is teacher 2
                tenantId: tenantA,
                userId: teacher2UserId,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );

      await expect(
        courseService.updateCourse(
          tenantA,
          'course-1',
          { title: 'Hacked Title' },
          teacher2Principal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('teacher cannot create a course for a subject they do not teach', async () => {
      mockAcademicApi.isTeacherAssignedToSectionSubject.mockResolvedValue(false);

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            teacher: {
              findFirst: vi.fn().mockResolvedValue({
                id: teacher1Id,
                tenantId: tenantA,
                userId: teacher1UserId,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );

      await expect(
        courseService.createCourse(
          tenantA,
          {
            academicYearId: 'year-1',
            levelId: 'lvl-1',
            sectionId: sectionA,
            subjectId: 'sub-not-assigned',
            teacherId: teacher1Id,
            title: 'Unauthorized Subject Course',
          },
          teacher1Principal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ==========================================================================
  // 4. Unpublished & Scheduled Content Protection
  // ==========================================================================
  describe('Unpublished and Scheduled Release Protection', () => {
    it('draft course returns 404 for enrolled student', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsCourse: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'course-draft',
                tenantId: tenantA,
                sectionId: sectionA,
                status: LmsPublishStatus.DRAFT,
                modules: [],
                assignments: [],
                liveSessions: [],
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1Id,
                tenantId: tenantA,
                userId: student1UserId,
              }),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                studentId: student1Id,
                sectionId: sectionA,
                status: 'ACTIVE',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );

      await expect(
        courseService.getCourse(tenantA, 'course-draft', student1Principal),
      ).rejects.toThrow(NotFoundException);
    });

    it('student cannot directly access unreleased lesson with future release date', async () => {
      const futureDate = new Date(Date.now() + 86400000); // Tomorrow

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsLesson: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'lesson-future',
                tenantId: tenantA,
                courseId: 'course-1',
                status: LmsPublishStatus.PUBLISHED,
                releaseDate: futureDate,
                course: { sectionId: sectionA, status: LmsPublishStatus.PUBLISHED },
                module: { isPublished: true },
                attachments: [],
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1Id,
                tenantId: tenantA,
                userId: student1UserId,
              }),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                studentId: student1Id,
                sectionId: sectionA,
                status: 'ACTIVE',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );
      const lessonService = new LmsLessonService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        courseService,
      );

      await expect(
        lessonService.getLesson(tenantA, 'lesson-future', student1Principal),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ==========================================================================
  // 5. Rich Text XSS Sanitization
  // ==========================================================================
  describe('Allowlist Rich Text Sanitizer', () => {
    it('strips script tags, onerror handlers, and javascript: links', () => {
      const dirty = `
        <p>Welcome to Lesson 1</p>
        <script>alert('XSS')</script>
        <img src=x onerror=alert('Image-XSS')>
        <a href="javascript:stealCookie()">Click here for bonus marks</a>
        <iframe src="https://evil.com/phish"></iframe>
        <b>Important study notes</b>
      `;

      const clean = sanitizeLmsRichText(dirty);

      expect(clean).not.toContain('<script>');
      expect(clean).not.toContain('onerror');
      expect(clean).not.toContain('javascript:');
      expect(clean).not.toContain('<iframe');
      expect(clean).toContain('<p>Welcome to Lesson 1</p>');
      expect(clean).toContain('<b>Important study notes</b>');
    });
  });

  // ==========================================================================
  // 6. Video Host Allowlist
  // ==========================================================================
  describe('Video Provider Allowlist', () => {
    it('accepts valid YouTube, Vimeo, and Google Drive links', () => {
      const yt = validateLmsVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
      expect(yt.provider).toBe(LmsVideoProvider.YOUTUBE);

      const vimeo = validateLmsVideoUrl('https://vimeo.com/76979871');
      expect(vimeo.provider).toBe(LmsVideoProvider.VIMEO);

      const drive = validateLmsVideoUrl('https://drive.google.com/file/d/123/view');
      expect(drive.provider).toBe(LmsVideoProvider.GOOGLE_DRIVE);
    });

    it('rejects disallowed video hosts (e.g. evil-streaming.com)', () => {
      expect(() => validateLmsVideoUrl('https://evil-streaming.com/exploit.mp4')).toThrow(
        BadRequestException,
      );

      expect(() => validateLmsVideoUrl('javascript:alert(1)')).toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 7. Virtual Live Class Time-Window Redaction
  // ==========================================================================
  describe('Virtual Live Class Privacy Window', () => {
    it('rejects disallowed meeting hostnames', () => {
      expect(() => validateLmsMeetingUrl('https://unapproved-meet.xyz/room123')).toThrow(
        BadRequestException,
      );
    });

    it('redacts meeting URL when student queries session outside the 30-min window', async () => {
      const scheduledStart = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours from now
      const scheduledEnd = new Date(Date.now() + 3 * 60 * 60 * 1000);

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsLiveSession: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'session-1',
                tenantId: tenantA,
                courseId: 'course-1',
                meetingUrl: 'https://meet.google.com/abc-defg-hij',
                meetingPassword: 'secret-password-123',
                scheduledStartTime: scheduledStart,
                scheduledEndTime: scheduledEnd,
                course: { sectionId: sectionA },
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1Id,
                tenantId: tenantA,
                userId: student1UserId,
              }),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                studentId: student1Id,
                sectionId: sectionA,
                status: 'ACTIVE',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );
      const liveService = new LmsLiveService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        courseService,
      );

      const res = await liveService.getLiveSession(tenantA, 'session-1', student1Principal);
      expect(res.meetingUrl).toBeNull();
      expect(res.meetingPassword).toBeNull();
      expect(res.isLinkAvailable).toBe(false);
    });

    it('reveals meeting URL when session is within 30 minutes of start time', async () => {
      const scheduledStart = new Date(Date.now() + 15 * 60 * 1000); // 15 mins from now (within 30m window)
      const scheduledEnd = new Date(Date.now() + 75 * 60 * 1000);

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsLiveSession: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'session-1',
                tenantId: tenantA,
                courseId: 'course-1',
                meetingUrl: 'https://meet.google.com/abc-defg-hij',
                meetingPassword: 'secret-password-123',
                scheduledStartTime: scheduledStart,
                scheduledEndTime: scheduledEnd,
                course: { sectionId: sectionA },
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1Id,
                tenantId: tenantA,
                userId: student1UserId,
              }),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                studentId: student1Id,
                sectionId: sectionA,
                status: 'ACTIVE',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );
      const liveService = new LmsLiveService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        courseService,
      );

      const res = await liveService.getLiveSession(tenantA, 'session-1', student1Principal);
      expect(res.meetingUrl).toBe('https://meet.google.com/abc-defg-hij');
      expect(res.isLinkAvailable).toBe(true);
    });
  });

  // ==========================================================================
  // 8. Signed URLs Expiration & Tampering
  // ==========================================================================
  describe('HMAC Signed Material Download Tokens', () => {
    it('rejects expired download token (403 Forbidden)', async () => {
      const courseService = new LmsCourseService(
        {} as any,
        mockAuditService as any,
        mockAcademicApi as any,
      );
      const materialService = new LmsMaterialService(
        {} as any,
        mockAuditService as any,
        mockConfigService as any,
        courseService,
      );

      // Build expired token (expiresAt 10 minutes ago)
      const expiredAt = Date.now() - 10 * 60 * 1000;
      const signature = (materialService as any).computeHmac(
        tenantA,
        'att-1',
        student1UserId,
        expiredAt,
      );
      const token = `${tenantA}:${student1UserId}:${expiredAt}:${signature}`;

      await expect(materialService.verifyAndRetrieveAttachment('att-1', token)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('rejects tampered signature in download token', async () => {
      const courseService = new LmsCourseService(
        {} as any,
        mockAuditService as any,
        mockAcademicApi as any,
      );
      const materialService = new LmsMaterialService(
        {} as any,
        mockAuditService as any,
        mockConfigService as any,
        courseService,
      );

      const futureExpiry = Date.now() + 15 * 60 * 1000;
      const fakeSignature = '0000000000000000000000000000000000000000000000000000000000000000';
      const token = `${tenantA}:${student1UserId}:${futureExpiry}:${fakeSignature}`;

      await expect(materialService.verifyAndRetrieveAttachment('att-1', token)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ==========================================================================
  // 9. Grade Release Confidentiality
  // ==========================================================================
  describe('Assignment Grade Release Protection', () => {
    it('redacts grade points and rubric scores from student before grades are released', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsAssignment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'asg-1',
                tenantId: tenantA,
                courseId: 'course-1',
                gradesReleased: false, // NOT released yet
                course: { sectionId: sectionA },
                submissions: [
                  {
                    id: 'sub-1',
                    studentId: student1Id,
                    gradePoints: 95,
                    rubricScores: { grammar: 25, content: 70 },
                    feedback: 'Excellent work!',
                  },
                ],
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1Id,
                tenantId: tenantA,
                userId: student1UserId,
              }),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                studentId: student1Id,
                sectionId: sectionA,
                status: 'ACTIVE',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );
      const assignmentService = new LmsAssignmentService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        courseService,
      );

      const res = (await assignmentService.getAssignment(
        tenantA,
        'asg-1',
        student1Principal,
      )) as any;
      expect(res.submissions[0].gradePoints).toBeNull();
      expect(res.submissions[0].rubricScores).toBeNull();
      expect(res.submissions[0].feedback).toBeNull();
    });

    it('reveals grade points and feedback after instructor releases grades', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsAssignment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'asg-1',
                tenantId: tenantA,
                courseId: 'course-1',
                gradesReleased: true, // Released!
                course: { sectionId: sectionA },
                submissions: [
                  {
                    id: 'sub-1',
                    studentId: student1Id,
                    gradePoints: 95,
                    rubricScores: { grammar: 25, content: 70 },
                    feedback: 'Excellent work!',
                  },
                ],
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1Id,
                tenantId: tenantA,
                userId: student1UserId,
              }),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                studentId: student1Id,
                sectionId: sectionA,
                status: 'ACTIVE',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );
      const assignmentService = new LmsAssignmentService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        courseService,
      );

      const res = (await assignmentService.getAssignment(
        tenantA,
        'asg-1',
        student1Principal,
      )) as any;
      expect(res.submissions[0].gradePoints).toBe(95);
      expect(res.submissions[0].feedback).toBe('Excellent work!');
    });
  });

  // ==========================================================================
  // 10. Discussion Q&A Abuse Detection & Rate Limiting
  // ==========================================================================
  describe('Discussion Forum Abuse Detection & Anti-Spam', () => {
    it('blocks questions with English or Bangla abusive language', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsCourse: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'course-1',
                tenantId: tenantA,
                sectionId: sectionA,
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1Id,
                tenantId: tenantA,
                userId: student1UserId,
                nameEn: 'Rahim Khan',
              }),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                studentId: student1Id,
                sectionId: sectionA,
                status: 'ACTIVE',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );
      const discussionService = new LmsDiscussionService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        courseService,
      );

      await expect(
        discussionService.askQuestion(
          tenantA,
          'course-1',
          {
            title: 'Normal Title',
            content: 'You are an idiot teacher and a harami',
          },
          student1Principal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('enforces rate limiting when user exceeds 5 posts in 1 minute', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            lmsCourse: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'course-1',
                tenantId: tenantA,
                sectionId: sectionA,
              }),
            },
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1Id,
                tenantId: tenantA,
                userId: student1UserId,
                nameEn: 'Rahim Khan',
              }),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                studentId: student1Id,
                sectionId: sectionA,
                status: 'ACTIVE',
              }),
            },
            lmsDiscussionQuestion: {
              create: vi.fn().mockResolvedValue({ id: 'q-1' }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );
      const discussionService = new LmsDiscussionService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        courseService,
      );

      // Post 5 times successfully
      for (let i = 0; i < 5; i++) {
        await discussionService.askQuestion(
          tenantA,
          'course-1',
          { title: `Question ${i}`, content: `Content ${i}` },
          student1Principal,
        );
      }

      // 6th post triggers rate limit
      await expect(
        discussionService.askQuestion(
          tenantA,
          'course-1',
          { title: 'Question 6', content: 'Content 6' },
          student1Principal,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 11. Cross-Tenant Isolation
  // ==========================================================================
  describe('Cross-Tenant Boundary Isolation', () => {
    it('Tenant A cannot retrieve or modify Tenant B course', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          // If session is Tenant A, querying Tenant B's course returns null
          const tx = {
            lmsCourse: {
              findFirst: vi.fn().mockImplementation(({ where }) => {
                if (where.tenantId === tenantA && where.id === 'course-tb') {
                  return null; // Cross tenant lookup returns null!
                }
                return null;
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );

      await expect(
        courseService.getCourse(tenantA, 'course-tb', teacher1Principal),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // 12. Adversarial Hardening & Exploit Regression
  // ==========================================================================
  describe('Adversarial Hardening & Exploit Regression', () => {
    it('redacts live meeting credentials in getCourse when accessed outside 30-min window', async () => {
      const futureStart = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours in the future
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: student1UserId,
                tenantId: tenantA,
                userId: student1UserId,
              }),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'enr-1',
                tenantId: tenantA,
                studentId: student1UserId,
              }),
            },
            lmsCourse: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'course-1',
                tenantId: tenantA,
                title: 'Live Course',
                status: LmsPublishStatus.PUBLISHED,
                assignedTeacherId: teacher1UserId,
                enrollments: [{ studentId: student1UserId }],
                sections: [],
                modules: [],
                assignments: [],
                liveSessions: [
                  {
                    id: 'live-1',
                    title: 'Future Session',
                    scheduledStartTime: futureStart,
                    durationMinutes: 60,
                    meetingUrl: 'https://meet.google.com/abc-defg-hij',
                    meetingPassword: 'SecretPassword123',
                  },
                ],
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );

      const result = await courseService.getCourse(tenantA, 'course-1', student1Principal);
      expect(result.liveSessions[0]?.meetingUrl).toBeNull();
      expect(result.liveSessions[0]?.meetingPassword).toBeNull();
    });

    it('download token signature length mismatch returns 403 Forbidden without throwing RangeError', async () => {
      const mockConfig: any = {
        get: vi.fn(() => ({
          unwrap: () => 'test-hmac-secret-32-bytes-long-for-testing-only',
        })),
      };
      const materialService = new LmsMaterialService({} as any, {} as any, mockConfig, {} as any);
      const badToken = `${tenantA}:${student1UserId}:${Date.now() + 60000}:short`;

      await expect(materialService.verifyAndRetrieveAttachment('att-1', badToken)).rejects.toThrow(
        'Invalid download token signature',
      );
    });

    it('sanitizes obfuscated HTML entities and active vectors in rich text', () => {
      const malicious = `
        <p>Study Guide</p>
        <a href="jav&#x61;script&colon;stealToken()">Malicious Link</a>
        <svg onload="alert('svg-xss')"></svg>
        <math><mtext>Exploit</mtext></math>
        <form action="https://evil.com/leak"><button>Vote</button></form>
      `;
      const sanitized = sanitizeLmsRichText(malicious);
      expect(sanitized).not.toContain('stealToken');
      expect(sanitized).not.toContain('javascript');
      expect(sanitized).not.toContain('<svg');
      expect(sanitized).not.toContain('<math');
      expect(sanitized).not.toContain('<form');
      expect(sanitized).toContain('<p>Study Guide</p>');
    });

    it('allows PRINCIPAL to publish courses without explicit lms.manage permission claim', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (_tId, fn: any) => {
          const tx = {
            lmsCourse: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'course-1',
                tenantId: tenantA,
                teacherId: teacher1Id,
                status: LmsPublishStatus.DRAFT,
              }),
              update: vi.fn().mockResolvedValue({
                id: 'course-1',
                status: LmsPublishStatus.PUBLISHED,
                isPublished: true,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const courseService = new LmsCourseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAcademicApi as any,
      );

      const principalUser: AuthenticatedPrincipal = {
        userId: '88888888-8888-8888-8888-888888888888',
        tenantId: tenantA,
        role: 'PRINCIPAL',
        permissions: [],
      };

      const res = await courseService.setPublishStatus(
        tenantA,
        'course-1',
        LmsPublishStatus.PUBLISHED,
        principalUser,
      );
      expect(res.status).toBe(LmsPublishStatus.PUBLISHED);
    });

    it('retrieves attachment from StorageService (R2) and enforces SHA256 integrity', async () => {
      const cryptoMod = await import('node:crypto');
      const fileBuf = Buffer.from('%PDF-1.4 sample content');
      const validHash = cryptoMod.createHash('sha256').update(fileBuf).digest('hex');

      const mockConfig: any = {
        get: vi.fn(() => ({
          unwrap: () => 'test-hmac-secret-32-bytes-long-for-testing-only',
        })),
      };
      const mockStorage: any = {
        getBuffer: vi.fn().mockResolvedValue({ buffer: fileBuf, mimeType: 'application/pdf' }),
      };
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (_tId, fn: any) => {
          const tx = {
            lmsLessonAttachment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'att-r2',
                tenantId: tenantA,
                fileName: 'lecture.pdf',
                mimeType: 'application/pdf',
                storageKey: `${tenantA}/lms-materials/file.pdf`,
                checksumSha256: validHash,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const materialService = new LmsMaterialService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockConfig,
        {} as any,
        mockStorage,
      );

      const expiresAt = Date.now() + 60000;
      const sig = (materialService as any).computeHmac(
        tenantA,
        'att-r2',
        student1UserId,
        expiresAt,
      );
      const token = `${tenantA}:${student1UserId}:${expiresAt}:${sig}`;

      const result = await materialService.verifyAndRetrieveAttachment('att-r2', token);
      expect(result.fileName).toBe('lecture.pdf');
      expect(result.buffer.equals(fileBuf)).toBe(true);
      expect(mockStorage.getBuffer).toHaveBeenCalledWith(
        tenantA,
        `${tenantA}/lms-materials/file.pdf`,
      );

      // Tampered payload from storage must fail integrity check
      mockStorage.getBuffer.mockResolvedValueOnce({
        buffer: Buffer.from('%PDF-1.4 tampered'),
        mimeType: 'application/pdf',
      });
      await expect(materialService.verifyAndRetrieveAttachment('att-r2', token)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('blocks unlinked guardian from generating attachment download token', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (_tId, fn: any) => {
          const tx = {
            lmsLessonAttachment: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'att-g1',
                tenantId: tenantA,
                lesson: {
                  status: 'PUBLISHED',
                  course: { status: 'PUBLISHED', sectionId: sectionA },
                  module: { isPublished: true },
                },
              }),
            },
            guardian: {
              findFirst: vi.fn().mockResolvedValue({
                id: guardian1Id,
                tenantId: tenantA,
                userId: guardian1UserId,
              }),
            },
            studentGuardian: {
              findMany: vi.fn().mockResolvedValue([{ studentId: student2Id }]),
            },
            studentEnrollment: {
              findFirst: vi.fn().mockResolvedValue(null),
            },
          };
          return fn(tx);
        }),
      };

      const materialService = new LmsMaterialService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockConfigService as any,
        {} as any,
      );

      await expect(
        materialService.generateDownloadToken(tenantA, 'att-g1', guardian1Principal),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
