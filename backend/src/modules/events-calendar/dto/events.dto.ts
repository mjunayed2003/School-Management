import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(200)
  title!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  location?: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsBoolean()
  @IsOptional()
  isAllDay?: boolean;

  @IsString()
  @IsIn([
    'ACADEMIC',
    'HOLIDAY',
    'EXAM',
    'PARENT_MEETING',
    'SPORTS',
    'CULTURAL',
    'MEETING',
    'ACTIVITY',
    'OTHER',
  ])
  eventType!:
    | 'ACADEMIC'
    | 'HOLIDAY'
    | 'EXAM'
    | 'PARENT_MEETING'
    | 'SPORTS'
    | 'CULTURAL'
    | 'MEETING'
    | 'ACTIVITY'
    | 'OTHER';

  @IsString()
  @IsIn(['ALL', 'ROLE', 'LEVEL', 'SECTION', 'INDIVIDUAL'])
  audienceType!: 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetRoles?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetLevelIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetSectionIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetUserIds?: string[];

  @IsBoolean()
  @IsOptional()
  isRsvpRequired?: boolean;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  maxAttendees?: number;

  @IsBoolean()
  @IsOptional()
  syncWithAttendanceHoliday?: boolean;
}

export class UpdateEventDto {
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(200)
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  location?: string;

  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;

  @IsBoolean()
  @IsOptional()
  isAllDay?: boolean;

  @IsString()
  @IsIn(['ACADEMIC', 'HOLIDAY', 'EXAM', 'PARENT_MEETING', 'SPORTS', 'CULTURAL', 'OTHER'])
  @IsOptional()
  eventType?: 'ACADEMIC' | 'HOLIDAY' | 'EXAM' | 'PARENT_MEETING' | 'SPORTS' | 'CULTURAL' | 'OTHER';

  @IsString()
  @IsIn(['ALL', 'ROLE', 'LEVEL', 'SECTION', 'INDIVIDUAL'])
  @IsOptional()
  audienceType?: 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetRoles?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetLevelIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetSectionIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetUserIds?: string[];

  @IsBoolean()
  @IsOptional()
  isRsvpRequired?: boolean;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  maxAttendees?: number;
}

export class RespondEventRsvpDto {
  @IsString()
  @IsIn(['ATTENDING', 'NOT_ATTENDING', 'MAYBE', 'DECLINED'])
  status!: 'ATTENDING' | 'NOT_ATTENDING' | 'MAYBE' | 'DECLINED';

  @IsString()
  @IsOptional()
  @MaxLength(255)
  responseNotes?: string;
}

export class QueryEventsDto {
  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;

  @IsString()
  @IsOptional()
  eventType?: string;

  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  includeHijri?: boolean;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  limit?: number;
}
