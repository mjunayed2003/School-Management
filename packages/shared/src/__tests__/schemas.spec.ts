import { describe, expect, it } from 'vitest';
import {
  institutionTypeSchema,
  paginationQuerySchema,
  planTierSchema,
  uuidSchema,
} from '../schemas/index.js';

describe('Shared Zod Schemas', () => {
  it('validates UUIDs correctly', () => {
    expect(uuidSchema.safeParse('123e4567-e89b-12d3-a456-426614174000').success).toBe(true);
    expect(uuidSchema.safeParse('invalid-uuid').success).toBe(false);
  });

  it('validates and applies default pagination values', () => {
    const parsed = paginationQuerySchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(20);
  });

  it('enforces maximum pagination limit', () => {
    const invalid = paginationQuerySchema.safeParse({ limit: 500 });
    expect(invalid.success).toBe(false);
  });

  it('validates institution types and plan tiers', () => {
    expect(institutionTypeSchema.safeParse('MADRASA').success).toBe(true);
    expect(institutionTypeSchema.safeParse('UNIVERSITY').success).toBe(false);

    expect(planTierSchema.safeParse('PREMIUM').success).toBe(true);
    expect(planTierSchema.safeParse('ENTERPRISE_CUSTOM').success).toBe(false);
  });
});
