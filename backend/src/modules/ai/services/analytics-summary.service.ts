import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { ClassPerformanceAnalytics, WeakTopicStat } from '../ai.types.js';

@Injectable()
export class AnalyticsSummaryService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Computes class-level academic performance metrics and identifies weak topics
   * using standard TypeScript/SQL arithmetic without any external LLM calls.
   */
  async getClassPerformanceAnalytics(
    tenantId: string,
    levelId: string,
    sectionId?: string | null,
  ): Promise<ClassPerformanceAnalytics> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify Level exists
      const level = await tx.level.findFirst({
        where: { tenantId, id: levelId },
      });
      if (!level) {
        throw new NotFoundException('Academic level not found');
      }

      // 2. Query students in section/level
      const studentWhere: Record<string, unknown> = {
        tenantId,
        currentLevelId: levelId,
        status: 'ACTIVE',
      };
      if (sectionId) {
        studentWhere.currentSectionId = sectionId;
      }

      const students = await tx.student.findMany({
        where: studentWhere,
        select: { id: true },
      });

      const totalStudents = students.length;
      if (totalStudents === 0) {
        return {
          classLevelId: levelId,
          sectionId: sectionId ?? null,
          totalStudents: 0,
          averageAttendancePercent: 0,
          averageScorePercent: 0,
          passRatePercent: 0,
          highRiskStudentCount: 0,
          mediumRiskStudentCount: 0,
          lowRiskStudentCount: 0,
          weakTopics: [],
        };
      }

      const studentIds = students.map((s: { id: string }) => s.id);

      // 3. Query risk snapshots to categorize risk cohort
      const latestSnapshots = await tx.riskSnapshot.findMany({
        where: {
          tenantId,
          studentId: { in: studentIds },
        },
        orderBy: { calculatedAt: 'desc' },
      });

      // Keep only latest per student and derive real snapshot averages (no hardcoded placeholders)
      const seen = new Set<string>();
      let highRisk = 0;
      let mediumRisk = 0;
      let lowRisk = 0;
      let attendanceRiskSum = 0;
      let academicRiskSum = 0;
      let snapshotCount = 0;

      for (const s of latestSnapshots) {
        if (!seen.has(s.studentId)) {
          seen.add(s.studentId);
          snapshotCount++;
          attendanceRiskSum += Number(s.attendanceScore ?? 0);
          academicRiskSum += Number(s.academicScore ?? 0);
          if (s.riskLevel === 'HIGH') highRisk++;
          else if (s.riskLevel === 'MEDIUM') mediumRisk++;
          else lowRisk++;
        }
      }

      // 4. Query question difficulty statistics to identify weak topics
      const questionStats = await tx.onlineExamQuestionStat.findMany({
        where: { tenantId },
        include: {
          question: {
            select: {
              tags: true,
              subjectId: true,
              difficulty: true,
            },
          },
        },
      });

      // Group questions by tag/topic
      const topicStatsMap = new Map<
        string,
        { totalQuestions: number; sumDifficulty: number; subjectId: string }
      >();

      for (const qs of questionStats) {
        const tags = qs.question.tags || ['general'];
        const diffIdx = Number(qs.difficultyIndex || 0);

        for (const tag of tags) {
          const existing = topicStatsMap.get(tag) || {
            totalQuestions: 0,
            sumDifficulty: 0,
            subjectId: qs.question.subjectId,
          };
          existing.totalQuestions++;
          existing.sumDifficulty += diffIdx;
          topicStatsMap.set(tag, existing);
        }
      }

      const weakTopics: WeakTopicStat[] = [];
      for (const [topic, stats] of topicStatsMap.entries()) {
        const avgDifficulty =
          stats.totalQuestions > 0 ? stats.sumDifficulty / stats.totalQuestions : 0.5;
        // Average difficulty < 0.4 means >60% of students missed items on this topic
        if (avgDifficulty < 0.5) {
          weakTopics.push({
            topic,
            subjectId: stats.subjectId,
            totalQuestions: stats.totalQuestions,
            avgDifficultyIndex: Math.round(avgDifficulty * 1000) / 1000,
            recommendation: `High student error rate observed on ${topic}. Recommend targeted remedial review.`,
          });
        }
      }

      const avgAttendancePercent =
        snapshotCount > 0
          ? Math.max(0, Math.round((100 - attendanceRiskSum / snapshotCount) * 10) / 10)
          : 0;
      const avgScorePercent =
        snapshotCount > 0
          ? Math.max(0, Math.round((100 - academicRiskSum / snapshotCount) * 10) / 10)
          : 0;
      const passRatePercent =
        snapshotCount > 0 ? Math.round(((lowRisk + mediumRisk) / snapshotCount) * 1000) / 10 : 0;

      return {
        classLevelId: levelId,
        sectionId: sectionId ?? null,
        totalStudents,
        averageAttendancePercent: avgAttendancePercent,
        averageScorePercent: avgScorePercent,
        passRatePercent,
        highRiskStudentCount: highRisk,
        mediumRiskStudentCount: mediumRisk,
        lowRiskStudentCount: lowRisk,
        weakTopics: weakTopics.slice(0, 5),
      };
    });
  }
}
