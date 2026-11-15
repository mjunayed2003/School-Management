import { Module } from '@nestjs/common';
import { AccessModule } from '../../core/access/access.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { GuardianAccessPolicy } from './guardian.policy.js';
import { GuardiansController } from './guardians.controller.js';
import { GuardiansService } from './guardians.service.js';

@Module({
  imports: [DatabaseModule, SecurityModule, AccessModule],
  controllers: [GuardiansController],
  providers: [
    GuardiansService,
    GuardianAccessPolicy,
    {
      provide: 'GuardiansPublicService',
      useExisting: GuardiansService,
    },
  ],
  exports: [GuardiansService, GuardianAccessPolicy, 'GuardiansPublicService'],
})
export class GuardiansModule {}
