import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class RegisterCoursesDto {
  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsArray()
  @IsUUID('4', { each: true })
  @IsNotEmpty()
  courseOfferingIds!: string[];

  @IsString()
  @IsNotEmpty()
  termCode!: string;

  @IsString()
  @IsIn(['SELF', 'ADVISOR', 'ADMIN'])
  @IsOptional()
  registrationType?: 'SELF' | 'ADVISOR' | 'ADMIN' = 'SELF';

  @IsString()
  @IsOptional()
  overrideReason?: string;
}

export class DropCourseDto {
  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsUUID()
  @IsNotEmpty()
  courseOfferingId!: string;

  @IsString()
  @IsOptional()
  reason?: string;
}

export class CreateRegistrationWindowDto {
  @IsUUID()
  @IsNotEmpty()
  academicYearId!: string;

  @IsString()
  @IsNotEmpty()
  termCode!: string;

  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsDateString()
  @IsNotEmpty()
  startDate!: string;

  @IsDateString()
  @IsNotEmpty()
  endDate!: string;

  @IsDateString()
  @IsNotEmpty()
  addDropDeadline!: string;

  @IsBoolean()
  @IsOptional()
  checkDuesCleared?: boolean = true;

  @IsBoolean()
  @IsOptional()
  allowLateRegistration?: boolean = false;
}
