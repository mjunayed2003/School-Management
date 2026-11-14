import { Global, Module } from '@nestjs/common';
import { RateLimiterGuard } from './rate-limiter.guard.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({
  providers: [RedisService, RateLimiterGuard],
  exports: [RedisService, RateLimiterGuard],
})
export class SecurityModule {}
