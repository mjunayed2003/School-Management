import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SubmitFormFillupDto {
  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsUUID()
  @IsNotEmpty()
  windowId!: string;

  @IsUUID()
  @IsOptional()
  combinationId?: string;

  @IsUUID()
  @IsOptional()
  studentSubjectChoiceId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  remarks?: string;
}

export class ReviewFormFillupDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['APPROVE', 'REJECT'])
  decision!: 'APPROVE' | 'REJECT';

  @IsString()
  @IsOptional()
  @MaxLength(500)
  rejectionReason?: string;
}

export class RecordFormFillupPaymentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  paymentReference!: string;
}
