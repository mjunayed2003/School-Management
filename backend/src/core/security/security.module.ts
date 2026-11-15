import { Global, Module } from '@nestjs/common';
import { CipherService } from './cipher.service.js';
import { FieldEncryptionService } from './field-encryption/field-encryption.service.js';
import { PiiRevealService } from './field-encryption/pii-reveal.service.js';
import { RateLimiterGuard } from './rate-limiter.guard.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({
  providers: [
    RedisService,
    RateLimiterGuard,
    FieldEncryptionService,
    PiiRevealService,
    CipherService,
  ],
  exports: [
    RedisService,
    RateLimiterGuard,
    FieldEncryptionService,
    PiiRevealService,
    CipherService,
  ],
})
export class SecurityModule {}
