import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class IssueAdmitCardDto {
  @IsUUID()
  @IsNotEmpty()
  formFillupId!: string;

  @IsString()
  @IsOptional()
  centerName?: string;

  @IsString()
  @IsOptional()
  centerCode?: string;
}

export class ReissueAdmitCardDto {
  @IsString()
  @IsNotEmpty()
  reason!: string;
}
