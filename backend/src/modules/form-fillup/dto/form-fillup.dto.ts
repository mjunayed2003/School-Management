import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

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
  remarks?: string;
}

export class ReviewFormFillupDto {
  @IsString()
  @IsNotEmpty()
  decision!: 'APPROVE' | 'REJECT';

  @IsString()
  @IsOptional()
  rejectionReason?: string;
}

export class RecordFormFillupPaymentDto {
  @IsString()
  @IsNotEmpty()
  paymentReference!: string;
}
