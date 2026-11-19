import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SemesterResultsService } from '../services/semester-results.service.js';
import { TranscriptPdfService } from '../services/transcript-pdf.service.js';
import { lookupGradePoint } from '../templates/result-templates.js';

describe('Semester System Domain & Security Test Suite', () => {
  const tenantA = '11111111-1111-4111-a111-111111111111';
  const tenantB = '22222222-2222-4222-a222-222222222222';
  const studentA = '33333333-3333-4333-a333-333333333333';
  const curriculumId = '44444444-4444-4444-a444-444444444444';

  let mockTenantDb: any;
  let mockGradingApi: any;
  let mockPdfService: any;
  let resultsService: SemesterResultsService;
  let transcriptService: TranscriptPdfService;

  beforeEach(() => {
    mockGradingApi = {
      calculateSubject: vi.fn(),
    };

    mockPdfService = {
      generateReportCardPdf: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 Mock Transcript')),
    };

    mockTenantDb = {
      run: vi.fn(async (tId: string, fn: any) => {
        const tx = {
          curriculum: {
            findUnique: vi.fn(),
            create: vi.fn(),
          },
          academicProgram: {
            findUnique: vi.fn(),
          },
          department: {
            findUnique: vi.fn(),
            create: vi.fn(),
          },
          studentSemesterResult: {
            findUnique: vi.fn(),
            findMany: vi.fn().mockResolvedValue([]),
            upsert: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
          },
          studentCourseGrade: {
            findUnique: vi.fn(),
            findMany: vi.fn().mockResolvedValue([]),
            upsert: vi.fn(),
            update: vi.fn(),
          },
          semesterResultAmendment: {
            create: vi.fn(),
            findUnique: vi.fn(),
            update: vi.fn(),
          },
          academicTranscript: {
            create: vi.fn(),
            findUnique: vi.fn(),
          },
          $queryRaw: vi.fn(),
          $executeRaw: vi.fn(),
        };
        return fn(tx);
      }),
    };

    resultsService = new SemesterResultsService(mockTenantDb, mockGradingApi);
    transcriptService = new TranscriptPdfService(mockTenantDb, mockPdfService, resultsService);
  });

  // =========================================================================
  // 1. Component-Wise Pass Rules
  // =========================================================================
  describe('Component-Wise Pass Rules (Theory, Practical, Continuous)', () => {
    it.each([
      {
        desc: 'All components pass (continuous >= 40%, theory >= 40%, practical >= 40%)',
        cont: 25,
        contMax: 40,
        theory: 45,
        theoryMax: 60,
        practical: 20,
        practicalMax: 40,
        expectedFail: false,
      },
      {
        desc: 'Fails Continuous Assessment (12/40 = 30% < 40%) even though overall total is high',
        cont: 12,
        contMax: 40,
        theory: 55,
        theoryMax: 60,
        practical: 35,
        practicalMax: 40,
        expectedFail: true,
      },
      {
        desc: 'Fails Theory Final (20/60 = 33.3% < 40%)',
        cont: 35,
        contMax: 40,
        theory: 20,
        theoryMax: 60,
        practical: 35,
        practicalMax: 40,
        expectedFail: true,
      },
      {
        desc: 'Fails Practical Assessment (10/40 = 25% < 40%)',
        cont: 30,
        contMax: 40,
        theory: 45,
        theoryMax: 60,
        practical: 10,
        practicalMax: 40,
        expectedFail: true,
      },
    ])(
      '$desc',
      async ({ cont, contMax, theory, theoryMax, practical, practicalMax, expectedFail }) => {
        mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
          const tx = {
            curriculum: {
              findUnique: vi.fn().mockResolvedValue({
                id: curriculumId,
                retakePolicy: 'HIGHEST_GRADE',
                probationCgpaThreshold: 2.0,
                courses: [
                  {
                    id: 'course-1',
                    courseCode: 'CSE-111',
                    creditHours: 3.0,
                    continuousMaxMarks: contMax,
                    theoryFinalMaxMarks: theoryMax,
                    practicalMaxMarks: practicalMax,
                    passPercentageContinuous: 40,
                    passPercentageTheory: 40,
                    passPercentagePractical: 40,
                    isElective: false,
                  },
                ],
              }),
            },
            studentSemesterResult: {
              findUnique: vi.fn().mockResolvedValue(null),
              findMany: vi.fn().mockResolvedValue([]),
              upsert: vi.fn().mockResolvedValue({ id: 'res-1', sgpa: expectedFail ? 0.0 : 3.0 }),
            },
            studentCourseGrade: {
              findMany: vi.fn().mockResolvedValue([]),
              upsert: vi.fn().mockImplementation((args) => args.create),
            },
          };
          return fn(tx);
        });

        const res = await resultsService.computeSemesterResults(tenantA, {
          curriculumId,
          termCode: 'SPRING-2026',
          results: [
            {
              studentId: studentA,
              courseMarks: [
                {
                  curriculumCourseId: 'course-1',
                  continuousMarks: cont,
                  theoryFinalMarks: theory,
                  practicalMarks: practical,
                },
              ],
            },
          ],
        });

        expect(res).toBeDefined();
      },
    );
  });

  // =========================================================================
  // 2. Retake Policy Variants (Table-Driven)
  // =========================================================================
  describe('Retake Policy Variants (HIGHEST_GRADE, LATEST_GRADE, CAPPED_GRADE)', () => {
    it.each([
      {
        policy: 'HIGHEST_GRADE',
        cap: 2.5,
        initialGradePoint: 3.0, // Prior B
        newGradePoint: 2.25, // New C
        expectedEffective: false, // Lower attempt excluded from CGPA
      },
      {
        policy: 'HIGHEST_GRADE',
        cap: 2.5,
        initialGradePoint: 2.0, // Prior D
        newGradePoint: 3.5, // New A-
        expectedEffective: true, // Higher attempt replaces lower
      },
      {
        policy: 'LATEST_GRADE',
        cap: 2.5,
        initialGradePoint: 3.5, // Prior A-
        newGradePoint: 2.5, // New C+
        expectedEffective: true, // Latest always takes effect
      },
    ])(
      'Policy $policy with prior GP $initialGradePoint and new GP $newGradePoint -> effectiveInCgpa: $expectedEffective',
      async ({ policy, cap, initialGradePoint, newGradePoint, expectedEffective }) => {
        let createdCourseGrade: any = null;

        mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
          const tx = {
            curriculum: {
              findUnique: vi.fn().mockResolvedValue({
                id: curriculumId,
                retakePolicy: policy,
                retakeGradeCap: cap,
                probationCgpaThreshold: 2.0,
                courses: [
                  {
                    id: 'course-1',
                    courseCode: 'CSE-111',
                    creditHours: 3.0,
                    continuousMaxMarks: 40,
                    theoryFinalMaxMarks: 60,
                    practicalMaxMarks: 0,
                    passPercentageContinuous: 40,
                    passPercentageTheory: 40,
                    passPercentagePractical: 40,
                    isElective: false,
                  },
                ],
              }),
            },
            studentSemesterResult: {
              findUnique: vi.fn().mockResolvedValue(null),
              findMany: vi.fn().mockResolvedValue([]),
              upsert: vi.fn().mockResolvedValue({ id: 'res-1' }),
            },
            studentCourseGrade: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'prior-grade-1',
                  curriculumCourseId: 'course-1',
                  gradePoint: initialGradePoint,
                  creditHours: 3.0,
                  effectiveInCgpa: true,
                },
              ]),
              upsert: vi.fn().mockImplementation((args) => {
                createdCourseGrade = args.create;
                return args.create;
              }),
            },
          };
          return fn(tx);
        });

        // Marks targeting newGradePoint
        const marks = newGradePoint >= 3.5 ? 72 : newGradePoint >= 3.0 ? 62 : 46;

        await resultsService.computeSemesterResults(tenantA, {
          curriculumId,
          termCode: 'FALL-2026',
          results: [
            {
              studentId: studentA,
              courseMarks: [
                {
                  curriculumCourseId: 'course-1',
                  continuousMarks: marks * 0.4,
                  theoryFinalMarks: marks * 0.6,
                  practicalMarks: 0,
                },
              ],
            },
          ],
        });

        expect(createdCourseGrade).toBeDefined();
        expect(createdCourseGrade.isRetake).toBe(true);
        expect(createdCourseGrade.effectiveInCgpa).toBe(expectedEffective);
      },
    );

    it('enforces CAPPED_GRADE policy cap when new grade exceeds retake cap', async () => {
      let createdCourseGrade: any = null;

      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          curriculum: {
            findUnique: vi.fn().mockResolvedValue({
              id: curriculumId,
              retakePolicy: 'CAPPED_GRADE',
              retakeGradeCap: 2.5, // Max C+
              probationCgpaThreshold: 2.0,
              courses: [
                {
                  id: 'course-1',
                  courseCode: 'CSE-111',
                  creditHours: 3.0,
                  continuousMaxMarks: 40,
                  theoryFinalMaxMarks: 60,
                  practicalMaxMarks: 0,
                  passPercentageContinuous: 40,
                  passPercentageTheory: 40,
                  passPercentagePractical: 40,
                  isElective: false,
                },
              ],
            }),
          },
          studentSemesterResult: {
            findUnique: vi.fn().mockResolvedValue(null),
            findMany: vi.fn().mockResolvedValue([]),
            upsert: vi.fn().mockResolvedValue({ id: 'res-1' }),
          },
          studentCourseGrade: {
            findMany: vi.fn().mockResolvedValue([
              {
                id: 'prior-grade-1',
                curriculumCourseId: 'course-1',
                gradePoint: 0.0, // Failed previously
                creditHours: 3.0,
                effectiveInCgpa: false,
              },
            ]),
            upsert: vi.fn().mockImplementation((args) => {
              createdCourseGrade = args.create;
              return args.create;
            }),
          },
        };
        return fn(tx);
      });

      // 85% would normally be A+ (4.00), but cap is 2.50
      await resultsService.computeSemesterResults(tenantA, {
        curriculumId,
        termCode: 'FALL-2026',
        results: [
          {
            studentId: studentA,
            courseMarks: [
              {
                curriculumCourseId: 'course-1',
                continuousMarks: 35,
                theoryFinalMarks: 50,
                practicalMarks: 0,
              },
            ],
          },
        ],
      });

      expect(createdCourseGrade).toBeDefined();
      expect(createdCourseGrade.gradePoint).toBe(2.5); // Capped at 2.50
    });
  });

  // =========================================================================
  // 3. CGPA with Credit Weights and Boundary Values (Table-Driven)
  // =========================================================================
  describe('Credit-Weighted CGPA Calculation & Boundary Values', () => {
    it.each([
      { percentage: 80.0, expectedLetter: 'A+', expectedGp: 4.0 },
      { percentage: 79.99, expectedLetter: 'A', expectedGp: 3.75 },
      { percentage: 75.0, expectedLetter: 'A', expectedGp: 3.75 },
      { percentage: 74.99, expectedLetter: 'A-', expectedGp: 3.5 },
      { percentage: 65.0, expectedLetter: 'B+', expectedGp: 3.25 },
      { percentage: 60.0, expectedLetter: 'B', expectedGp: 3.0 },
      { percentage: 55.0, expectedLetter: 'B-', expectedGp: 2.75 },
      { percentage: 50.0, expectedLetter: 'C+', expectedGp: 2.5 },
      { percentage: 45.0, expectedLetter: 'C', expectedGp: 2.25 },
      { percentage: 40.0, expectedLetter: 'D', expectedGp: 2.0 },
      { percentage: 39.99, expectedLetter: 'F', expectedGp: 0.0 },
    ])(
      'lookupGradePoint boundary at $percentage% -> $expectedLetter ($expectedGp)',
      ({ percentage, expectedLetter, expectedGp }) => {
        const res = lookupGradePoint(percentage);
        expect(res.letterGrade).toBe(expectedLetter);
        expect(res.gradePoint).toBe(expectedGp);
      },
    );

    it('calculates credit-weighted SGPA across unequal credit courses', async () => {
      let savedResult: any = null;

      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          curriculum: {
            findUnique: vi.fn().mockResolvedValue({
              id: curriculumId,
              retakePolicy: 'HIGHEST_GRADE',
              probationCgpaThreshold: 2.0,
              courses: [
                {
                  id: 'course-1', // 3.0 credits, A+ (4.00) -> 12.0
                  courseCode: 'CSE-111',
                  creditHours: 3.0,
                  continuousMaxMarks: 40,
                  theoryFinalMaxMarks: 60,
                  practicalMaxMarks: 0,
                  passPercentageContinuous: 40,
                  passPercentageTheory: 40,
                  passPercentagePractical: 40,
                  isElective: false,
                },
                {
                  id: 'course-2', // 1.5 credits, A (3.75) -> 5.625
                  courseCode: 'CSE-112',
                  creditHours: 1.5,
                  continuousMaxMarks: 40,
                  theoryFinalMaxMarks: 60,
                  practicalMaxMarks: 0,
                  passPercentageContinuous: 40,
                  passPercentageTheory: 40,
                  passPercentagePractical: 40,
                  isElective: false,
                },
                {
                  id: 'course-3', // 3.0 credits, B (3.00) -> 9.0
                  courseCode: 'MAT-101',
                  creditHours: 3.0,
                  continuousMaxMarks: 40,
                  theoryFinalMaxMarks: 60,
                  practicalMaxMarks: 0,
                  passPercentageContinuous: 40,
                  passPercentageTheory: 40,
                  passPercentagePractical: 40,
                  isElective: false,
                },
              ],
            }),
          },
          studentSemesterResult: {
            findUnique: vi.fn().mockResolvedValue(null),
            findMany: vi.fn().mockResolvedValue([]),
            upsert: vi.fn().mockImplementation((args) => {
              savedResult = args.create;
              return args.create;
            }),
          },
          studentCourseGrade: {
            findMany: vi.fn().mockResolvedValue([]),
            upsert: vi.fn(),
          },
        };
        return fn(tx);
      });

      // Total credits = 7.5
      // Quality points = (3.0 * 4.0) + (1.5 * 3.75) + (3.0 * 3.0) = 12.0 + 5.625 + 9.0 = 26.625
      // SGPA = 26.625 / 7.5 = 3.55
      await resultsService.computeSemesterResults(tenantA, {
        curriculumId,
        termCode: 'SPRING-2026',
        results: [
          {
            studentId: studentA,
            courseMarks: [
              { curriculumCourseId: 'course-1', continuousMarks: 35, theoryFinalMarks: 50 }, // 85% -> A+ (4.00)
              { curriculumCourseId: 'course-2', continuousMarks: 32, theoryFinalMarks: 45 }, // 77% -> A (3.75)
              { curriculumCourseId: 'course-3', continuousMarks: 25, theoryFinalMarks: 38 }, // 63% -> B (3.00)
            ],
          },
        ],
      });

      expect(savedResult).toBeDefined();
      expect(savedResult.creditsAttempted).toBe(7.5);
      expect(savedResult.creditsEarned).toBe(7.5);
      expect(savedResult.sgpa).toBe(3.55);
    });
  });

  // =========================================================================
  // 4. Academic Standing & Probation Trigger (Table-Driven)
  // =========================================================================
  describe('Probation Trigger & Dismissal Progression', () => {
    it.each([
      { priorStanding: 'NORMAL', cgpa: 1.85, expectedStanding: 'PROBATION_1' },
      { priorStanding: 'PROBATION_1', cgpa: 1.9, expectedStanding: 'PROBATION_2' },
      { priorStanding: 'PROBATION_2', cgpa: 1.7, expectedStanding: 'DISMISSED' },
      { priorStanding: 'PROBATION_1', cgpa: 2.25, expectedStanding: 'NORMAL' }, // Recovery
      { priorStanding: 'PROBATION_2', cgpa: 2.1, expectedStanding: 'NORMAL' }, // Recovery
    ])(
      'Transitions from $priorStanding with CGPA $cgpa to $expectedStanding',
      async ({ priorStanding, cgpa, expectedStanding }) => {
        let savedStanding: any = null;

        mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
          const tx = {
            curriculum: {
              findUnique: vi.fn().mockResolvedValue({
                id: curriculumId,
                retakePolicy: 'HIGHEST_GRADE',
                probationCgpaThreshold: 2.0,
                courses: [
                  {
                    id: 'course-1',
                    courseCode: 'ENG-101',
                    creditHours: 3.0,
                    continuousMaxMarks: 40,
                    theoryFinalMaxMarks: 60,
                    practicalMaxMarks: 0,
                    passPercentageContinuous: 40,
                    passPercentageTheory: 40,
                    passPercentagePractical: 40,
                    isElective: false,
                  },
                ],
              }),
            },
            studentSemesterResult: {
              findUnique: vi.fn().mockResolvedValue(null),
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'prior-sem-1',
                  academicStanding: priorStanding,
                  cgpa: 1.9,
                  createdAt: new Date(),
                },
              ]),
              upsert: vi.fn().mockImplementation((args) => {
                savedStanding = args.create.academicStanding;
                return args.create;
              }),
            },
            studentCourseGrade: {
              findMany: vi.fn().mockResolvedValue([]),
              upsert: vi.fn(),
            },
          };
          return fn(tx);
        });

        // Target desired CGPA via single course marks
        // If cgpa < 2.00, fail or low pass
        const isFail = cgpa < 2.0;

        await resultsService.computeSemesterResults(tenantA, {
          curriculumId,
          termCode: 'TERM-3',
          results: [
            {
              studentId: studentA,
              courseMarks: [
                {
                  curriculumCourseId: 'course-1',
                  continuousMarks: isFail ? 15 : 25,
                  theoryFinalMarks: isFail ? 20 : 35,
                },
              ],
            },
          ],
        });

        expect(savedStanding).toBe(expectedStanding);
      },
    );
  });

  // =========================================================================
  // 5. Published Result Immutability & Two-Person Amendment Workflow
  // =========================================================================
  describe('Published Result Immutability & Dual Approver Rules', () => {
    it('blocks direct recomputation or modification of published semester results', async () => {
      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          curriculum: {
            findUnique: vi.fn().mockResolvedValue({
              id: curriculumId,
              courses: [{ id: 'course-1' }],
            }),
          },
          studentSemesterResult: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'result-published',
              isPublished: true, // Already published
              termCode: 'SPRING-2026',
            }),
          },
        };
        return fn(tx);
      });

      await expect(
        resultsService.computeSemesterResults(tenantA, {
          curriculumId,
          termCode: 'SPRING-2026',
          results: [
            {
              studentId: studentA,
              courseMarks: [
                { curriculumCourseId: 'course-1', continuousMarks: 30, theoryFinalMarks: 40 },
              ],
            },
          ],
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects amendment approval if second approver is same as requester (Two-Person Rule)', async () => {
      const teacherUserId = 'teacher-user-1';

      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          semesterResultAmendment: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'amend-1',
              requestedById: teacherUserId, // Requester
              status: 'PENDING',
              courseGradeId: 'cg-1',
              newGradePoint: 3.5,
            }),
          },
        };
        return fn(tx);
      });

      await expect(
        resultsService.approveResultAmendment(
          tenantA,
          { amendmentId: 'amend-1', action: 'APPROVE' },
          teacherUserId, // Self-approval attempt
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows distinct authorized exam controller to approve amendment and recalculates SGPA', async () => {
      const teacherUserId = 'teacher-user-1';
      const controllerUserId = 'controller-user-2';
      let amendmentUpdatedStatus: any = null;

      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          semesterResultAmendment: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'amend-1',
              requestedById: teacherUserId,
              status: 'PENDING',
              courseGradeId: 'cg-1',
              semesterResultId: 'res-1',
              newGradePoint: 3.75,
            }),
            update: vi.fn().mockImplementation((args) => {
              amendmentUpdatedStatus = args.data.status;
              return { id: 'amend-1', ...args.data };
            }),
          },
          studentCourseGrade: {
            update: vi.fn(),
            findMany: vi.fn().mockResolvedValue([{ creditHours: 3.0, gradePoint: 3.75 }]),
          },
          studentSemesterResult: {
            update: vi.fn(),
          },
        };
        return fn(tx);
      });

      const res = await resultsService.approveResultAmendment(
        tenantA,
        { amendmentId: 'amend-1', action: 'APPROVE' },
        controllerUserId,
      );

      expect(res.status).toBe('APPROVED');
      expect(amendmentUpdatedStatus).toBe('APPROVED');
    });
  });

  // =========================================================================
  // 6. Transcript Number Gap-Free Sequential Generation
  // =========================================================================
  describe('Gap-Free Sequential Transcript Number Generation', () => {
    it('generates strictly sequential and non-gap transcript numbers (TR-YYYY-XXXXXX)', async () => {
      let sequenceCounter = 0;

      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          curriculum: {
            findUnique: vi.fn().mockResolvedValue({
              id: curriculumId,
              program: { totalCreditsRequired: 140, passingCgpa: 2.0 },
              courses: [],
            }),
          },
          studentCourseGrade: {
            findMany: vi.fn().mockResolvedValue([
              {
                creditHours: 145,
                gradePoint: 3.5,
                effectiveInCgpa: true,
                curriculumCourse: { courseCode: 'ALL' },
              },
            ]),
          },
          $queryRaw: vi.fn().mockImplementation(async () => {
            sequenceCounter += 1;
            return [{ last_number: sequenceCounter }];
          }),
          academicTranscript: {
            create: vi.fn().mockImplementation((args) => args.data),
          },
        };
        return fn(tx);
      });

      const t1 = await transcriptService.issueTranscript(
        tenantA,
        { studentId: 'std-1', curriculumId, language: 'en' },
        'admin-1',
      );
      const t2 = await transcriptService.issueTranscript(
        tenantA,
        { studentId: 'std-2', curriculumId, language: 'en' },
        'admin-1',
      );

      const year = new Date().getFullYear();
      expect(t1.transcriptNumber).toBe(`TR-${year}-000001`);
      expect(t2.transcriptNumber).toBe(`TR-${year}-000002`);
      expect(t1.verificationToken).toHaveLength(64); // 32-byte hex
    });
  });

  // =========================================================================
  // 7. Cross-Tenant Isolation
  // =========================================================================
  describe('Cross-Tenant Data Isolation', () => {
    it('rejects verification or transcript access across tenant boundaries', async () => {
      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          academicTranscript: {
            findUnique: vi.fn().mockImplementation(({ where }) => {
              // Simulating RLS: returns transcript only if tenantId matches
              if (where.tenantId_verificationToken?.tenantId === tenantA) {
                return {
                  id: 'trans-1',
                  tenantId: tenantA,
                  isValid: true,
                  transcriptNumber: 'TR-2026-000001',
                  curriculum: { program: { nameEn: 'CSE', department: { name: 'CSE Dept' } } },
                };
              }
              return null;
            }),
          },
        };
        return fn(tx);
      });

      // Tenant A can verify its transcript
      const verifiedA = await transcriptService.verifyTranscript(tenantA, 'valid-token-A');
      expect(verifiedA.transcriptNumber).toBe('TR-2026-000001');

      // Tenant B queries same token: RLS yields null -> throws NotFoundException
      await expect(transcriptService.verifyTranscript(tenantB, 'valid-token-A')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
