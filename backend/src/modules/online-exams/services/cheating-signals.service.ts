import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttemptStatus, CheatingSignalType } from '@prisma/client';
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
  async recordSignal(
    tenantId: string,
    attemptId: string,
    dto: CheatingSignalDto,
  ) {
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
          details: (dto.details as any) ?? null,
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
        tabSwitchCount: signals.filter((s) => s.signalType === CheatingSignalType.TAB_SWITCH).length,
        copyPasteCount: signals.filter((s) => s.signalType === CheatingSignalType.COPY_PASTE).length,
        deviceChangeCount: signals.filter((s) => s.signalType === CheatingSignalType.DEVICE_CHANGE).length,
        abnormalSpeedCount: signals.filter((s) => s.signalType === CheatingSignalType.ABNORMAL_SPEED).length,
        signals,
      };

      return summary;
    });
  }
}
