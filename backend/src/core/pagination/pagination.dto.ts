import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const HARD_MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 20;

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(HARD_MAX_PAGE_SIZE)
  limit?: number = DEFAULT_PAGE_SIZE;

  get skip(): number {
    const p = this.page && this.page > 0 ? this.page : 1;
    const l =
      this.limit && this.limit > 0 ? Math.min(this.limit, HARD_MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE;
    return (p - 1) * l;
  }

  get take(): number {
    return this.limit && this.limit > 0
      ? Math.min(this.limit, HARD_MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;
  }
}
