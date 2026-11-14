import { AsyncLocalStorage } from 'node:async_hooks';
import type { TenantContextState } from './tenant-context.interface.js';

const tenantAsyncLocalStorage = new AsyncLocalStorage<TenantContextState>();

export function runWithTenantContext<T>(
  context: TenantContextState,
  callback: () => Promise<T>,
): Promise<T> {
  return tenantAsyncLocalStorage.run(context, callback);
}

export function getTenantContext(): TenantContextState | undefined {
  return tenantAsyncLocalStorage.getStore();
}

export function getRequiredTenantContext(): TenantContextState {
  const ctx = getTenantContext();
  if (!ctx || !ctx.tenantId) {
    throw new Error('TenancyError: No active tenant context found in execution scope');
  }
  return ctx;
}
