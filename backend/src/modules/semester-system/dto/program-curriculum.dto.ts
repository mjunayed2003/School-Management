import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CreateDepartmentDto {
  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsString()
  @IsNotEmpty()
  nameEn!: string;

  @IsString()
  @IsNotEmpty()
  nameBn!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsUUID()
  @IsOptional()
  headTeacherId?: string;
}

export class CreateAcademicProgramDto {
  @IsUUID()
  @IsNotEmpty()
  departmentId!: string;

  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsString()
  @IsNotEmpty()
  nameEn!: string;

  @IsString()
  @IsNotEmpty()
  nameBn!: string;

  @IsString()
  @IsIn(['HONOURS', 'DEGREE_PASS', 'DIPLOMA', 'HSC', 'MASTERS'])
  degreeType!: string;

  @IsNumber()
  @Min(1)
  @Max(300)
  totalCreditsRequired!: number;

  @IsInt()
  @Min(1)
  @Max(6)
  durationYears!: number;

  @IsInt()
  @Min(1)
  @Max(12)
  totalSemesters!: number;

  @IsNumber()
  @Min(1.0)
  @Max(4.0)
  @IsOptional()
  passingCgpa?: number = 2.0;

  @IsString()
  @IsIn(['COLLEGE', 'POLYTECHNIC'])
  @IsOptional()
  institutionType?: string = 'COLLEGE';
}

export class CreateCurriculumDto {
  @IsUUID()
  @IsNotEmpty()
  programId!: string;

  @IsInt()
  @Min(2000)
  @Max(2100)
  regulationYear!: number;

  @IsString()
  @IsNotEmpty()
  nameEn!: string;

  @IsString()
  @IsNotEmpty()
  nameBn!: string;

  @IsNumber()
  @Min(1)
  @Max(40)
  minCreditPerSemester!: number;

  @IsNumber()
  @Min(1)
  @Max(40)
  maxCreditPerSemester!: number;

  @IsNumber()
  @Min(1)
  @Max(300)
  totalCredits!: number;

  @IsUUID()
  @IsOptional()
  gradingScaleId?: string;

  @IsUUID()
  @IsOptional()
  gradingPolicyId?: string;

  @IsString()
  @IsIn(['NATIONAL_UNIVERSITY', 'BTEB', 'STANDARD'])
  @IsOptional()
  templateType?: string = 'NATIONAL_UNIVERSITY';

  @IsString()
  @IsIn(['HIGHEST_GRADE', 'LATEST_GRADE', 'CAPPED_GRADE'])
  @IsOptional()
  retakePolicy?: string = 'HIGHEST_GRADE';

  @IsNumber()
  @Min(1.0)
  @Max(4.0)
  @IsOptional()
  retakeGradeCap?: number = 2.5;

  @IsInt()
  @Min(0)
  @Max(5)
  @IsOptional()
  maxImprovementAttempts?: number = 2;

  @IsNumber()
  @Min(1.0)
  @Max(4.0)
  @IsOptional()
  probationCgpaThreshold?: number = 2.0;
}

export class CreateCurriculumCourseDto {
  @IsUUID()
  @IsNotEmpty()
  curriculumId!: string;

  @IsString()
  @IsNotEmpty()
  courseCode!: string;

  @IsString()
  @IsNotEmpty()
  courseTitleEn!: string;

  @IsString()
  @IsNotEmpty()
  courseTitleBn!: string;

  @IsNumber()
  @Min(0.5)
  @Max(12.0)
  creditHours!: number;

  @IsString()
  @IsIn(['THEORY', 'PRACTICAL', 'LAB', 'PROJECT'])
  @IsOptional()
  courseType?: string = 'THEORY';

  @IsInt()
  @Min(1)
  @Max(12)
  semesterNumber!: number;

  @IsBoolean()
  @IsOptional()
  isElective?: boolean = false;

  @IsString()
  @IsOptional()
  electiveGroupId?: string;

  @IsNumber()
  @Min(0)
  @Max(200)
  @IsOptional()
  continuousMaxMarks?: number = 40;

  @IsNumber()
  @Min(0)
  @Max(200)
  @IsOptional()
  theoryFinalMaxMarks?: number = 60;

  @IsNumber()
  @Min(0)
  @Max(200)
  @IsOptional()
  practicalMaxMarks?: number = 0;

  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  passPercentageContinuous?: number = 40;

  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  passPercentageTheory?: number = 40;

  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  passPercentagePractical?: number = 40;
}

export class AddCoursePrerequisiteDto {
  @IsUUID()
  @IsNotEmpty()
  curriculumCourseId!: string;

  @IsString()
  @IsNotEmpty()
  prerequisiteCourseCode!: string;

  @IsNumber()
  @Min(1.0)
  @Max(4.0)
  @IsOptional()
  minGradePoint?: number = 2.0;
}
