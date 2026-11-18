import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// ============================================================================
// DIARY DTOS
// ============================================================================

export class DiaryMealsDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  breakfast?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  lunch?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  snacks?: string | undefined;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  waterIntakeOz?: number | undefined;
}

export class DiaryNapDto {
  @IsOptional()
  @IsString()
  startTime?: string | undefined;

  @IsOptional()
  @IsString()
  endTime?: string | undefined;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(600)
  durationMinutes?: number | undefined;

  @IsOptional()
  @IsEnum(['RESTFUL', 'RESTLESS', 'DID_NOT_SLEEP'])
  quality?: 'RESTFUL' | 'RESTLESS' | 'DID_NOT_SLEEP' | undefined;
}

export class DiaryToiletDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  pottyCount?: number | undefined;

  @IsOptional()
  @IsInt()
  @Min(0)
  diaperChangeCount?: number | undefined;

  @IsOptional()
  @IsInt()
  @Min(0)
  accidents?: number | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string | undefined;
}

export class CreateDiaryEntryDto {
  @IsNotEmpty()
  @IsUUID()
  sectionId!: string;

  @IsOptional()
  @IsUUID()
  studentId?: string | undefined;

  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'entryDate must be in YYYY-MM-DD format' })
  entryDate!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => DiaryMealsDto)
  meals?: DiaryMealsDto | undefined;

  @IsOptional()
  @ValidateNested()
  @Type(() => DiaryNapDto)
  nap?: DiaryNapDto | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  mood?: string | undefined;

  @IsOptional()
  @ValidateNested()
  @Type(() => DiaryToiletDto)
  toilet?: DiaryToiletDto | undefined;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  activities?: string[] | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  noteToParents?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  itemsNeeded?: string | undefined;

  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(1440)
  lockWindowMinutes?: number | undefined;
}

export class UpdateDiaryEntryDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => DiaryMealsDto)
  meals?: DiaryMealsDto | undefined;

  @IsOptional()
  @ValidateNested()
  @Type(() => DiaryNapDto)
  nap?: DiaryNapDto | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  mood?: string | undefined;

  @IsOptional()
  @ValidateNested()
  @Type(() => DiaryToiletDto)
  toilet?: DiaryToiletDto | undefined;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  activities?: string[] | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  noteToParents?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  itemsNeeded?: string | undefined;
}

export class SaveDiaryTemplateDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsArray()
  mealOptions?: string[] | undefined;

  @IsOptional()
  @IsArray()
  napOptions?: string[] | undefined;

  @IsOptional()
  @IsArray()
  moodOptions?: string[] | undefined;

  @IsOptional()
  @IsArray()
  activityOptions?: string[] | undefined;

  @IsOptional()
  @IsArray()
  toiletOptions?: string[] | undefined;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean | undefined;
}

// ============================================================================
// MILESTONE ASSESSMENT DTOS
// ============================================================================

export class SaveAssessmentDomainDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  code!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  nameBn!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  nameEn!: string;

  @IsOptional()
  @IsInt()
  displayOrder?: number | undefined;
}

export class SaveAssessmentSkillDto {
  @IsNotEmpty()
  @IsUUID()
  domainId!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  titleBn!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  titleEn!: string;

  @IsOptional()
  @IsString()
  description?: string | undefined;

  @IsOptional()
  @IsInt()
  displayOrder?: number | undefined;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean | undefined;
}

export class SingleSkillEvaluationDto {
  @IsNotEmpty()
  @IsUUID()
  skillId!: string;

  @IsNotEmpty()
  @IsEnum(['EMERGING', 'DEVELOPING', 'ACHIEVED'])
  level!: 'EMERGING' | 'DEVELOPING' | 'ACHIEVED';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  teacherNotes?: string | undefined;
}

export class RecordStudentMilestonesDto {
  @IsNotEmpty()
  @IsUUID()
  studentId!: string;

  @IsNotEmpty()
  @IsUUID()
  academicYearId!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  termName!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SingleSkillEvaluationDto)
  evaluations!: SingleSkillEvaluationDto[];
}

// ============================================================================
// PHOTO SHARING & MEDIA CONSENT DTOS
// ============================================================================

export class RecordMediaConsentDto {
  @IsNotEmpty()
  @IsUUID()
  studentId!: string;

  @IsNotEmpty()
  @IsBoolean()
  consentGiven!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | undefined;
}

export class RevokeMediaConsentDto {
  @IsNotEmpty()
  @IsUUID()
  studentId!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  revocationReason!: string;
}

export class CreateClassAlbumDto {
  @IsNotEmpty()
  @IsUUID()
  sectionId!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | undefined;
}

export class UploadMediaItemDto {
  @IsNotEmpty()
  @IsUUID()
  albumId!: string;

  @IsNotEmpty()
  @IsUUID()
  sectionId!: string;

  @IsNotEmpty()
  @IsEnum(['IMAGE', 'VIDEO'])
  mediaType!: 'IMAGE' | 'VIDEO';

  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  mimeType!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  caption?: string | undefined;

  @IsArray()
  @IsUUID(undefined, { each: true })
  taggedStudentIds!: string[];

  @IsNotEmpty()
  @IsString()
  base64Payload!: string; // Data URL or base64
}

// ============================================================================
// PICKUP AUTHORIZATION DTOS
// ============================================================================

export class CreateAuthorizedPickupDto {
  @IsNotEmpty()
  @IsUUID()
  studentId!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(150)
  name!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  relationship!: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^(?:\+?880|0)?1[13-9]\d{8}$/, {
    message: 'Valid Bangladeshi phone number required (01XXXXXXXXX)',
  })
  phone!: string;

  @IsOptional()
  @IsString()
  photoUrl?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  idNumberMasked?: string | undefined;

  @IsOptional()
  @IsBoolean()
  isBlocked?: boolean | undefined;

  @IsOptional()
  @IsString()
  blockReason?: string | undefined;
}

export class UpdateAuthorizedPickupDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  relationship?: string | undefined;

  @IsOptional()
  @IsString()
  @Matches(/^(?:\+?880|0)?1[13-9]\d{8}$/, {
    message: 'Valid Bangladeshi phone number required',
  })
  phone?: string | undefined;

  @IsOptional()
  @IsString()
  photoUrl?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  idNumberMasked?: string | undefined;

  @IsOptional()
  @IsBoolean()
  isBlocked?: boolean | undefined;

  @IsOptional()
  @IsString()
  blockReason?: string | undefined;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean | undefined;
}

export class GeneratePickupOtpDto {
  @IsNotEmpty()
  @IsUUID()
  studentId!: string;

  @IsOptional()
  @IsUUID()
  pickupPersonId?: string | undefined;

  @IsNotEmpty()
  @IsString()
  @MaxLength(150)
  personName!: string;

  @IsOptional()
  @IsEnum(['OTP_CODE', 'QR_SIGNED_TOKEN'])
  tokenType?: 'OTP_CODE' | 'QR_SIGNED_TOKEN' | undefined;
}

export class VerifyPickupDto {
  @IsNotEmpty()
  @IsUUID()
  studentId!: string;

  @IsNotEmpty()
  @IsEnum(['QR_CODE', 'ONE_TIME_CODE', 'AUTHORIZED_LIST_PHOTO', 'MANUAL_OVERRIDE'])
  method!: 'QR_CODE' | 'ONE_TIME_CODE' | 'AUTHORIZED_LIST_PHOTO' | 'MANUAL_OVERRIDE';

  @IsOptional()
  @IsString()
  code?: string | undefined;

  @IsOptional()
  @IsUUID()
  pickupPersonId?: string | undefined;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  pickupPersonName?: string | undefined;

  @IsOptional()
  @IsString()
  pickupPersonPhone?: string | undefined;

  @IsOptional()
  @IsString()
  notes?: string | undefined;
}
