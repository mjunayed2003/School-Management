export type HrTab =
  'directory' | 'staff-file' | 'service-history' | 'leave' | 'reviews' | 'recruitment';

export type HrEmploymentType =
  'PERMANENT' | 'PROBATION' | 'CONTRACTUAL' | 'PART_TIME' | 'GUEST' | 'INTERN';

export type HrStaffStatus =
  'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'RESIGNED' | 'TERMINATED' | 'RETIRED';

export type HrDocumentType =
  | 'APPOINTMENT_LETTER'
  | 'JOINING_REPORT'
  | 'NID_COPY'
  | 'BIRTH_CERTIFICATE'
  | 'EDUCATIONAL_CERTIFICATE'
  | 'EXPERIENCE_CERTIFICATE'
  | 'POLICE_VERIFICATION'
  | 'TIN_CERTIFICATE'
  | 'MEDICAL_REPORT'
  | 'CONTRACT_AGREEMENT'
  | 'OTHER';

export type ApplicantStage =
  | 'APPLIED'
  | 'SCREENING'
  | 'SHORTLISTED'
  | 'INTERVIEW'
  | 'OFFER_PENDING'
  | 'OFFER_ACCEPTED'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface StaffMember {
  id: string;
  employeeCode: string;
  name: string;
  department: string;
  designation: string;
  employmentType: HrEmploymentType;
  joiningDate: string;
  confirmationDate?: string | null;
  status: HrStaffStatus;
  workEmail?: string | null;
  workPhone?: string | null;
}

export interface StaffDocument {
  id: string;
  title: string;
  documentType: HrDocumentType | string;
  fileName: string;
  uploadedAt: string;
  fileSizeKb: number;
}

export interface ServiceRecord {
  id: string;
  effectiveDate: string;
  recordType: string;
  previousValue: string;
  newValue: string;
  remarks: string;
}

export interface LeaveTypeItem {
  id: string;
  code: string;
  name: string;
  nameBn?: string | null;
  daysPerYear: number;
  isPaid: boolean;
  isActive: boolean;
}

export interface LeaveRequestItem {
  id: string;
  staffProfileId: string;
  staffName: string;
  employeeId?: string | undefined;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: string;
  currentApprovalLevel: number;
  totalApprovalLevels: number;
}

export interface ReviewCycleItem {
  id: string;
  title: string;
  cycleType: string;
  startDate: string;
  endDate: string;
  status: string;
}

export interface ReviewRecord {
  id: string;
  cycleTitle: string;
  employeeName: string;
  reviewerName: string;
  overallScore: number | null;
  overallRating: string | null;
  status: string;
}

export interface JobPostItem {
  id: string;
  jobCode: string;
  title: string;
  department: string;
  designation: string;
  employmentType: HrEmploymentType;
  vacancyCount: number;
  applicationDeadline: string;
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED';
}

export interface ApplicantRecord {
  id: string;
  applicantNumber: string;
  jobTitle: string;
  candidateName: string;
  stage: ApplicantStage;
  appliedDate: string;
  qualification: string;
  experienceYears: number;
  email?: string | undefined;
  phoneMasked?: string | undefined;
  hiredStaffProfileId?: string | null;
}

export function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}
