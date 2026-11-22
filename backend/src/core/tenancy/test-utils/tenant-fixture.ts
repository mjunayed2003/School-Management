import type { AuthenticatedPrincipal } from '../tenant-context.interface.js';

export interface BranchFixture {
  id: string;
  nameBn: string;
  nameEn: string;
  code: string;
  isDefault: boolean;
}

export interface TestTenantFixture {
  tenantId: string;
  name: string;
  slug: string;
  branches: {
    main: BranchFixture;
    branch2: BranchFixture;
  };
  user: AuthenticatedPrincipal;
}

export const TEST_TENANT_A: TestTenantFixture = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  name: 'Tenant Alpha School',
  slug: 'tenant-alpha',
  branches: {
    main: {
      id: '11111111-b111-4111-8111-111111111111',
      nameBn: 'প্রধান শাখা',
      nameEn: 'Main Campus',
      code: 'MAIN',
      isDefault: true,
    },
    branch2: {
      id: '11111111-b222-4111-8111-111111111111',
      nameBn: 'উত্তর শাখা',
      nameEn: 'North Campus',
      code: 'NORTH',
      isDefault: false,
    },
  },
  user: {
    userId: 'aaaaaaaa-1111-4111-8111-111111111111',
    tenantId: '11111111-1111-4111-8111-111111111111',
    role: 'ADMIN',
    email: 'admin@alpha.edu.bd',
    activeBranchId: '11111111-b111-4111-8111-111111111111',
    allowedBranchIds: [
      '11111111-b111-4111-8111-111111111111',
      '11111111-b222-4111-8111-111111111111',
    ],
    isOrgWide: true,
  },
};

export const TEST_TENANT_B: TestTenantFixture = {
  tenantId: '22222222-2222-4222-8222-222222222222',
  name: 'Tenant Beta College',
  slug: 'tenant-beta',
  branches: {
    main: {
      id: '22222222-b111-4222-8222-222222222222',
      nameBn: 'প্রধান শাখা',
      nameEn: 'Main Campus',
      code: 'MAIN',
      isDefault: true,
    },
    branch2: {
      id: '22222222-b222-4222-8222-222222222222',
      nameBn: 'ধানমন্ডি শাখা',
      nameEn: 'Dhanmondi Campus',
      code: 'DHANMONDI',
      isDefault: false,
    },
  },
  user: {
    userId: 'bbbbbbbb-2222-4222-8222-222222222222',
    tenantId: '22222222-2222-4222-8222-222222222222',
    role: 'ADMIN',
    email: 'admin@beta.edu.bd',
    activeBranchId: '22222222-b111-4222-8222-222222222222',
    allowedBranchIds: [
      '22222222-b111-4222-8222-222222222222',
      '22222222-b222-4222-8222-222222222222',
    ],
    isOrgWide: true,
  },
};

export function createMockRequest(
  principal?: AuthenticatedPrincipal,
  body?: Record<string, unknown>,
  query?: Record<string, string>,
  headers?: Record<string, string>,
) {
  return {
    user: principal,
    body: body ?? {},
    query: query ?? {},
    headers: headers ?? {},
    id: 'req-mock-id-12345',
  };
}
