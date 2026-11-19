import { IsEmail, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateContactInfoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  phone!: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  alternatePhone?: string;

  @IsEmail()
  @IsNotEmpty()
  @MaxLength(120)
  email!: string;

  @IsString()
  @IsNotEmpty()
  address!: string;

  @IsString()
  @IsOptional()
  addressBn?: string;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  mapEmbedUrl?: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  officeHours?: string;

  @IsObject()
  @IsOptional()
  socialLinks?: Record<string, unknown>;
}
