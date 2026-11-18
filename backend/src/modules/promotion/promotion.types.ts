import type {
  PromotionAction,
  SectionAssignmentRule,
  UnpaidDuesAction,
} from '@smart-campus/shared';
import type { PromotionBatchStatus } from '@prisma/client';

export interface PromotionRuleConfig {
  id?: string;
  fromLevelId: string;
  toLevelId?: string | null;
  minAttendancePercentage: number;
  requirePassingResult: boolean;
  unpaidDuesAction: UnpaidDuesAction;
  sectionAssignmentRule: SectionAssignmentRule;
  rollbackWindowDays: number;
  isActive: boolean;
}

export interface StudentPromotionProposal {
  studentId: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  fromLevelId: string;
  fromSectionId: string;
  fromRollNumber: string;
  proposedAction: PromotionAction;
  targetLevelId?: string | null;
  targetSectionId?: string | null;
  targetRollNumber?: string | null;
  examGpa?: number | null;
  isExamPass?: boolean | null;
  attendancePercentage?: number | null;
  dueAmountPoisha: bigint;
  hasUnpaidDuesWarning: boolean;
  hasUnpaidDuesBlock: boolean;
  isOverridden: boolean;
  overrideReason?: string | null;
}

export interface PromotionPreviewResult {
  batchId: string;
  batchNumber: string;
  fromAcademicYearId: string;
  toAcademicYearId: string;
  fromLevelId: string;
  fromSectionId?: string | null;
  status: PromotionBatchStatus;
  totalStudents: number;
  promotedCount: number;
  repeatedCount: number;
  transferredCount: number;
  passedOutCount: number;
  proposals: StudentPromotionProposal[];
}
