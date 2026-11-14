import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { IsNotEmpty, IsString } from 'class-validator';
import { PaginationQueryDto } from '../pagination/pagination.dto.js';
import { createPaginatedResponse } from '../pagination/pagination.helper.js';
import { createGlobalValidationPipe } from './validation.pipe.js';

class CreateStudentTestDto {
  @IsString()
  @IsNotEmpty()
  name!: string;
}

describe('Core Foundation - Validation & Pagination', () => {
  const pipe = createGlobalValidationPipe();

  it('rejects unknown fields with 400 Bad Request', async () => {
    const invalidPayload = {
      name: 'Rahim Ahmed',
      unknownField: 'malicious_injected_property',
    };

    await expect(
      pipe.transform(invalidPayload, {
        type: 'body',
        metatype: CreateStudentTestDto,
      }),
    ).rejects.toThrowError(BadRequestException);
  });

  it('accepts valid payload without unknown fields', async () => {
    const validPayload = {
      name: 'Fatima Begum',
    };

    const result = await pipe.transform(validPayload, {
      type: 'body',
      metatype: CreateStudentTestDto,
    });

    expect(result.name).toBe('Fatima Begum');
  });

  it('enforces hard maximum limit of 100 on pagination query', async () => {
    const query = new PaginationQueryDto();
    query.page = 1;
    query.limit = 500; // Client attempts excessive page size

    expect(query.take).toBe(100);

    const items = Array.from({ length: 10 }, (_, i) => ({ id: i }));
    const paginated = createPaginatedResponse(items, 150, query);

    expect(paginated.meta.limit).toBe(100);
    expect(paginated.meta.total).toBe(150);
    expect(paginated.meta.totalPages).toBe(2);
    expect(paginated.meta.hasNextPage).toBe(true);
  });
});
