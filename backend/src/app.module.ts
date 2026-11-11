import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ClsModule } from 'nestjs-cls';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from './database/database.module.js';
import { TenantMiddleware } from './common/middleware/tenant.middleware.js';
import { AuthModule } from './auth/auth.module.js';
import { SaasModule } from './saas/saas.module.js';
import { AcademicModule } from './academic/academic.module.js';
import { AdmissionModule } from './admission/admission.module.js';
import { StudentModule } from './student/student.module.js';
import { AttendanceModule } from './attendance/attendance.module.js';
import { ExamModule } from './exam/exam.module.js';
import { FinanceModule } from './finance/finance.module.js';
import { LmsModule } from './lms/lms.module.js';
import { OperationsModule } from './operations/operations.module.js';
import { AiModule } from './ai/ai.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
      },
    }),
    DatabaseModule,
    AuthModule,
    SaasModule,
    AcademicModule,
    AdmissionModule,
    StudentModule,
    AttendanceModule,
    ExamModule,
    FinanceModule,
    LmsModule,
    OperationsModule,
    AiModule,
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}
