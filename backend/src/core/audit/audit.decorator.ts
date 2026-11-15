import { type CustomDecorator, SetMetadata } from '@nestjs/common';
import type { AuditedMetadata } from './audit.types.js';

export const AUDITED_METADATA_KEY = 'AUDITED_METADATA_KEY';

/**
 * Declarative route decorator that automatically generates an audit log record
 * upon successful execution of the controller action.
 */
export const Audited = (metadata: AuditedMetadata): CustomDecorator<string> =>
  SetMetadata(AUDITED_METADATA_KEY, metadata);
