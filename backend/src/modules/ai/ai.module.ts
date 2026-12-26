import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { ConfigModule } from '../../core/config/config.module.js';
import { FeatureFlagsModule } from '../../core/feature-flags/feature-flags.module.js';
import { FakeLlmProvider } from './providers/fake-llm.provider.js';
import { AnthropicProvider } from './providers/anthropic.provider.js';
import { UniversalLlmProvider } from './providers/universal-llm.provider.js';
import { PiiGuardService } from './services/pii-guard.service.js';
import { AiGatewayService } from './services/ai-gateway.service.js';
import { PromptBuilderService } from './services/prompt-builder.service.js';
import { QuestionGeneratorService } from './services/question-generator.service.js';
import { LessonPlanGeneratorService } from './services/lesson-plan-generator.service.js';
import { RiskIndicatorService } from './services/risk-indicator.service.js';
import { AnalyticsSummaryService } from './services/analytics-summary.service.js';
import { AiSettingsService } from './services/ai-settings.service.js';
import { AiPublicApi } from './ai.public-api.js';
import { AiPermissionGuard } from './guards/ai-permission.guard.js';
import { AiController } from './ai.controller.js';

@Module({
  imports: [DatabaseModule, AuditModule, ConfigModule, FeatureFlagsModule],
  controllers: [AiController],
  providers: [
    FakeLlmProvider,
    AnthropicProvider,
    UniversalLlmProvider,
    PiiGuardService,
    AiGatewayService,
    PromptBuilderService,
    QuestionGeneratorService,
    LessonPlanGeneratorService,
    RiskIndicatorService,
    AnalyticsSummaryService,
    AiSettingsService,
    AiPublicApi,
    AiPermissionGuard,
  ],
  exports: [
    AiPublicApi,
    AiGatewayService,
    PiiGuardService,
    QuestionGeneratorService,
    LessonPlanGeneratorService,
    RiskIndicatorService,
    AnalyticsSummaryService,
  ],
})
export class AiModule {}
