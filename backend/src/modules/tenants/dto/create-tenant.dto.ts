import { InstitutionType, PlanTier } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateTenantDto {
  @IsString()
  @IsNotEmpty({ message: 'Bangla name is required' })
  @MaxLength(255)
  nameBn!: string;

  @IsString()
  @IsNotEmpty({ message: 'English name is required' })
  @MaxLength(255)
  nameEn!: string;

  @IsString()
  @IsNotEmpty({ message: 'Subdomain is required' })
  @MaxLength(63)
  subdomain!: string;

  @IsEnum(InstitutionType, {
    message: 'Institution type must be one of: KG, SCHOOL, MADRASA, COLLEGE, POLYTECHNIC',
  })
  institutionType: InstitutionType = InstitutionType.SCHOOL;

  @IsEnum(PlanTier, {
    message: 'Plan tier must be one of: BASIC, STANDARD, PREMIUM',
  })
  @IsOptional()
  plan: PlanTier = PlanTier.STANDARD;
}
