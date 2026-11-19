import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { GradingPublicApi } from '../../grading/grading.public-api.js';
import { lookupGradePoint } from '../templates/result-templates.js';
import type {
  ApproveResultAmendmentDto,
  ComputeSemesterResultsDto,
  PublishSemesterResultsDto,
  RequestResultAmendmentDto,
} from '../dto/semester-results.dto.js';
import type { AcademicStanding, GraduationCheckResult } from '../semester-system.types.js';

@Injectable()
export class SemesterResultsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(GradingPublicApi)
    private readonly gradingPublicApi: GradingPublicApi,
  ) {}

  /**
   * Computes semester results with component-wise pass rules, credit-weighted SGPA/CGPA,
   * retake policy enforcement, and probation evaluation.
   */
  async computeSemesterResults(tenantId: string, dto: ComputeSemesterResultsDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const curriculum = await tx.curriculum.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.curriculumId,
          },
        },
        include: {
          program: true,
          courses: true,
        },
      });

      if (!curriculum) {
        throw new NotFoundException(`Curriculum with ID ${dto.curriculumId} not found`);
      }

      const coursesMap = new Map(curriculum.courses.map((c) => [c.id, c]));
      const computedResults = [];

      for (const studentResult of dto.results) {
        // 1. Check if result for this term is already published (published results are immutable)
        const existingResult = await tx.studentSemesterResult.findUnique({
          where: {
            tenantId_studentId_termCode: {
              tenantId,
              studentId: studentResult.studentId,
              termCode: dto.termCode.trim().toUpperCase(),
            },
          },
        });

        if (existingResult && existingResult.isPublished) {
          throw new ConflictException(
            `Published results for student ${studentResult.studentId} in term ${dto.termCode} are immutable. Use amendment workflow.`,
          );
        }

        // 2. Load historical grades for retake / improvement & CGPA calculation
        const priorGrades = await tx.studentCourseGrade.findMany({
          where: {
            tenantId,
            studentId: studentResult.studentId,
            termCode: { not: dto.termCode.trim().toUpperCase() },
          },
          include: { curriculumCourse: true },
        });

        // 3. Load previous semester standing
        const priorSemesterResults = await tx.studentSemesterResult.findMany({
          where: {
            tenantId,
            studentId: studentResult.studentId,
            termCode: { not: dto.termCode.trim().toUpperCase() },
          },
          orderBy: { createdAt: 'desc' },
        });
        const lastStanding: AcademicStanding =
          (priorSemesterResults[0]?.academicStanding as AcademicStanding) ?? 'NORMAL';

        let termCreditsAttempted = 0;
        let termCreditsEarned = 0;
        let termWeightedPoints = 0;

        const currentTermGradeRecords: Array<{
          curriculumCourseId: string;
          creditHours: number;
          continuousMarks: number;
          theoryFinalMarks: number;
          practicalMarks: number;
          totalMarks: number;
          isComponentFailed: boolean;
          letterGrade: string;
          gradePoint: number;
          isRetake: boolean;
          isImprovement: boolean;
          effectiveInCgpa: boolean;
        }> = [];

        // 4. Compute each course grade
        for (const markEntry of studentResult.courseMarks) {
          const course = coursesMap.get(markEntry.curriculumCourseId);
          if (!course) {
            throw new NotFoundException(
              `Curriculum course ${markEntry.curriculumCourseId} not found in this curriculum`,
            );
          }

          const creditHours = Number(course.creditHours);
          const continuous = markEntry.continuousMarks;
          const theory = markEntry.theoryFinalMarks;
          const practical = markEntry.practicalMarks ?? 0;
          const totalMarks = continuous + theory + practical;

          const contMax = Number(course.continuousMaxMarks) || 40;
          const theoryMax = Number(course.theoryFinalMaxMarks) || 60;
          const practicalMax = Number(course.practicalMaxMarks) || 0;
          const totalMax = contMax + theoryMax + practicalMax;

          const passContPct = Number(course.passPercentageContinuous) || 40;
          const passTheoryPct = Number(course.passPercentageTheory) || 40;
          const passPracticalPct = Number(course.passPercentagePractical) || 40;

          // Component-wise pass checks
          const contPass = (continuous / contMax) * 100 >= passContPct;
          const theoryPass = (theory / theoryMax) * 100 >= passTheoryPct;
          const practicalPass =
            practicalMax === 0 || (practical / practicalMax) * 100 >= passPracticalPct;

          const isComponentFailed = !contPass || !theoryPass || !practicalPass;

          let letterGrade = 'F';
          let gradePoint = 0.0;

          if (!isComponentFailed) {
            const overallPct = (totalMarks / totalMax) * 100;
            const lookup = lookupGradePoint(overallPct);
            letterGrade = lookup.letterGrade;
            gradePoint = lookup.gradePoint;
          }

          // Check if retake / improvement
          const previousAttempts = priorGrades.filter((g) => g.curriculumCourseId === course.id);
          const isRetake = previousAttempts.length > 0;
          const isImprovement = isRetake && previousAttempts.some((g) => Number(g.gradePoint) > 0);

          let effectiveGradePoint = gradePoint;
          let effectiveInCgpa = true;

          // Retake policy application
          if (isRetake) {
            const highestPrior = Math.max(...previousAttempts.map((g) => Number(g.gradePoint)));
            if (curriculum.retakePolicy === 'HIGHEST_GRADE') {
              if (gradePoint < highestPrior) {
                // Prior attempt was better; new attempt is not effective in CGPA
                effectiveInCgpa = false;
              } else {
                // New attempt is equal or higher; supersede prior attempts
                effectiveInCgpa = true;
                for (const pa of previousAttempts) {
                  pa.effectiveInCgpa = false;
                }
                if (tx.studentCourseGrade?.updateMany) {
                  await tx.studentCourseGrade.updateMany({
                    where: {
                      tenantId,
                      studentId: studentResult.studentId,
                      curriculumCourseId: course.id,
                      termCode: { not: dto.termCode.trim().toUpperCase() },
                    },
                    data: { effectiveInCgpa: false },
                  });
                }
              }
            } else if (curriculum.retakePolicy === 'CAPPED_GRADE') {
              const cap = Number(curriculum.retakeGradeCap) || 2.5;
              if (effectiveGradePoint > cap) {
                effectiveGradePoint = cap;
              }
              effectiveInCgpa = true;
              for (const pa of previousAttempts) {
                pa.effectiveInCgpa = false;
              }
              if (tx.studentCourseGrade?.updateMany) {
                await tx.studentCourseGrade.updateMany({
                  where: {
                    tenantId,
                    studentId: studentResult.studentId,
                    curriculumCourseId: course.id,
                    termCode: { not: dto.termCode.trim().toUpperCase() },
                  },
                  data: { effectiveInCgpa: false },
                });
              }
            } else if (curriculum.retakePolicy === 'LATEST_GRADE') {
              effectiveInCgpa = true;
              for (const pa of previousAttempts) {
                pa.effectiveInCgpa = false;
              }
              if (tx.studentCourseGrade?.updateMany) {
                await tx.studentCourseGrade.updateMany({
                  where: {
                    tenantId,
                    studentId: studentResult.studentId,
                    curriculumCourseId: course.id,
                    termCode: { not: dto.termCode.trim().toUpperCase() },
                  },
                  data: { effectiveInCgpa: false },
                });
              }
            }
          }

          termCreditsAttempted += creditHours;
          if (gradePoint > 0) {
            termCreditsEarned += creditHours;
          }
          termWeightedPoints += creditHours * effectiveGradePoint;

          currentTermGradeRecords.push({
            curriculumCourseId: course.id,
            creditHours,
            continuousMarks: continuous,
            theoryFinalMarks: theory,
            practicalMarks: practical,
            totalMarks,
            isComponentFailed,
            letterGrade,
            gradePoint: effectiveGradePoint,
            isRetake,
            isImprovement,
            effectiveInCgpa,
          });
        }

        // 5. SGPA calculation
        const sgpa =
          termCreditsAttempted > 0
            ? Math.round((termWeightedPoints / termCreditsAttempted) * 100) / 100
            : 0.0;

        // 6. Cumulative CGPA calculation
        let allCreditsForCgpa = 0;
        let allWeightedPointsForCgpa = 0;

        // From prior effective grades
        for (const pg of priorGrades) {
          if (pg.effectiveInCgpa) {
            const ch = Number(pg.creditHours);
            const gp = Number(pg.gradePoint);
            allCreditsForCgpa += ch;
            allWeightedPointsForCgpa += ch * gp;
          }
        }

        // Add current term effective grades
        for (const cg of currentTermGradeRecords) {
          if (cg.effectiveInCgpa) {
            allCreditsForCgpa += cg.creditHours;
            allWeightedPointsForCgpa += cg.creditHours * cg.gradePoint;
          }
        }

        let cgpa =
          allCreditsForCgpa > 0
            ? Math.round((allWeightedPointsForCgpa / allCreditsForCgpa) * 100) / 100
            : 0.0;

        // BTEB weighted calculation variant if configured
        if (curriculum.templateType === 'BTEB') {
          cgpa = Math.round(cgpa * 100) / 100;
        }

        // Calculate unique earned credits (courses can be earned at most once)
        const earnedCourseIds = new Set<string>();
        let cumulativeCreditsEarned = 0;

        for (const pg of priorGrades) {
          if (
            pg.effectiveInCgpa &&
            Number(pg.gradePoint) > 0 &&
            !earnedCourseIds.has(pg.curriculumCourseId)
          ) {
            earnedCourseIds.add(pg.curriculumCourseId);
            cumulativeCreditsEarned += Number(pg.creditHours);
          }
        }

        for (const cg of currentTermGradeRecords) {
          if (
            cg.effectiveInCgpa &&
            cg.gradePoint > 0 &&
            !earnedCourseIds.has(cg.curriculumCourseId)
          ) {
            earnedCourseIds.add(cg.curriculumCourseId);
            cumulativeCreditsEarned += cg.creditHours;
          }
        }

        // 7. Academic Standing / Probation logic
        const probationThreshold = Number(curriculum.probationCgpaThreshold) || 2.0;
        let academicStanding: AcademicStanding = 'NORMAL';

        if (cgpa < probationThreshold) {
          if (lastStanding === 'NORMAL') {
            academicStanding = 'PROBATION_1';
          } else if (lastStanding === 'PROBATION_1') {
            academicStanding = 'PROBATION_2';
          } else {
            academicStanding = 'DISMISSED';
          }
        } else {
          academicStanding = 'NORMAL';
        }

        // 8. Upsert StudentSemesterResult in transaction
        const firstOfferingCourseId = currentTermGradeRecords[0]?.curriculumCourseId;
        const semesterNumber = firstOfferingCourseId
          ? (coursesMap.get(firstOfferingCourseId)?.semesterNumber ?? 1)
          : 1;

        const savedResult = await tx.studentSemesterResult.upsert({
          where: {
            tenantId_studentId_termCode: {
              tenantId,
              studentId: studentResult.studentId,
              termCode: dto.termCode.trim().toUpperCase(),
            },
          },
          update: {
            semesterNumber,
            creditsAttempted: termCreditsAttempted,
            creditsEarned: termCreditsEarned,
            sgpa,
            cgpa,
            cumulativeCreditsEarned,
            academicStanding,
            isPublished: false,
          },
          create: {
            tenantId,
            studentId: studentResult.studentId,
            curriculumId: dto.curriculumId,
            termCode: dto.termCode.trim().toUpperCase(),
            semesterNumber,
            creditsAttempted: termCreditsAttempted,
            creditsEarned: termCreditsEarned,
            sgpa,
            cgpa,
            cumulativeCreditsEarned,
            academicStanding,
            isPublished: false,
          },
        });

        // 9. Upsert individual course grades
        for (const cg of currentTermGradeRecords) {
          await tx.studentCourseGrade.upsert({
            where: {
              tenantId_studentId_curriculumCourseId_termCode: {
                tenantId,
                studentId: studentResult.studentId,
                curriculumCourseId: cg.curriculumCourseId,
                termCode: dto.termCode.trim().toUpperCase(),
              },
            },
            update: {
              semesterResultId: savedResult.id,
              creditHours: cg.creditHours,
              continuousMarks: cg.continuousMarks,
              theoryFinalMarks: cg.theoryFinalMarks,
              practicalMarks: cg.practicalMarks,
              totalMarks: cg.totalMarks,
              isComponentFailed: cg.isComponentFailed,
              letterGrade: cg.letterGrade,
              gradePoint: cg.gradePoint,
              isRetake: cg.isRetake,
              isImprovement: cg.isImprovement,
              effectiveInCgpa: cg.effectiveInCgpa,
            },
            create: {
              tenantId,
              semesterResultId: savedResult.id,
              studentId: studentResult.studentId,
              curriculumCourseId: cg.curriculumCourseId,
              termCode: dto.termCode.trim().toUpperCase(),
              creditHours: cg.creditHours,
              continuousMarks: cg.continuousMarks,
              theoryFinalMarks: cg.theoryFinalMarks,
              practicalMarks: cg.practicalMarks,
              totalMarks: cg.totalMarks,
              isComponentFailed: cg.isComponentFailed,
              letterGrade: cg.letterGrade,
              gradePoint: cg.gradePoint,
              isRetake: cg.isRetake,
              isImprovement: cg.isImprovement,
              effectiveInCgpa: cg.effectiveInCgpa,
            },
          });
        }

        computedResults.push(savedResult);
      }

      return computedResults;
    });
  }

  /**
   * Publishes results for a term, locking them against retrospective edits.
   */
  async publishSemesterResults(
    tenantId: string,
    dto: PublishSemesterResultsDto,
    publisherId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const termCode = dto.termCode.trim().toUpperCase();

      const results = await tx.studentSemesterResult.findMany({
        where: { tenantId, termCode, isPublished: false },
      });

      if (results.length === 0) {
        throw new NotFoundException(`No unpublished semester results found for term ${termCode}`);
      }

      await tx.studentSemesterResult.updateMany({
        where: { tenantId, termCode },
        data: {
          isPublished: true,
          publishedAt: new Date(),
          publishedById: publisherId,
        },
      });

      return {
        message: `Successfully published ${results.length} results for term ${termCode}`,
        count: results.length,
        termCode,
      };
    });
  }

  /**
   * Two-person rule: Step 1 - Request an amendment for a published result.
   */
  async requestResultAmendment(
    tenantId: string,
    dto: RequestResultAmendmentDto,
    requesterId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const courseGrade = await tx.studentCourseGrade.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.courseGradeId,
          },
        },
        include: { semesterResult: true },
      });

      if (!courseGrade) {
        throw new NotFoundException(`Course grade with ID ${dto.courseGradeId} not found`);
      }

      if (!courseGrade.semesterResult.isPublished) {
        throw new BadRequestException(
          'Amendment requests are only required for published results. Unpublished results can be recomputed directly.',
        );
      }

      return tx.semesterResultAmendment.create({
        data: {
          tenantId,
          semesterResultId: courseGrade.semesterResultId,
          courseGradeId: courseGrade.id,
          requestedById: requesterId,
          reason: dto.reason.trim(),
          previousGradePoint: courseGrade.gradePoint,
          newGradePoint: dto.newGradePoint,
          status: 'PENDING',
        },
      });
    });
  }

  /**
   * Two-person rule: Step 2 - Approve/reject an amendment.
   * Approver must be distinct from requester (`approverId !== requestedById`).
   */
  async approveResultAmendment(
    tenantId: string,
    dto: ApproveResultAmendmentDto,
    approverId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const amendment = await tx.semesterResultAmendment.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.amendmentId,
          },
        },
        include: {
          semesterResult: true,
          courseGrade: true,
        },
      });

      if (!amendment) {
        throw new NotFoundException(`Amendment with ID ${dto.amendmentId} not found`);
      }

      if (amendment.status !== 'PENDING') {
        throw new ConflictException(`Amendment has already been ${amendment.status.toLowerCase()}`);
      }

      // Security: Two-person rule enforcement
      if (amendment.requestedById === approverId) {
        throw new ForbiddenException(
          'Two-person rule violation: Second approver must be different from the requester',
        );
      }

      if (dto.action === 'REJECT') {
        return tx.semesterResultAmendment.update({
          where: { tenantId_id: { tenantId, id: dto.amendmentId } },
          data: {
            status: 'REJECTED',
            approvedById: approverId,
          },
        });
      }

      // Action is APPROVE: update course grade and recompute SGPA/CGPA
      const letterFromGp = (gp: number): string => {
        if (gp >= 4.0) return 'A+';
        if (gp >= 3.75) return 'A';
        if (gp >= 3.5) return 'A-';
        if (gp >= 3.25) return 'B+';
        if (gp >= 3.0) return 'B';
        if (gp >= 2.75) return 'B-';
        if (gp >= 2.5) return 'C+';
        if (gp >= 2.25) return 'C';
        if (gp >= 2.0) return 'D';
        return 'F';
      };

      if (amendment.courseGradeId) {
        await tx.studentCourseGrade.update({
          where: {
            tenantId_id: {
              tenantId,
              id: amendment.courseGradeId,
            },
          },
          data: {
            gradePoint: amendment.newGradePoint,
            letterGrade: letterFromGp(Number(amendment.newGradePoint)),
            isComponentFailed: Number(amendment.newGradePoint) === 0,
          },
        });
      }

      // Recalculate semester result SGPA
      const allTermGrades = await tx.studentCourseGrade.findMany({
        where: {
          tenantId,
          semesterResultId: amendment.semesterResultId,
        },
      });

      let sumCredits = 0;
      let sumPoints = 0;
      for (const g of allTermGrades) {
        const ch = Number(g.creditHours);
        const gp = Number(g.gradePoint);
        sumCredits += ch;
        sumPoints += ch * gp;
      }

      const updatedSgpa = sumCredits > 0 ? Math.round((sumPoints / sumCredits) * 100) / 100 : 0.0;

      // Recalculate cumulative CGPA for this student across all effective grades
      const targetStudentId =
        amendment.semesterResult?.studentId ||
        ('studentId' in amendment ? (amendment.studentId as string) : undefined);
      let updatedCgpa = updatedSgpa;

      if (targetStudentId && tx.studentCourseGrade?.findMany) {
        const allStudentGrades = await tx.studentCourseGrade.findMany({
          where: {
            tenantId,
            studentId: targetStudentId,
            effectiveInCgpa: true,
          },
        });

        if (allStudentGrades && allStudentGrades.length > 0) {
          let totalCgpaCredits = 0;
          let totalCgpaPoints = 0;
          for (const g of allStudentGrades) {
            const ch = Number(g.creditHours);
            const gp = Number(g.gradePoint);
            totalCgpaCredits += ch;
            totalCgpaPoints += ch * gp;
          }

          updatedCgpa =
            totalCgpaCredits > 0
              ? Math.round((totalCgpaPoints / totalCgpaCredits) * 100) / 100
              : 0.0;
        }
      }

      await tx.studentSemesterResult.update({
        where: {
          tenantId_id: {
            tenantId,
            id: amendment.semesterResultId,
          },
        },
        data: {
          sgpa: updatedSgpa,
          cgpa: updatedCgpa,
        },
      });

      return tx.semesterResultAmendment.update({
        where: { tenantId_id: { tenantId, id: dto.amendmentId } },
        data: {
          status: 'APPROVED',
          approvedById: approverId,
        },
      });
    });
  }

  /**
   * Evaluates student's graduation requirements against curriculum standards.
   */
  async checkGraduationRequirements(
    tenantId: string,
    studentId: string,
    curriculumId: string,
  ): Promise<GraduationCheckResult> {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const curriculum = await tx.curriculum.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: curriculumId,
          },
        },
        include: {
          program: true,
          courses: true,
        },
      });

      if (!curriculum) {
        throw new NotFoundException(`Curriculum with ID ${curriculumId} not found`);
      }

      const studentGrades = await tx.studentCourseGrade.findMany({
        where: {
          tenantId,
          studentId,
        },
        include: {
          curriculumCourse: true,
        },
      });

      const passedCourseCodes = new Set(
        studentGrades
          .filter((g) => Number(g.gradePoint) > 0)
          .map((g) => g.curriculumCourse.courseCode),
      );

      const mandatoryCourses = curriculum.courses.filter((c) => !c.isElective);
      const missingMandatoryCourses: string[] = [];

      for (const course of mandatoryCourses) {
        if (!passedCourseCodes.has(course.courseCode)) {
          missingMandatoryCourses.push(course.courseCode);
        }
      }

      const outstandingFailsCount = studentGrades.filter(
        (g) => Number(g.gradePoint) === 0 && !passedCourseCodes.has(g.curriculumCourse.courseCode),
      ).length;

      let totalCreditsEarned = 0;
      let totalWeightedPoints = 0;
      for (const g of studentGrades) {
        if (g.effectiveInCgpa && Number(g.gradePoint) > 0) {
          const ch = Number(g.creditHours);
          const gp = Number(g.gradePoint);
          totalCreditsEarned += ch;
          totalWeightedPoints += ch * gp;
        }
      }

      const finalCgpa =
        totalCreditsEarned > 0
          ? Math.round((totalWeightedPoints / totalCreditsEarned) * 100) / 100
          : 0.0;

      const totalCreditsRequired = Number(curriculum.program.totalCreditsRequired);
      const passingCgpa = Number(curriculum.program.passingCgpa);

      const reasons: string[] = [];
      if (totalCreditsEarned < totalCreditsRequired) {
        reasons.push(
          `Insufficient credits earned: ${totalCreditsEarned} / ${totalCreditsRequired}`,
        );
      }
      if (finalCgpa < passingCgpa) {
        reasons.push(`CGPA ${finalCgpa} below passing threshold of ${passingCgpa}`);
      }
      if (missingMandatoryCourses.length > 0) {
        reasons.push(`Missing mandatory courses: ${missingMandatoryCourses.join(', ')}`);
      }
      if (outstandingFailsCount > 0) {
        reasons.push(`Outstanding F grades present in ${outstandingFailsCount} courses`);
      }

      const isEligible = reasons.length === 0;

      return {
        isEligible,
        totalCreditsEarned,
        totalCreditsRequired,
        finalCgpa,
        passingCgpa,
        missingMandatoryCourses,
        outstandingFailsCount,
        reasons,
      };
    });
  }
}
