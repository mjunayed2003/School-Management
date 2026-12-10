import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AttemptStatus, CheatingSignalType, Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { CheatingSignalDto } from '../dto/attempt.dto.js';

@Injectable()
export class CheatingSignalsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Records an anti-cheating telemetry signal during an exam attempt.
   * ADVISORY ONLY: Signals are recorded for teacher inspection and NEVER auto-punish or disqualify students.
   */
  async recordSignal(tenantId: string, attemptId: string, dto: CheatingSignalDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const attempt = await tx.onlineExamAttempt.findFirst({
        where: { tenantId, id: attemptId },
      });

      if (!attempt) {
        throw new NotFoundException('Exam attempt not found');
      }

      if (attempt.activeSessionToken !== dto.sessionToken) {
        throw new BadRequestException('Invalid session token');
      }

      // Check if attempt is still active
      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw new BadRequestException('Cannot record telemetry for a closed or submitted attempt');
      }

      const signal = await tx.onlineExamCheatingSignal.create({
        data: {
          tenantId,
          attemptId,
          signalType: dto.signalType,
          details: dto.details
            ? (dto.details as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          contextSummary: dto.contextSummary ?? `Detected ${dto.signalType} event`,
        },
      });

      return {
        success: true,
        signalId: signal.id,
        signalType: signal.signalType,
        recordedAt: signal.occurredAt,
      };
    });
  }

  /**
   * Retrieves anti-cheating signals summary for teacher/proctor review.
   */
  async getSignalsForAttempt(tenantId: string, attemptId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const signals = await tx.onlineExamCheatingSignal.findMany({
        where: { tenantId, attemptId },
        orderBy: { occurredAt: 'asc' },
      });

      const summary = {
        totalSignals: signals.length,
        tabSwitchCount: signals.filter((s) => s.signalType === CheatingSignalType.TAB_SWITCH)
          .length,
        copyPasteCount: signals.filter((s) => s.signalType === CheatingSignalType.COPY_PASTE)
          .length,
        deviceChangeCount: signals.filter((s) => s.signalType === CheatingSignalType.DEVICE_CHANGE)
          .length,
        abnormalSpeedCount: signals.filter(
          (s) => s.signalType === CheatingSignalType.ABNORMAL_SPEED,
        ).length,
        signals,
      };

      return summary;
    });
  }

  /**
   * Lists student attempts for an exam with advisory telemetry signal counts so teachers/proctors
   * can inspect attempts without typing raw UUIDs.
   */
  async listAttemptsForProctoring(tenantId: string, examId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
        select: { id: true, title: true },
      });
      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }

      const attempts = await tx.onlineExamAttempt.findMany({
        where: { tenantId, examId },
        take: 100,
        orderBy: { startedAt: 'desc' },
        select: {
          id: true,
          examId: true,
          attemptNumber: true,
          status: true,
          totalScore: true,
          isPassed: true,
          startedAt: true,
          submittedAt: true,
          isAutoSubmitted: true,
          student: {
            select: {
              id: true,
              studentCode: true,
              nameEn: true,
              nameBn: true,
            },
          },
          _count: {
            select: {
              cheatingSignals: true,
            },
          },
        },
      });

      return {
        exam,
        attempts,
      };
    });
  }
}
