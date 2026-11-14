import { validateStartupConfig } from '../src/core/config/env.validator.js';

/**
 * Database Seed Script
 *
 * Baseline seed placeholder executed via `pnpm db:seed`.
 * Enforces startup safety check so it never seeds unauthorized databases.
 */

async function main(): Promise<void> {
  validateStartupConfig(process.env);
  console.log('[PrismaSeed] Baseline seed completed. No business logic seeded.');
}

main().catch((error: unknown) => {
  console.error('[PrismaSeed] Database seed failed:', error);
  process.exit(1);
});
