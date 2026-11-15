import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/index.js';
import { FeatureFlagsService } from './feature-flags.service.js';
import { RequiresFeatureGuard } from './requires-feature.guard.js';

@Module({
  imports: [DatabaseModule],
  providers: [FeatureFlagsService, RequiresFeatureGuard],
  exports: [FeatureFlagsService, RequiresFeatureGuard],
})
export class FeatureFlagsModule {}
