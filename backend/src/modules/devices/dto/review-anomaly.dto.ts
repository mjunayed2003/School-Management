import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { DeviceAnomalyStatus } from '../devices.types.js';

export class ReviewAnomalyDto {
  @IsEnum(DeviceAnomalyStatus)
  @IsNotEmpty()
  status!: DeviceAnomalyStatus;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  reviewNotes?: string;
}
