import type { AuthenticatedPrincipal } from '../tenant-context.interface.js';

export interface TestTenantFixture {
  tenantId: string;
  name: string;
  slug: string;
  user: AuthenticatedPrincipal;
}

export const TEST_TENANT_A: TestTenantFixture = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  name: 'Tenant Alpha School',
  slug: 'tenant-alpha',
  user: {
    userId: 'aaaaaaaa-1111-4111-8111-111111111111',
    tenantId: '11111111-1111-4111-8111-111111111111',
    role: 'ADMIN',
    email: 'admin@alpha.edu.bd',
  },
};

export const TEST_TENANT_B: TestTenantFixture = {
  tenantId: '22222222-2222-4222-8222-222222222222',
  name: 'Tenant Beta College',
  slug: 'tenant-beta',
  user: {
    userId: 'bbbbbbbb-2222-4222-8222-222222222222',
    tenantId: '22222222-2222-4222-8222-222222222222',
    role: 'ADMIN',
    email: 'admin@beta.edu.bd',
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
