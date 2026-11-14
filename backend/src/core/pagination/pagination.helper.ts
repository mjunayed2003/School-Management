import type { PaginationQueryDto } from './pagination.dto.js';
import { DEFAULT_PAGE_SIZE, HARD_MAX_PAGE_SIZE } from './pagination.dto.js';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: PaginationMeta;
}

export function createPaginatedResponse<T>(
  data: T[],
  total: number,
  query?: PaginationQueryDto,
): PaginatedResult<T> {
  const page = query?.page && query.page > 0 ? query.page : 1;
  const rawLimit = query?.limit && query.limit > 0 ? query.limit : DEFAULT_PAGE_SIZE;
  const limit = Math.min(rawLimit, HARD_MAX_PAGE_SIZE);

  const totalPages = Math.ceil(total / limit) || 1;

  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}
