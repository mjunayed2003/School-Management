import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CoreModule } from './core/core.module.js';
import { RateLimiterGuard } from './core/security/rate-limiter.guard.js';
import { AcademicStructureModule } from './modules/academic-structure/academic-structure.module.js';
import { AuditLogsModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BrandingModule } from './modules/branding/branding.module.js';
import { FeeStructureModule } from './modules/fee-structure/fee-structure.module.js';
import { GradingModule } from './modules/grading/grading.module.js';
import { GuardiansModule } from './modules/guardians/guardians.module.js';
import { PlatformModule } from './modules/platform/platform.module.js';
import { StudentsModule } from './modules/students/students.module.js';
import { TeachersModule } from './modules/teachers/teachers.module.js';
import { TenantsModule } from './modules/tenants/tenants.module.js';

@Module({
  imports: [
    CoreModule,
    TenantsModule,
    AuditLogsModule,
    AuthModule,
    PlatformModule,
    AcademicStructureModule,
    GradingModule,
    FeeStructureModule,
    BrandingModule,
    TeachersModule,
    GuardiansModule,
    StudentsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: RateLimiterGuard,
    },
  ],
})
export class AppModule {}
