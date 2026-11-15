import { type CustomDecorator, SetMetadata } from '@nestjs/common';
import type { AppFeature } from './feature-flags.types.js';

export const REQUIRED_FEATURE_KEY = 'REQUIRED_FEATURE_KEY';

/**
 * Declarative route decorator that restricts access to endpoints unless
 * the specified feature is active in the tenant's plan or enabled via an explicit flag.
 */
export const RequiresFeature = (feature: AppFeature | string): CustomDecorator<string> =>
  SetMetadata(REQUIRED_FEATURE_KEY, feature);
