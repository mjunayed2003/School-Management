import type { CounselingSessionType } from '@prisma/client';

export interface CounselingSessionSummary {
  id: string;
  sessionNumber: string;
  studentId: string;
  studentName?: string | undefined;
  counselorId: string;
  counselorName?: string | undefined;
  sessionDate: string;
  sessionType: CounselingSessionType;
  sharedSummary?: string | null | undefined;
  isSharedWithGuardian: boolean;
  isSharedWithStudent: boolean;
  createdAt: string;
}

export interface CounselingSessionDetail extends CounselingSessionSummary {
  notes?: string | null | undefined;
  actionPlan?: string | null | undefined;
}

export interface BreakGlassStatus {
  id: string;
  studentId: string;
  principalId: string;
  reason: string;
  expiresAt: string;
  isActive: boolean;
  message: string;
}
