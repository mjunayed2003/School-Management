import { IsArray, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class SubmitStudentSubjectChoiceDto {
  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsUUID()
  @IsNotEmpty()
  combinationId!: string;

  @IsArray()
  @IsString({ each: true })
  selectedElectiveCodes!: string[];

  @IsString()
  @IsOptional()
  fourthSubjectCode?: string;
}

export class ApproveSubjectChoiceDto {
  @IsOptional()
  @IsString()
  remarks?: string;
}
