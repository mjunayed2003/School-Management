import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class IssueTranscriptDto {
  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsUUID()
  @IsNotEmpty()
  curriculumId!: string;

  @IsString()
  @IsIn(['en', 'bn'])
  @IsOptional()
  language?: 'en' | 'bn' = 'en';
}

export class VerifyTranscriptDto {
  @IsString()
  @IsNotEmpty()
  token!: string;
}
