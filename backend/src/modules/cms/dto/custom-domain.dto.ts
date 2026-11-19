import { IsBoolean, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class CreateCustomDomainDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @Matches(/^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/, {
    message: 'Invalid domain name format (e.g. school.edu.bd or www.school.edu.bd)',
  })
  domain!: string;
}

export class VerifyCustomDomainDto {
  @IsString()
  @IsNotEmpty()
  domainId!: string;
}

export class ToggleCustomDomainDto {
  @IsBoolean()
  isActive!: boolean;
}
