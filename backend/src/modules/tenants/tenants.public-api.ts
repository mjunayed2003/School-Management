import type { Tenant } from '@prisma/client';

export abstract class TenantsPublicService {
  abstract findById(tenantId: string): Promise<Tenant>;
  abstract findBySubdomain(subdomain: string): Promise<Tenant>;
}
