import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateHalaqaDto {
  @IsString()
  @MaxLength(150)
  nameBn!: string;

  @IsString()
  @MaxLength(150)
  nameAr!: string;

  @IsString()
  @MaxLength(150)
  nameEn!: string;

  @IsOptional()
  @IsIn(['HIFZ', 'NAZERA', 'KITAB'])
  halaqaType?: 'HIFZ' | 'NAZERA' | 'KITAB';

  @IsUUID()
  ustadId!: string;

  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}

export class UpdateHalaqaDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  nameBn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  nameAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  nameEn?: string;

  @IsOptional()
  @IsUUID()
  ustadId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class EnrollHalaqaStudentDto {
  @IsUUID()
  halaqaId!: string;

  @IsUUID()
  studentId!: string;
}

export class RecordDailyHifzDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  halaqaId!: string;

  @IsDateString()
  recordDate!: string; // YYYY-MM-DD

  @IsOptional()
  @IsIn(['HIFZ', 'NAZERA'])
  entryType?: 'HIFZ' | 'NAZERA';

  // Sabaq (New Lesson)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  sabaqPara?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(114)
  sabaqSurahNumber?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  sabaqAyahFrom?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  sabaqAyahTo?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  sabaqLinesCount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  sabaqPagesCount?: number;

  @IsOptional()
  @IsIn(['MUMTAZ', 'JAYYID_JIDDAN', 'JAYYID', 'MAQBUL', 'DAIF'])
  sabaqRating?: 'MUMTAZ' | 'JAYYID_JIDDAN' | 'JAYYID' | 'MAQBUL' | 'DAIF';

  // Sabqi (Recent Revision)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  sabqiPara?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(114)
  sabqiSurahNumber?: number;

  @IsOptional()
  @IsIn(['QUARTER', 'HALF', 'THREE_QUARTER', 'FULL_PARA'])
  sabqiQuarterOrHalf?: 'QUARTER' | 'HALF' | 'THREE_QUARTER' | 'FULL_PARA';

  @IsOptional()
  @IsIn(['MUMTAZ', 'JAYYID_JIDDAN', 'JAYYID', 'MAQBUL', 'DAIF'])
  sabqiRating?: 'MUMTAZ' | 'JAYYID_JIDDAN' | 'JAYYID' | 'MAQBUL' | 'DAIF';

  // Manzil (Old Revision)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  manzilPara?: number;

  @IsOptional()
  @IsIn(['MUMTAZ', 'JAYYID_JIDDAN', 'JAYYID', 'MAQBUL', 'DAIF'])
  manzilRating?: 'MUMTAZ' | 'JAYYID_JIDDAN' | 'JAYYID' | 'MAQBUL' | 'DAIF';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  teacherRemarks?: string;
}

export class RecordHifzMilestoneDto {
  @IsUUID()
  studentId!: string;

  @IsIn(['QUARTER_QURAN', 'HALF_QURAN', 'FULL_KHATAM', 'NAZERA_COMPLETE'])
  milestoneType!: 'QUARTER_QURAN' | 'HALF_QURAN' | 'FULL_KHATAM' | 'NAZERA_COMPLETE';

  @IsDateString()
  completionDate!: string;

  @IsInt()
  @Min(1)
  @Max(30)
  totalParasCompleted!: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsBoolean()
  issueCertificate?: boolean;
}

// -----------------------------------------------------------------------------
// Hostel / Residential DTOs
// -----------------------------------------------------------------------------

export class CreateHostelBuildingDto {
  @IsString()
  @MaxLength(150)
  nameBn!: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  nameAr?: string;

  @IsString()
  @MaxLength(150)
  nameEn!: string;

  @IsString()
  @MaxLength(50)
  code!: string;

  @IsOptional()
  @IsIn(['MALE', 'FEMALE'])
  gender?: 'MALE' | 'FEMALE';

  @IsOptional()
  @IsInt()
  @Min(0)
  capacity?: number;

  @IsOptional()
  @IsUUID()
  wardenId?: string;
}

export class CreateHostelRoomDto {
  @IsUUID()
  buildingId!: string;

  @IsString()
  @MaxLength(50)
  roomNumber!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  floor?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @IsOptional()
  @IsIn(['DORMITORY', 'SHARED_4', 'SHARED_2', 'SINGLE'])
  roomType?: 'DORMITORY' | 'SHARED_4' | 'SHARED_2' | 'SINGLE';

  @IsOptional()
  @IsInt()
  @Min(0)
  monthlyFeeMinor?: number;

  @IsOptional()
  @IsUUID()
  feePlanId?: string;
}

export class CreateHostelBedDto {
  @IsUUID()
  roomId!: string;

  @IsString()
  @MaxLength(50)
  bedNumber!: string;
}

export class AllocateBedDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  bedId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  remarks?: string;
}

export class TransferBedDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  toBedId!: string;

  @IsString()
  @MaxLength(500)
  reason!: string;
}

export class VacateBedDto {
  @IsUUID()
  allocationId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class CreateHostelMealPlanDto {
  @IsString()
  @MaxLength(150)
  nameBn!: string;

  @IsString()
  @MaxLength(150)
  nameEn!: string;

  @IsString()
  @MaxLength(50)
  code!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  monthlyFeeMinor?: number;

  @IsOptional()
  @IsBoolean()
  isRamadanSpecial?: boolean;
}

export class RecordMealAttendanceDto {
  @IsUUID()
  studentId!: string;

  @IsDateString()
  mealDate!: string;

  @IsIn(['BREAKFAST', 'LUNCH', 'DINNER', 'SEHRI', 'IFTAR'])
  mealType!: 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SEHRI' | 'IFTAR';

  @IsOptional()
  @IsIn(['PRESENT', 'ABSENT', 'SPECIAL_DIET'])
  status?: 'PRESENT' | 'ABSENT' | 'SPECIAL_DIET';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  remarks?: string;
}

export class CreateVisitorLogDto {
  @IsUUID()
  studentId!: string;

  @IsString()
  @MaxLength(150)
  visitorName!: string;

  @IsString()
  @MaxLength(50)
  relationship!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  visitorPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  nidOrIdMasked?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CheckoutVisitorLogDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CreateOutpassRequestDto {
  @IsUUID()
  studentId!: string;

  @IsOptional()
  @IsString()
  outpassType?: string;

  @IsString()
  @MaxLength(500)
  reason!: string;

  @IsString()
  @MaxLength(255)
  destination!: string;

  @IsDateString()
  outTimeExpected!: string;

  @IsDateString()
  returnTimeExpected!: string;
}

export class ConfirmOutpassGuardianDto {
  @IsUUID()
  outpassId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  guardianNotes?: string;
}

export class ApproveOutpassDto {
  @IsUUID()
  outpassId!: string;

  @IsBoolean()
  approved!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  staffNotes?: string;
}

export class GateCheckOutpassDto {
  @IsUUID()
  outpassId!: string;

  @IsIn(['CHECK_OUT', 'CHECK_IN'])
  action!: 'CHECK_OUT' | 'CHECK_IN';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class RecordNightAttendanceDto {
  @IsUUID()
  studentId!: string;

  @IsDateString()
  attendanceDate!: string;

  @IsIn(['PRESENT', 'ABSENT_UNEXCUSED', 'ON_LEAVE', 'HOSPITAL_SICKBAY'])
  status!: 'PRESENT' | 'ABSENT_UNEXCUSED' | 'ON_LEAVE' | 'HOSPITAL_SICKBAY';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  remarks?: string;
}

export class CreateHostelIncidentDto {
  @IsUUID()
  studentId!: string;

  @IsDateString()
  incidentDate!: string;

  @IsOptional()
  @IsIn(['MINOR', 'MODERATE', 'SEVERE'])
  severity?: 'MINOR' | 'MODERATE' | 'SEVERE';

  @IsString()
  @MaxLength(200)
  title!: string;

  @IsString()
  @MaxLength(2000)
  description!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  actionTaken?: string;

  @IsOptional()
  @IsUUID()
  disciplineIncidentId?: string; // Reference only
}
