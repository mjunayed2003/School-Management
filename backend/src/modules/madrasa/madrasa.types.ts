/**
 * Madrasa & Hostel Module Domain Types & Enums
 */

export type HalaqaType = 'HIFZ' | 'NAZERA' | 'KITAB';

export type HifzRating = 'MUMTAZ' | 'JAYYID_JIDDAN' | 'JAYYID' | 'MAQBUL' | 'DAIF';

export type SabqiRange = 'QUARTER' | 'HALF' | 'THREE_QUARTER' | 'FULL_PARA';

export type HifzMilestoneType =
  | 'QUARTER_QURAN' // 7.5 Paras
  | 'HALF_QURAN' // 15 Paras
  | 'FULL_KHATAM' // 30 Paras Complete
  | 'NAZERA_COMPLETE';

export type RoomType = 'DORMITORY' | 'SHARED_4' | 'SHARED_2' | 'SINGLE';

export type BedAllocationStatus = 'ACTIVE' | 'TRANSFERRED' | 'VACATED';

export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SEHRI' | 'IFTAR';

export type MealStatus = 'PRESENT' | 'ABSENT' | 'SPECIAL_DIET';

export type OutpassStatus =
  | 'REQUESTED'
  | 'GUARDIAN_CONFIRMED'
  | 'APPROVED'
  | 'REJECTED'
  | 'CHECKED_OUT'
  | 'RETURNED'
  | 'OVERDUE';

export type NightAttendanceStatus =
  'PRESENT' | 'ABSENT_UNEXCUSED' | 'ON_LEAVE' | 'HOSPITAL_SICKBAY';

export interface HalaqaDetail {
  id: string;
  tenantId: string;
  nameBn: string;
  nameAr: string;
  nameEn: string;
  halaqaType: HalaqaType;
  ustadId: string;
  ustadName?: string;
  academicYearId?: string | null;
  description?: string | null;
  studentCount?: number;
  isActive: boolean;
  createdAt: string;
}

export interface HifzRecordDetail {
  id: string;
  tenantId: string;
  studentId: string;
  studentName?: string;
  halaqaId: string;
  recordDate: string;
  entryType: 'HIFZ' | 'NAZERA';

  // Sabaq (New Lesson)
  sabaqPara?: number | null;
  sabaqSurahNumber?: number | null;
  sabaqAyahFrom?: number | null;
  sabaqAyahTo?: number | null;
  sabaqLinesCount?: number | null;
  sabaqPagesCount?: number | null;
  sabaqRating?: HifzRating | null;

  // Sabqi (Recent Revision)
  sabqiPara?: number | null;
  sabqiSurahNumber?: number | null;
  sabqiQuarterOrHalf?: SabqiRange | null;
  sabqiRating?: HifzRating | null;

  // Manzil (Old Revision)
  manzilPara?: number | null;
  manzilRating?: HifzRating | null;

  teacherRemarks?: string | null;
  recordedById: string;
  createdAt: string;
}

export interface StudentHifzDashboard {
  studentId: string;
  studentNameBn: string;
  studentNameAr: string;
  currentPara: number;
  totalParasMemorized: number;
  lastRecordDate?: string | null | undefined;
  recentRecords: HifzRecordDetail[];
  averageRating: string;
  milestones: Array<{
    id: string;
    milestoneType: HifzMilestoneType;
    completionDate: string;
    totalParasCompleted: number;
    certified: boolean;
    certificateId?: string | null;
  }>;
}

export interface HalaqaProgressDashboard {
  halaqaId: string;
  halaqaNameBn: string;
  halaqaNameAr: string;
  ustadId: string;
  totalStudents: number;
  recordedTodayCount: number;
  attendancePercentageToday: number;
  studentSummaries: Array<{
    studentId: string;
    studentNameBn: string;
    studentNameAr: string;
    currentPara: number;
    todaySabaqRating?: string | null;
    needsAttention: boolean;
  }>;
}

export interface HostelBuildingDetail {
  id: string;
  tenantId: string;
  nameBn: string;
  nameAr?: string | null;
  nameEn: string;
  code: string;
  gender: string;
  capacity: number;
  totalRooms?: number;
  occupiedBeds?: number;
  availableBeds?: number;
  wardenId?: string | null;
  isActive: boolean;
}

export interface HostelRoomDetail {
  id: string;
  tenantId: string;
  buildingId: string;
  buildingName?: string;
  roomNumber: string;
  floor: number;
  capacity: number;
  roomType: RoomType;
  monthlyFeeMinor: number;
  feePlanId?: string | null;
  beds: Array<{
    id: string;
    bedNumber: string;
    isOccupied: boolean;
    currentStudentId?: string | null;
    currentStudentName?: string | null;
  }>;
  isActive: boolean;
}

export interface BedAllocationDetail {
  id: string;
  tenantId: string;
  studentId: string;
  studentName?: string;
  bedId: string;
  bedNumber?: string;
  roomNumber?: string;
  buildingName?: string;
  allocatedAt: string;
  vacatedAt?: string | null;
  status: BedAllocationStatus;
  remarks?: string | null;
}

export interface VisitorLogEntry {
  id: string;
  tenantId: string;
  studentId: string;
  studentName?: string;
  visitorName: string;
  relationship: string;
  nidOrIdMasked?: string | null;
  timeIn: string;
  timeOut?: string | null;
  approvedById: string;
  notes?: string | null;
}

export interface OutpassDetail {
  id: string;
  tenantId: string;
  studentId: string;
  studentName?: string;
  reason: string;
  destination: string;
  outTimeExpected: string;
  returnTimeExpected: string;
  actualOutTime?: string | null;
  actualReturnTime?: string | null;
  status: OutpassStatus;
  guardianConfirmed: boolean;
  guardianConfirmedAt?: string | null;
  approvedById?: string | null;
  gateCheckedOutById?: string | null;
  gateCheckedInById?: string | null;
  notes?: string | null;
  createdAt: string;
}
