export type KgPermissionAction =
  | 'kg.diary.write'
  | 'kg.diary.read'
  | 'kg.assess'
  | 'kg.media.upload'
  | 'kg.media.read'
  | 'kg.pickup.verify'
  | 'kg.pickup.manage';

export type MilestoneLevel = 'EMERGING' | 'DEVELOPING' | 'ACHIEVED';

export interface DiaryMeals {
  breakfast?: string | undefined;
  lunch?: string | undefined;
  snacks?: string | undefined;
  waterIntakeOz?: number | undefined;
}

export interface DiaryNap {
  startTime?: string | undefined;
  endTime?: string | undefined;
  durationMinutes?: number | undefined;
  quality?: 'RESTFUL' | 'RESTLESS' | 'DID_NOT_SLEEP' | undefined;
}

export interface DiaryToilet {
  pottyCount?: number | undefined;
  diaperChangeCount?: number | undefined;
  accidents?: number | undefined;
  notes?: string | undefined;
}

export interface DailyDiarySummary {
  id: string;
  tenantId: string;
  sectionId: string;
  studentId?: string | null | undefined;
  studentName?: string | undefined;
  entryDate: string;
  authorId: string;
  entryType: 'PER_CHILD' | 'SECTION_WIDE';
  meals?: DiaryMeals | null | undefined;
  nap?: DiaryNap | null | undefined;
  mood?: string | null | undefined;
  toilet?: DiaryToilet | null | undefined;
  activities?: string[] | null | undefined;
  noteToParents?: string | null | undefined;
  itemsNeeded?: string | null | undefined;
  isLocked: boolean;
  lockedAt?: string | null | undefined;
  createdAt: string;
}

export interface AssessmentSkillItem {
  id: string;
  domainId: string;
  titleBn: string;
  titleEn: string;
  description?: string | null | undefined;
  displayOrder: number;
  isActive: boolean;
}

export interface AssessmentDomainWithSkills {
  id: string;
  code: string;
  nameBn: string;
  nameEn: string;
  displayOrder: number;
  skills: AssessmentSkillItem[];
}

export interface StudentMilestoneEvaluationResult {
  studentId: string;
  studentName: string;
  academicYearId: string;
  termName: string;
  evaluations: Array<{
    skillId: string;
    domainCode: string;
    skillTitleBn: string;
    skillTitleEn: string;
    level: MilestoneLevel;
    teacherNotes?: string | null | undefined;
    evaluatedAt: string;
  }>;
}

export interface MediaConsentDetail {
  studentId: string;
  studentName: string;
  consentGiven: boolean;
  consentDate: string;
  revokedAt?: string | null | undefined;
  revocationReason?: string | null | undefined;
  notes?: string | null | undefined;
}

export interface ClassAlbumDetail {
  id: string;
  sectionId: string;
  title: string;
  description?: string | null | undefined;
  itemCount: number;
  createdAt: string;
}

export interface MediaItemView {
  id: string;
  albumId: string;
  sectionId: string;
  mediaType: 'IMAGE' | 'VIDEO';
  mimeType: string;
  sizeBytes: number;
  caption?: string | null | undefined;
  taggedStudentIds: string[];
  signedUrl: string;
  signedUrlExpiresAt: string;
  createdAt: string;
}

export interface AuthorizedPickupPerson {
  id: string;
  studentId: string;
  name: string;
  relationship: string;
  phoneDecrypted: string;
  photoUrl?: string | null | undefined;
  idNumberMasked?: string | null | undefined;
  isBlocked: boolean;
  blockReason?: string | null | undefined;
  isActive: boolean;
  createdAt: string;
}

export interface PickupVerificationResult {
  success: boolean;
  status: 'SUCCESSFUL' | 'FAILED_UNAUTHORIZED' | 'BLOCKED_REFUSED';
  studentId: string;
  studentName: string;
  pickupPersonName: string;
  relationship?: string | undefined;
  method: 'QR_CODE' | 'ONE_TIME_CODE' | 'AUTHORIZED_LIST_PHOTO' | 'MANUAL_OVERRIDE';
  message: string;
  alertTriggered: boolean;
  loggedAt: string;
}
