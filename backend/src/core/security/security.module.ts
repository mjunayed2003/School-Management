import { Global, Module } from '@nestjs/common';
import { CipherService } from './cipher.service.js';
import { RateLimiterGuard } from './rate-limiter.guard.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({
  providers: [RedisService, RateLimiterGuard, CipherService],
  exports: [RedisService, RateLimiterGuard, CipherService],
})
export class SecurityModule {}
