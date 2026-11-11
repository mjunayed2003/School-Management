import { Prisma } from '@prisma/client';
import { getCurrentTenant } from '../common/context/tenant.context.js';

export const GLOBAL_MODELS: readonly string[] = [
  'Plan',
  'PlanFeature',
  'Permission',
  'School',
  'SystemAuditLog',
  'SystemSetting',
] as const;

export const tenantExtension = Prisma.defineExtension({
  name: 'multi-tenant-filter',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const tenant = getCurrentTenant();
        const schoolId = tenant.schoolId;

        // Bypass isolation if no tenant context, model is global, or caller is Super Admin
        if (!schoolId || GLOBAL_MODELS.includes(model) || tenant.isSuperAdmin) {
          return query(args);
        }

        const operationArgs = (args ?? {}) as Record<string, any>;

        // 1. Read operations where filtering by schoolId applies
        if (
          [
            'findFirst',
            'findFirstOrThrow',
            'findMany',
            'count',
            'aggregate',
            'groupBy',
            'updateMany',
            'deleteMany',
          ].includes(operation)
        ) {
          operationArgs.where = {
            ...operationArgs.where,
            schoolId,
          };
          return query(operationArgs);
        }

        // 2. Single record lookup (findUnique / findUniqueOrThrow)
        if (operation === 'findUnique' || operation === 'findUniqueOrThrow') {
          operationArgs.where = {
            ...operationArgs.where,
            schoolId,
          };
          return query(operationArgs);
        }

        // 3. Create operations
        if (operation === 'create') {
          operationArgs.data = {
            ...operationArgs.data,
            schoolId,
          };
          return query(operationArgs);
        }

        if (operation === 'createMany') {
          if (Array.isArray(operationArgs.data)) {
            operationArgs.data = operationArgs.data.map((item: any) => ({
              ...item,
              schoolId,
            }));
          } else if (operationArgs.data) {
            operationArgs.data = {
              ...operationArgs.data,
              schoolId,
            };
          }
          return query(operationArgs);
        }

        // 4. Update / Delete single record
        if (operation === 'update' || operation === 'delete') {
          operationArgs.where = {
            ...operationArgs.where,
            schoolId,
          };
          return query(operationArgs);
        }

        // 5. Upsert operation
        if (operation === 'upsert') {
          operationArgs.create = {
            ...operationArgs.create,
            schoolId,
          };
          operationArgs.where = {
            ...operationArgs.where,
            schoolId,
          };
          return query(operationArgs);
        }

        return query(args);
      },
    },
  },
});
