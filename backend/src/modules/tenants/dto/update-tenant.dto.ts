import { InstitutionType, PlanTier, TenantStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateTenantDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  nameBn?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  nameEn?: string;

  @IsEnum(InstitutionType)
  @IsOptional()
  institutionType?: InstitutionType;

  @IsEnum(PlanTier)
  @IsOptional()
  plan?: PlanTier;

  @IsEnum(TenantStatus)
  @IsOptional()
  status?: TenantStatus;
}
