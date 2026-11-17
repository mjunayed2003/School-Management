import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { MarksEntryService } from '../services/marks-entry.service.js';
import { ResultsPublishService } from '../services/results-publish.service.js';
import { ResultsAmendmentService } from '../services/results-amendment.service.js';
import { ResultsComputationService } from '../services/results-computation.service.js';
import { ExamSetupService } from '../services/exam-setup.service.js';
import { signResultVerification } from '../utils/qr-verify.util.js';
import {
  BANGLADESH_GPA_5_PRESET,
  calculateOverallResult,
  calculateSubjectResult,
  type GradingPolicyDefinition,
} from '../../grading/engine/index.js';

describe('Exams & Results Module Security & Integrity Suite', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const EXAM_1 = 'aaaa1111-1111-1111-1111-111111111111';
  const SCHEDULE_MATH = 'bbbb1111-1111-1111-1111-111111111111';
  const SCHEDULE_SCIENCE = 'bbbb2222-2222-2222-2222-222222222222';

  const SUBJECT_MATH = 'cccc1111-1111-1111-1111-111111111111';
  const SUBJECT_SCIENCE = 'cccc2222-2222-2222-2222-222222222222';

  const SECTION_A = 'dddd1111-1111-1111-1111-111111111111';
  const SECTION_B = 'dddd2222-2222-2222-2222-222222222222';

  const TEACHER_MATH_USER = 'eeee1111-1111-1111-1111-111111111111';
  const TEACHER_MATH_ID = 'eeee2222-2222-2222-2222-222222222222';

  const PRINCIPAL_USER = 'ffff1111-1111-1111-1111-111111111111';
  const ADMIN_USER_2 = 'ffff2222-2222-2222-2222-222222222222';

  const STUDENT_1 = '99991111-1111-1111-1111-111111111111';
  const STUDENT_2 = '99992222-2222-2222-2222-222222222222';
  const GUARDIAN_USER_1 = '88881111-1111-1111-1111-111111111111';

  const TEACHER_PRINCIPAL: AuthenticatedPrincipal = {
    userId: TEACHER_MATH_USER,
    tenantId: TENANT_A,
    role: 'TEACHER',
    email: 'math.teacher@campus.ac.bd',
  };

  const PRINCIPAL_PRINCIPAL: AuthenticatedPrincipal = {
    userId: PRINCIPAL_USER,
    tenantId: TENANT_A,
    role: 'PRINCIPAL',
    email: 'principal@campus.ac.bd',
  };

  const ADMIN_2_PRINCIPAL: AuthenticatedPrincipal = {
    userId: ADMIN_USER_2,
    tenantId: TENANT_A,
    role: 'ADMIN',
    email: 'admin2@campus.ac.bd',
  };

  const GUARDIAN_PRINCIPAL: AuthenticatedPrincipal = {
    userId: GUARDIAN_USER_1,
    tenantId: TENANT_A,
    role: 'GUARDIAN',
    email: 'guardian@gmail.com',
  };

  let mockTenantDb: any;
  let mockGradingApi: any;
  let mockGuardiansApi: any;
  let mockStudentsApi: any;
  let mockConfigService: any;

  beforeEach(() => {
    mockGradingApi = {
      calculateSubject: vi.fn().mockImplementation((tenantId, policyId, sub) => {
        const totalObt = sub.components.reduce(
          (sum: number, c: any) => sum + (c.obtainedMarks || 0),
          0,
        );
        const totalMax = sub.components.reduce((sum: number, c: any) => sum + (c.maxMarks || 0), 0);
        const pct = totalMax > 0 ? (totalObt / totalMax) * 100 : 0;
        let gradePoint = 0;
        let letterGrade = 'F';
        let isPass = false;

        if (pct >= 80) {
          gradePoint = 500;
          letterGrade = 'A+';
          isPass = true;
        } else if (pct >= 70) {
          gradePoint = 400;
          letterGrade = 'A';
          isPass = true;
        } else if (pct >= 33) {
          gradePoint = 200;
          letterGrade = 'D';
          isPass = true;
        }

        return Promise.resolve({
          subjectId: sub.subjectId,
          name: sub.name,
          gradePoint,
          letterGrade,
          isPass,
          totalObtainedMarks: totalObt,
          totalMaxMarks: totalMax,
        });
      }),
      calculateOverall: vi.fn().mockResolvedValue({
        gpa: 500,
        letterGrade: 'A+',
        isPass: true,
        totalObtainedMarks: 8500,
        totalMaxMarks: 10000,
        subjectResults: [],
      }),
      calculateBatchMerit: vi.fn().mockImplementation((tenantId, policyId, students) => {
        return Promise.resolve(
          students.map((s: any, idx: number) => ({
            studentId: s.studentId,
            gpa: 500,
            letterGrade: 'A+',
            isPass: true,
            totalObtainedMarks: 8500,
            totalMaxMarks: 10000,
            meritPosition: idx + 1,
            subjectResults: [],
          })),
        );
      }),
      lockPolicyVersion: vi.fn().mockResolvedValue({ isLocked: true, version: 1 }),
    };

    mockGuardiansApi = {
      getLinkedStudentIdsForGuardian: vi.fn().mockImplementation((tenantId, userId) => {
        if (userId === GUARDIAN_USER_1) {
          return Promise.resolve([STUDENT_1]); // Linked only to STUDENT_1
        }
        return Promise.resolve([]);
      }),
    };

    mockStudentsApi = {
      getStudentByUserId: vi.fn().mockImplementation((tenantId, userId) => {
        if (userId === 'student-user-1') {
          return Promise.resolve({ id: STUDENT_1 });
        }
        return Promise.resolve(null);
      }),
    };

    mockConfigService = {
      get: vi.fn().mockImplementation((key) => {
        if (key === 'jwtAccessSecret' || key === 'JWT_ACCESS_SECRET') {
          return { unwrap: () => 'test-super-secret-at-least-32-chars-long!' };
        }
        if (key === 'platformFrontendOrigin') return 'https://app.smartcampus.bd';
        return null;
      }),
    };
  });

  // --------------------------------------------------------------------------
  // 1. Teacher Assignment Scoping (Anti-IDOR on Subject & Section)
  // --------------------------------------------------------------------------
  it('1. Assigned subject teacher cannot enter marks for another subject or section', async () => {
    mockTenantDb = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          examSchedule: {
            findUnique: vi.fn().mockResolvedValue({
              id: SCHEDULE_SCIENCE,
              tenantId: TENANT_A,
              examId: EXAM_1,
              sectionId: SECTION_B, // Teacher is NOT assigned to Section B or Science
              subjectId: SUBJECT_SCIENCE,
              maxMarks: 10000,
              marksDistribution: [
                { id: 'theory', name: 'Theory', maxMarks: 7000, passMarks: 2300 },
                { id: 'practical', name: 'Practical', maxMarks: 3000, passMarks: 1000 },
              ],
              exam: { id: EXAM_1, gradingPolicyId: 'policy-1' },
              subject: { id: SUBJECT_SCIENCE, name: 'Science', code: 'SCI101' },
            }),
          },
          examResult: { count: vi.fn().mockResolvedValue(0) },
          teacher: {
            findFirst: vi.fn().mockResolvedValue({ id: TEACHER_MATH_ID }),
          },
          sectionSubjectTeacher: {
            findFirst: vi.fn().mockResolvedValue(null), // No assignment found!
          },
        };
        return cb(tx);
      }),
    };

    const marksService = new MarksEntryService(mockTenantDb, mockGradingApi);

    await expect(
      marksService.enterMarksBulk(
        TENANT_A,
        {
          examScheduleId: SCHEDULE_SCIENCE,
          marks: [
            {
              studentId: STUDENT_1,
              isAbsent: false,
              isWithheld: false,
              componentMarks: [
                {
                  componentId: 'theory',
                  name: 'Theory',
                  maxMarks: 7000,
                  obtainedMarks: 5000,
                  isAbsent: false,
                  isWithheld: false,
                },
              ],
            },
          ],
        },
        TEACHER_PRINCIPAL,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  // --------------------------------------------------------------------------
  // 2. Marks Validation Against Max Limits
  // --------------------------------------------------------------------------
  it('2. Rejects marks entry when component marks or total marks exceed maximum allowed', async () => {
    mockTenantDb = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          examSchedule: {
            findUnique: vi.fn().mockResolvedValue({
              id: SCHEDULE_MATH,
              tenantId: TENANT_A,
              examId: EXAM_1,
              sectionId: SECTION_A,
              subjectId: SUBJECT_MATH,
              maxMarks: 10000, // 100.00
              marksDistribution: [
                { id: 'theory', name: 'Theory', maxMarks: 7000, passMarks: 2300 }, // Max 70.00
                { id: 'mcq', name: 'MCQ', maxMarks: 3000, passMarks: 1000 }, // Max 30.00
              ],
              exam: { id: EXAM_1, gradingPolicyId: 'policy-1' },
              subject: { id: SUBJECT_MATH, name: 'Math', code: 'MATH101' },
            }),
          },
          examResult: { count: vi.fn().mockResolvedValue(0) },
          teacher: { findFirst: vi.fn().mockResolvedValue({ id: TEACHER_MATH_ID }) },
          sectionSubjectTeacher: { findFirst: vi.fn().mockResolvedValue({ id: 'assign-1' }) },
          examMarksSubmission: { findFirst: vi.fn().mockResolvedValue(null) },
          student: { findUnique: vi.fn().mockResolvedValue({ id: STUDENT_1 }) },
        };
        return cb(tx);
      }),
    };

    const marksService = new MarksEntryService(mockTenantDb, mockGradingApi);

    // Attempting to submit 7500 (75.00) when theory max is 7000 (70.00)
    await expect(
      marksService.enterMarksBulk(
        TENANT_A,
        {
          examScheduleId: SCHEDULE_MATH,
          marks: [
            {
              studentId: STUDENT_1,
              isAbsent: false,
              isWithheld: false,
              componentMarks: [
                {
                  componentId: 'theory',
                  name: 'Theory',
                  maxMarks: 7000,
                  obtainedMarks: 7500,
                  isAbsent: false,
                  isWithheld: false,
                },
                {
                  componentId: 'mcq',
                  name: 'MCQ',
                  maxMarks: 3000,
                  obtainedMarks: 2000,
                  isAbsent: false,
                  isWithheld: false,
                },
              ],
            },
          ],
        },
        TEACHER_PRINCIPAL,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  // --------------------------------------------------------------------------
  // 3. Immutability of Published Results & Amend Maker-Checker Flow
  // --------------------------------------------------------------------------
  it('3. Direct edit of published results is forbidden; requires amendment with segregation of duties', async () => {
    // 3a: Direct marks modification blocked when results are published
    mockTenantDb = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          examSchedule: {
            findUnique: vi.fn().mockResolvedValue({
              id: SCHEDULE_MATH,
              tenantId: TENANT_A,
              examId: EXAM_1,
            }),
          },
          examResult: { count: vi.fn().mockResolvedValue(1) }, // Results already published!
        };
        return cb(tx);
      }),
    };

    const marksService = new MarksEntryService(mockTenantDb, mockGradingApi);

    await expect(
      marksService.enterMarksBulk(
        TENANT_A,
        {
          examScheduleId: SCHEDULE_MATH,
          marks: [
            {
              studentId: STUDENT_1,
              isAbsent: false,
              isWithheld: false,
              componentMarks: [
                {
                  componentId: 'theory',
                  name: 'Theory',
                  maxMarks: 7000,
                  obtainedMarks: 6000,
                  isAbsent: false,
                  isWithheld: false,
                },
              ],
            },
          ],
        },
        PRINCIPAL_PRINCIPAL,
      ),
    ).rejects.toThrow(ForbiddenException);

    // 3b: Maker-Checker flow: Requester cannot approve their own amendment
    const mockTenantDbForSelfApprove = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          examResultAmendment: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'amend-123',
              tenantId: TENANT_A,
              examResultId: 'res-1',
              requestedById: PRINCIPAL_USER, // Requested by Principal
              status: 'PENDING',
              exam: { gradingPolicyId: 'policy-1' },
            }),
          },
        };
        return cb(tx);
      }),
    };

    const computationService = new ResultsComputationService(
      mockTenantDbForSelfApprove as any,
      mockGradingApi,
    );
    const amendmentService = new ResultsAmendmentService(
      mockTenantDbForSelfApprove as any,
      mockGradingApi,
      computationService,
    );

    // Principal attempts to self-approve the amendment
    await expect(
      amendmentService.approveAmendment(
        TENANT_A,
        { amendmentId: 'amend-123', action: 'APPROVE' },
        PRINCIPAL_PRINCIPAL, // Same user!
      ),
    ).rejects.toThrow(ForbiddenException);

    // 3c: Different user approves successfully
    let auditRecorded = false;
    let resultUpdated = false;

    const mockTenantDbForApproval = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          examResultAmendment: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'amend-123',
              tenantId: TENANT_A,
              examResultId: 'res-1',
              examId: EXAM_1,
              studentId: STUDENT_1,
              requestedById: PRINCIPAL_USER,
              status: 'PENDING',
              oldGpa: 400,
              oldLetterGrade: 'A',
              newMarksData: [],
              exam: { gradingPolicyId: 'policy-1' },
            }),
            update: vi.fn().mockResolvedValue({ id: 'amend-123', status: 'APPROVED' }),
          },
          examMark: {
            findMany: vi.fn().mockResolvedValue([
              {
                id: 'mark-1',
                subjectId: SUBJECT_MATH,
                componentMarks: [
                  {
                    componentId: 'theory',
                    name: 'Theory',
                    maxMarks: 7000,
                    obtainedMarks: 5000,
                    isAbsent: false,
                    isWithheld: false,
                  },
                ],
                subject: { name: 'Math', code: 'MATH101', isOptional: false, creditHours: 1 },
              },
            ]),
          },
          exam: {
            findUnique: vi.fn().mockResolvedValue({ id: EXAM_1, gradingPolicyId: 'policy-1' }),
          },
          student: {
            findUnique: vi.fn().mockResolvedValue({ id: STUDENT_1 }),
          },
          examResult: {
            update: vi.fn().mockImplementation(() => {
              resultUpdated = true;
              return Promise.resolve({ id: 'res-1', gpa: 500, letterGrade: 'A+' });
            }),
          },
          auditLog: {
            findFirst: vi.fn().mockResolvedValue({ sequenceNumber: 1n }),
            create: vi.fn().mockImplementation(() => {
              auditRecorded = true;
              return Promise.resolve({});
            }),
          },
        };
        return cb(tx);
      }),
    };

    const compServiceForApproval = new ResultsComputationService(
      mockTenantDbForApproval as any,
      mockGradingApi,
    );
    const amendmentServiceApproved = new ResultsAmendmentService(
      mockTenantDbForApproval as any,
      mockGradingApi,
      compServiceForApproval,
    );

    const approveResult = await amendmentServiceApproved.approveAmendment(
      TENANT_A,
      { amendmentId: 'amend-123', action: 'APPROVE' },
      ADMIN_2_PRINCIPAL, // Second person
    );

    expect(approveResult.amendment.status).toBe('APPROVED');
    expect(resultUpdated).toBe(true);
    expect(auditRecorded).toBe(true);
  });

  // --------------------------------------------------------------------------
  // 4. Portal Results Hidden from Guardians Until Published
  // --------------------------------------------------------------------------
  it('4. Results are completely hidden from guardians until published (returns 404)', async () => {
    mockTenantDb = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          examResult: {
            findFirst: vi.fn().mockResolvedValue({
              id: 'res-1',
              tenantId: TENANT_A,
              examId: EXAM_1,
              studentId: STUDENT_1,
              isPublished: false, // Unpublished!
              verificationCode: 'vrf_code_123',
              exam: { academicYear: { name: '2026' } },
              student: { nameBn: 'রহিম' },
            }),
          },
        };
        return cb(tx);
      }),
    };

    const computationService = new ResultsComputationService(mockTenantDb, mockGradingApi);
    const publishService = new ResultsPublishService(
      mockTenantDb,
      mockGradingApi,
      computationService,
      mockConfigService,
      mockGuardiansApi,
      mockStudentsApi,
    );

    // Guardian requests unpublished result -> 404
    await expect(
      publishService.getStudentExamResult(TENANT_A, EXAM_1, STUDENT_1, GUARDIAN_PRINCIPAL),
    ).rejects.toThrow(NotFoundException);
  });

  // --------------------------------------------------------------------------
  // 5. Guardian Anti-IDOR: Cannot View Unlinked Student's Results
  // --------------------------------------------------------------------------
  it('5. Guardian cannot view results of an unlinked student (returns generic 404)', async () => {
    const computationService = new ResultsComputationService(mockTenantDb, mockGradingApi);
    const publishService = new ResultsPublishService(
      mockTenantDb,
      mockGradingApi,
      computationService,
      mockConfigService,
      mockGuardiansApi,
      mockStudentsApi,
    );

    // Guardian 1 is linked ONLY to STUDENT_1, attempts to view STUDENT_2
    await expect(
      publishService.getStudentExamResult(TENANT_A, EXAM_1, STUDENT_2, GUARDIAN_PRINCIPAL),
    ).rejects.toThrow(NotFoundException);
  });

  // --------------------------------------------------------------------------
  // 6. Public Verification Endpoint Reveals Minimal Non-PII Data
  // --------------------------------------------------------------------------
  it('6. Public verification endpoint reveals minimal non-PII data and cannot be enumerated', async () => {
    const secret = 'test-super-secret-at-least-32-chars-long!';
    const code = 'vrf_1234567890abcdef1234567890abcdef';
    const payload = {
      tenantId: TENANT_A,
      examResultId: 'res-1',
      verificationCode: code,
    };
    const validSignature = signResultVerification(payload, secret);

    mockTenantDb = {
      getUnsafePrismaClient: vi.fn().mockReturnValue({
        examResult: {
          findFirst: vi.fn().mockImplementation((args: any) => {
            if (args.where.verificationCode === code) {
              return Promise.resolve({
                id: 'res-1',
                tenantId: TENANT_A,
                verificationCode: code,
                isPublished: true,
                gpa: 500,
                letterGrade: 'A+',
                isPass: true,
                publishedAt: new Date('2026-11-16T12:00:00Z'),
                exam: {
                  name: 'Annual Exam 2026',
                  academicYear: { name: '2026' },
                },
                student: {
                  studentCode: 'STD-001',
                  nameBn: 'আব্দুর রহিম',
                  nameEn: 'Abdur Rahim',
                  enrollments: [
                    {
                      level: { name: 'Class 9' },
                      section: { name: 'Section A' },
                    },
                  ],
                },
              });
            }
            return Promise.resolve(null);
          }),
        },
      }),
    };

    mockTenantDb = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          examResult: {
            findFirst: vi.fn().mockImplementation((args: any) => {
              if (args.where.verificationCode === code) {
                return Promise.resolve({
                  id: 'res-1',
                  tenantId: TENANT_A,
                  verificationCode: code,
                  isPublished: true,
                  gpa: 500,
                  letterGrade: 'A+',
                  isPass: true,
                  publishedAt: new Date('2026-11-16T12:00:00Z'),
                  exam: {
                    name: 'Annual Exam 2026',
                    academicYear: { name: '2026' },
                  },
                  student: {
                    studentCode: 'STD-001',
                    nameBn: 'আব্দুর রহিম',
                    nameEn: 'Abdur Rahim',
                    enrollments: [
                      {
                        level: { name: 'Class 9' },
                        section: { name: 'Section A' },
                      },
                    ],
                  },
                });
              }
              return Promise.resolve(null);
            }),
          },
        };
        return cb(tx);
      }),
    };

    const computationService = new ResultsComputationService(mockTenantDb, mockGradingApi);
    const publishService = new ResultsPublishService(
      mockTenantDb,
      mockGradingApi,
      computationService,
      mockConfigService,
      mockGuardiansApi,
      mockStudentsApi,
    );

    // 6a: Valid verification call
    const verification = await publishService.verifyPublicResult(code, validSignature, TENANT_A);
    expect(verification.isValid).toBe(true);
    expect(verification.studentName).toBe('আব্দুর রহিম');
    expect(verification.levelName).toBe('Class 9');
    expect(verification.gpa).toBe('5.00');
    expect(verification.letterGrade).toBe('A+');
    expect(verification.status).toBe('PASSED');

    // Asserts that no sensitive fields (DOB, phone, NID, address, internal ids) are returned
    expect((verification as any).dateOfBirth).toBeUndefined();
    expect((verification as any).phone).toBeUndefined();
    expect((verification as any).address).toBeUndefined();
    expect((verification as any).id).toBeUndefined();

    // 6b: Non-existent code (enumeration attempt) returns 404
    await expect(
      publishService.verifyPublicResult('vrf_wrong_guessed_code', validSignature, TENANT_A),
    ).rejects.toThrow(NotFoundException);
  });

  // --------------------------------------------------------------------------
  // 7. Tampered QR Code Rejected
  // --------------------------------------------------------------------------
  it('7. Rejects tampered verification code or forged QR signature', async () => {
    const secret = 'test-super-secret-at-least-32-chars-long!';
    const code = 'vrf_1234567890abcdef1234567890abcdef';
    const payload = {
      tenantId: TENANT_A,
      examResultId: 'res-1',
      verificationCode: code,
    };
    const validSignature = signResultVerification(payload, secret);
    const tamperedSignature = validSignature.slice(0, -4) + 'abcd';

    mockTenantDb = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          examResult: {
            findFirst: vi.fn().mockResolvedValue({
              id: 'res-1',
              tenantId: TENANT_A,
              verificationCode: code,
              isPublished: true,
            }),
          },
        };
        return cb(tx);
      }),
    };

    const computationService = new ResultsComputationService(mockTenantDb, mockGradingApi);
    const publishService = new ResultsPublishService(
      mockTenantDb,
      mockGradingApi,
      computationService,
      mockConfigService,
      mockGuardiansApi,
      mockStudentsApi,
    );

    // Tampered signature must fail cryptographic check (unifies with 404 to defeat enumeration oracle)
    await expect(
      publishService.verifyPublicResult(code, tamperedSignature, TENANT_A),
    ).rejects.toThrow(NotFoundException);
  });

  // --------------------------------------------------------------------------
  // 8. Cross-Tenant Isolation
  // --------------------------------------------------------------------------
  it('8. Cross-tenant isolation: Tenant B cannot access or modify Tenant A exams', async () => {
    mockTenantDb = {
      run: vi.fn().mockImplementation((tId, cb) => {
        // Under Tenant B, Tenant A's exam does not exist (RLS returns null)
        const tx = {
          examSchedule: {
            findUnique: vi.fn().mockResolvedValue(null),
          },
        };
        return cb(tx);
      }),
    };

    const marksService = new MarksEntryService(mockTenantDb, mockGradingApi);

    const tenantBPrincipal: AuthenticatedPrincipal = {
      userId: 'user-tenant-b',
      tenantId: TENANT_B,
      role: 'ADMIN',
    };

    await expect(
      marksService.enterMarksBulk(
        TENANT_B,
        {
          examScheduleId: SCHEDULE_MATH,
          marks: [],
        },
        tenantBPrincipal,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  // --------------------------------------------------------------------------
  // 9. Golden Scale GPA & Grade Matching Verification
  // --------------------------------------------------------------------------
  it('9. GPA matches the golden scale table for standard Bangladesh curriculum', () => {
    const policy: GradingPolicyDefinition = {
      name: 'SSC Policy',
      code: 'SSC',
      version: 1,
      isLocked: false,
      passMarkPercentage: 3300,
      componentPassRequired: true,
      failAnySubjectFailsAll: true,
      optionalSubjectRule: {
        enabled: true,
        bonusThresholdGradePoint: 200,
        failingOptionalFailsOverall: false,
      },
      creditWeighted: false,
      roundingRule: 'HALF_UP',
      decimalPlaces: 2,
      tieBreakerRules: ['GPA_DESC', 'TOTAL_MARKS_DESC', 'ROLL_ASC'],
    };

    // Golden boundary cases:
    // 80%+ -> A+, GP 5.00
    // 70-79% -> A, GP 4.00
    // 60-69% -> A-, GP 3.50
    // 50-59% -> B, GP 3.00
    // 40-49% -> C, GP 2.00
    // 33-39% -> D, GP 1.00
    // <33% -> F, GP 0.00
    const goldenRows = [
      { obt: 85, max: 100, expGP: 500, expLetter: 'A+', expPass: true },
      { obt: 72, max: 100, expGP: 400, expLetter: 'A', expPass: true },
      { obt: 65, max: 100, expGP: 350, expLetter: 'A-', expPass: true },
      { obt: 54, max: 100, expGP: 300, expLetter: 'B', expPass: true },
      { obt: 42, max: 100, expGP: 200, expLetter: 'C', expPass: true },
      { obt: 35, max: 100, expGP: 100, expLetter: 'D', expPass: true },
      { obt: 28, max: 100, expGP: 0, expLetter: 'F', expPass: false },
    ];

    for (const row of goldenRows) {
      const subResult = calculateSubjectResult(
        {
          subjectId: 'sub-test',
          name: 'Subject Test',
          components: [
            {
              componentId: 'main',
              name: 'Main',
              maxMarks: row.max * 100,
              obtainedMarks: row.obt * 100,
            },
          ],
        },
        policy,
        BANGLADESH_GPA_5_PRESET,
      );

      expect(subResult.gradePoint).toBe(row.expGP);
      expect(subResult.letter).toBe(row.expLetter);
      expect(subResult.isPass).toBe(row.expPass);
    }

    const sub1 = calculateSubjectResult(
      {
        subjectId: 'sub-1',
        name: 'Bangla',
        components: [{ componentId: 'c1', name: 'c1', maxMarks: 10000, obtainedMarks: 8500 }], // 5.0
      },
      policy,
      BANGLADESH_GPA_5_PRESET,
    );
    const sub2 = calculateSubjectResult(
      {
        subjectId: 'sub-2',
        name: 'English',
        components: [{ componentId: 'c1', name: 'c1', maxMarks: 10000, obtainedMarks: 7200 }], // 4.0
      },
      policy,
      BANGLADESH_GPA_5_PRESET,
    );
    const sub3 = calculateSubjectResult(
      {
        subjectId: 'sub-3',
        name: 'Math',
        components: [{ componentId: 'c1', name: 'c1', maxMarks: 10000, obtainedMarks: 6500 }], // 3.5
      },
      policy,
      BANGLADESH_GPA_5_PRESET,
    );
    const sub4 = calculateSubjectResult(
      {
        subjectId: 'sub-4',
        name: 'Science',
        components: [{ componentId: 'c1', name: 'c1', maxMarks: 10000, obtainedMarks: 5500 }], // 3.0
      },
      policy,
      BANGLADESH_GPA_5_PRESET,
    );
    const sub5 = calculateSubjectResult(
      {
        subjectId: 'sub-5',
        name: 'Social Science',
        components: [{ componentId: 'c1', name: 'c1', maxMarks: 10000, obtainedMarks: 4500 }], // 2.0
      },
      policy,
      BANGLADESH_GPA_5_PRESET,
    );

    // Overall student result across 5 compulsory subjects: (5.0 + 4.0 + 3.5 + 3.0 + 2.0) / 5 = 3.50
    const overall = calculateOverallResult(
      'std-1',
      [sub1, sub2, sub3, sub4, sub5],
      policy,
      BANGLADESH_GPA_5_PRESET,
      1,
    );

    // Sum of GP: 500 + 400 + 350 + 300 + 200 = 1750. 1750 / 5 = 350 (GPA 3.50 = A-)
    expect(overall.gpa).toBe(350);
    expect(overall.letterGrade).toBe('A-');
    expect(overall.isPass).toBe(true);
  });

  // --------------------------------------------------------------------------
  // 10. Schedule Addition Blocked Post-Publication (Finding 6)
  // --------------------------------------------------------------------------
  it('10. Blocks creating new exam schedules after examination results are published (Finding 6)', async () => {
    const validExamId = '11111111-1111-4111-a111-111111111111';
    const validLevelId = '22222222-2222-4222-a222-222222222222';
    const validSubjectId = '33333333-3333-4333-a333-333333333333';

    mockTenantDb = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          exam: {
            findUnique: vi.fn().mockResolvedValue({
              id: validExamId,
              tenantId: TENANT_A,
              status: 'COMPLETED', // Exam is already completed!
            }),
          },
          examResult: {
            count: vi.fn().mockResolvedValue(1), // Results exist and are published
          },
        };
        return cb(tx);
      }),
    };

    const examSetupService = new ExamSetupService(mockTenantDb);

    await expect(
      examSetupService.createExamSchedule(
        TENANT_A,
        {
          examId: validExamId,
          levelId: validLevelId,
          subjectId: validSubjectId,
          examDate: '2026-11-20',
          startTime: '09:00',
          endTime: '12:00',
          maxMarks: 10000,
          passMarks: 3300,
        },
        PRINCIPAL_PRINCIPAL,
      ),
    ).rejects.toThrow(/Immutability violation: Cannot add schedules to a completed examination/);
  });

  // --------------------------------------------------------------------------
  // 11. Anti-Enumeration Uniformity on Public Verification (Finding 5)
  // --------------------------------------------------------------------------
  it('11. Returns uniform 404 response on non-existent code and tampered signature to defeat enumeration oracle (Finding 5)', async () => {
    mockTenantDb = {
      run: vi.fn().mockImplementation((tId, cb) => {
        const tx = {
          examResult: {
            findFirst: vi.fn().mockResolvedValue(null), // Non-existent code
          },
        };
        return cb(tx);
      }),
    };

    const computationService = new ResultsComputationService(mockTenantDb, mockGradingApi);
    const publishService = new ResultsPublishService(
      mockTenantDb,
      mockGradingApi,
      computationService,
      mockConfigService,
      mockGuardiansApi,
      mockStudentsApi,
    );

    // Both unknown code and forged signature throw the identical NotFoundException
    await expect(
      publishService.verifyPublicResult('vrf_random_code', 'sig_random', TENANT_A),
    ).rejects.toThrow(NotFoundException);
  });
});
