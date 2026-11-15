import { SetMetadata } from '@nestjs/common';

export const REQUIRE_MFA_KEY = 'requireMfa';

/**
 * Decorator to enforce that the requesting session has successfully completed
 * two-factor authentication (session claim `mfaVerified: true`).
 */
export const RequireMfa = () => SetMetadata(REQUIRE_MFA_KEY, true);
