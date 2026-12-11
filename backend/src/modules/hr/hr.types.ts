import type {
  HrEmploymentType,
  HrStaffStatus,
  HrServiceRecordType,
  HrDocumentType,
  HrLeaveStatus,
  HrApprovalStepStatus,
  HrReviewCycleType,
  HrCycleStatus,
  HrReviewStatus,
} from '@prisma/client';

export {
  HrEmploymentType,
  HrStaffStatus,
  HrServiceRecordType,
  HrDocumentType,
  HrLeaveStatus,
  HrApprovalStepStatus,
  HrReviewCycleType,
  HrCycleStatus,
  HrReviewStatus,
};

export interface StaffProfileSummary {
  id: string;
  tenantId: string;
  userId?: string | null;
  teacherId?: string | null;
  employeeId: string;
  name?: string | null;
  employmentType: HrEmploymentType;
  department: string;
  designation: string;
  joiningDate: string;
  confirmationDate?: string | null;
  status: HrStaffStatus;
  workEmail?: string | null;
  workPhone?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceRecordDetail {
  id: string;
  tenantId: string;
  staffProfileId: string;
  recordType: HrServiceRecordType;
  effectiveDate: string;
  previousDesignation?: string | null;
  newDesignation?: string | null;
  previousDepartment?: string | null;
  newDepartment?: string | null;
  previousSalaryMinorUnits?: string | null;
  newSalaryMinorUnits?: string | null;
  reason?: string | null;
  referenceNumber?: string | null;
  approvedById: string;
  createdAt: string;
}

export interface DocumentDetail {
  id: string;
  tenantId: string;
  staffProfileId: string;
  documentType: HrDocumentType;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  checksumSha256: string;
  uploadedById: string;
  createdAt: string;
}

export interface DocumentSignedUrl {
  documentId: string;
  signedUrl: string;
  expiresAt: string;
}

export interface LeaveBalanceSummary {
  id: string;
  staffProfileId: string;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  year: number;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;
}

export interface LeaveApplicationDetail {
  id: string;
  tenantId: string;
  staffProfileId: string;
  staffName?: string;
  employeeId?: string;
  leaveTypeId: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  contactDuringLeave?: string | null;
  attachmentUrl?: string | null;
  status: HrLeaveStatus;
  currentApprovalLevel: number;
  totalApprovalLevels: number;
  createdAt: string;
  approvals: Array<{
    id: string;
    level: number;
    approverRole: string;
    approverUserId?: string | null;
    status: HrApprovalStepStatus;
    actionDate?: string | null;
    remarks?: string | null;
  }>;
}

export interface PerformanceCycleSummary {
  id: string;
  tenantId: string;
  title: string;
  cycleType: HrReviewCycleType;
  startDate: string;
  endDate: string;
  selfReviewDeadline?: string | null;
  managerReviewDeadline?: string | null;
  status: HrCycleStatus;
  _count?: { reviews: number };
  createdAt: string;
}

export interface PerformanceReviewDetail {
  id: string;
  tenantId: string;
  cycleId: string;
  cycleTitle: string;
  staffProfileId: string;
  employeeName?: string;
  reviewerStaffProfileId: string;
  reviewerName?: string;
  status: HrReviewStatus;
  selfReview?: Record<string, unknown> | null;
  selfReviewSubmittedAt?: string | null;
  managerReview?: Record<string, unknown> | null;
  managerReviewSubmittedAt?: string | null;
  overallScore?: number | null;
  overallRating?: string | null;
  recommendations?: string | null;
  finalizedAt?: string | null;
  finalizedById?: string | null;
  createdAt: string;
}
