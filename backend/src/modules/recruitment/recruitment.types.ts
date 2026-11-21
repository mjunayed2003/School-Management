import type {
  RecruitmentJobStatus,
  ApplicantStage,
  InterviewRecommendation,
  OfferLetterStatus,
  HrEmploymentType,
} from '@prisma/client';

export {
  RecruitmentJobStatus,
  ApplicantStage,
  InterviewRecommendation,
  OfferLetterStatus,
  HrEmploymentType,
};

export interface JobPostSummary {
  id: string;
  tenantId: string;
  jobCode: string;
  title: string;
  titleBn?: string | null;
  department: string;
  designation: string;
  employmentType: HrEmploymentType;
  vacancyCount: number;
  jobDescription: string;
  requirements: string;
  minExperienceYears: number;
  salaryRange?: string | null;
  applicationDeadline: string;
  status: RecruitmentJobStatus;
  isPublic: boolean;
  publishedAt?: string | null;
  closedAt?: string | null;
  createdAt: string;
}

export interface ApplicantSummary {
  id: string;
  tenantId: string;
  jobPostId: string;
  jobTitle?: string;
  applicantNumber: string;
  name: string;
  email: string;
  phoneMasked: string;
  highestQualification: string;
  experienceYears: number;
  coverLetter?: string | null;
  cvFileName: string;
  stage: ApplicantStage;
  rating?: number | null;
  rejectionReason?: string | null;
  hiredStaffProfileId?: string | null;
  isAnonymized: boolean;
  createdAt: string;
}

export interface InterviewNoteDetail {
  id: string;
  tenantId: string;
  applicantId: string;
  interviewerUserId: string;
  interviewerName: string;
  roundName: string;
  score?: number | null;
  notes: string;
  recommendation: InterviewRecommendation;
  createdAt: string;
}

export interface OfferLetterDetail {
  id: string;
  tenantId: string;
  applicantId: string;
  applicantName?: string;
  designation: string;
  department: string;
  employmentType: HrEmploymentType;
  offeredGrossSalaryMinorUnits: string;
  offeredJoiningDate: string;
  acceptanceDeadline: string;
  terms?: string | null;
  status: OfferLetterStatus;
  issuedAt: string;
  acceptedAt?: string | null;
  pdfBufferChecksum?: string | null;
  createdAt: string;
}

export interface RecruitmentConfigDetail {
  id: string;
  tenantId: string;
  retentionMonths: number;
  autoAnonymize: boolean;
  maxCvSizeBytes: number;
  allowedMimeTypes?: string[] | null;
}
