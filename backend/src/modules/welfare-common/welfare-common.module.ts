import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { WelfareAccessLoggerService } from './services/welfare-access-logger.service.js';
import { WelfareRetentionService } from './services/welfare-retention.service.js';

@Module({
  imports: [DatabaseModule, AuditModule, SecurityModule],
  providers: [WelfareAccessLoggerService, WelfareRetentionService],
  exports: [WelfareAccessLoggerService, WelfareRetentionService],
})
export class WelfareCommonModule {}
