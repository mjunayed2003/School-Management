import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class ExportBoardSubmissionDto {
  @IsUUID()
  @IsNotEmpty()
  windowId!: string;

  @IsString()
  @IsOptional()
  format?: 'CSV' | 'XLSX';

  @IsString()
  @IsOptional()
  status?: string;
}
