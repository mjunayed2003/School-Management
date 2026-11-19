import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class UpsertBoardRegistrationDto {
  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsString()
  @IsNotEmpty()
  boardName!: string;

  @IsString()
  @IsNotEmpty()
  examType!: string;

  @IsString()
  @IsNotEmpty()
  session!: string;

  @IsString()
  @IsNotEmpty()
  registrationNumber!: string;

  @IsString()
  @IsOptional()
  rollNumber?: string;

  @IsString()
  @IsOptional()
  centerCode?: string;

  @IsString()
  @IsOptional()
  instituteCode?: string;

  @IsString()
  @IsOptional()
  candidateType?: 'REGULAR' | 'IRREGULAR' | 'IMPROVEMENT';
}
