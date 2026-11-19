import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdateTransportConfigDto {
  @IsInt()
  @IsOptional()
  @Min(30)
  @Max(100)
  maxSpeedKmh?: number;

  @IsInt()
  @IsOptional()
  @Min(5)
  @Max(60)
  lateArrivalThresholdMinutes?: number;

  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(30)
  trailRetentionDays?: number;

  @IsBoolean()
  @IsOptional()
  notifyGuardiansOnBoarding?: boolean;

  @IsBoolean()
  @IsOptional()
  notifyGuardiansOnAlighting?: boolean;

  @IsBoolean()
  @IsOptional()
  notifyGuardiansOnAlerts?: boolean;
}
