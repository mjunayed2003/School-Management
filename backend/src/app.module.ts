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
import { DataImportModule } from './modules/data-import/data-import.module.js';
import { AdmissionsModule } from './modules/admissions/admissions.module.js';
import { AttendanceModule } from './modules/attendance/attendance.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { FeeStructureModule } from './modules/fee-structure/fee-structure.module.js';
import { FinanceModule } from './modules/finance/finance.module.js';
import { ExamsModule } from './modules/exams/exams.module.js';
import { GradingModule } from './modules/grading/grading.module.js';
import { GuardiansModule } from './modules/guardians/guardians.module.js';
import { PlatformModule } from './modules/platform/platform.module.js';
import { StudentsModule } from './modules/students/students.module.js';
import { TeachersModule } from './modules/teachers/teachers.module.js';
import { TenantsModule } from './modules/tenants/tenants.module.js';
import { PromotionModule } from './modules/promotion/promotion.module.js';
import { CertificatesModule } from './modules/certificates/certificates.module.js';
import { IdCardsModule } from './modules/id-cards/id-cards.module.js';
import { WelfareCommonModule } from './modules/welfare-common/welfare-common.module.js';
import { DisciplineModule } from './modules/discipline/discipline.module.js';
import { HealthRecordsModule } from './modules/health-records/health-records.module.js';
import { CounselingModule } from './modules/counseling/counseling.module.js';
import { KgModule } from './modules/kg/kg.module.js';
import { MadrasaModule } from './modules/madrasa/madrasa.module.js';
import { NoticesModule } from './modules/notices/notices.module.js';
import { EventsCalendarModule } from './modules/events-calendar/events-calendar.module.js';
import { MessagingModule } from './modules/messaging/messaging.module.js';
import { ComplaintsModule } from './modules/complaints/complaints.module.js';
import { VisitorsModule } from './modules/visitors/visitors.module.js';
import { SemesterSystemModule } from './modules/semester-system/semester-system.module.js';
import { CourseRegistrationModule } from './modules/course-registration/course-registration.module.js';
import { FormFillupModule } from './modules/form-fillup/form-fillup.module.js';
import { TimetableModule } from './modules/timetable/timetable.module.js';
import { DevicesModule } from './modules/devices/devices.module.js';
import { PayrollModule } from './modules/payroll/payroll.module.js';
import { LibraryModule } from './modules/library/library.module.js';
import { TransportModule } from './modules/transport/transport.module.js';
import { CanteenModule } from './modules/canteen/canteen.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { CmsModule } from './modules/cms/cms.module.js';
import { HrModule } from './modules/hr/hr.module.js';
import { RecruitmentModule } from './modules/recruitment/recruitment.module.js';
import { AccountingModule } from './modules/accounting/accounting.module.js';
import { ScholarshipsModule } from './modules/scholarships/scholarships.module.js';
import { DonationsModule } from './modules/donations/donations.module.js';
import { AssetsModule } from './modules/assets/assets.module.js';
import { LmsModule } from './modules/lms/lms.module.js';
import { OnlineExamsModule } from './modules/online-exams/online-exams.module.js';
import { AiModule } from './modules/ai/ai.module.js';
import { BranchesModule } from './modules/branches/branches.module.js';
import { ReportingModule } from './modules/reporting/reporting.module.js';
import { GovReportsModule } from './modules/gov-reports/gov-reports.module.js';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.js';
import { SupportTicketsModule } from './modules/support-tickets/support-tickets.module.js';
import { OnboardingModule } from './modules/onboarding/onboarding.module.js';
import { IntegrationsApiModule } from './modules/integrations-api/integrations-api.module.js';
import { TenantApplicationsModule } from './modules/tenant-applications/tenant-applications.module.js';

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
    DataImportModule,
    AdmissionsModule,
    NotificationsModule,
    AttendanceModule,
    FinanceModule,
    ExamsModule,
    PromotionModule,
    CertificatesModule,
    IdCardsModule,
    WelfareCommonModule,
    DisciplineModule,
    HealthRecordsModule,
    CounselingModule,
    KgModule,
    MadrasaModule,
    NoticesModule,
    EventsCalendarModule,
    MessagingModule,
    ComplaintsModule,
    VisitorsModule,
    SemesterSystemModule,
    CourseRegistrationModule,
    FormFillupModule,
    TimetableModule,
    DevicesModule,
    PayrollModule,
    LibraryModule,
    TransportModule,
    CanteenModule,
    InventoryModule,
    CmsModule,
    HrModule,
    RecruitmentModule,
    AccountingModule,
    ScholarshipsModule,
    DonationsModule,
    AssetsModule,
    LmsModule,
    OnlineExamsModule,
    AiModule,
    BranchesModule,
    ReportingModule,
    GovReportsModule,
    SubscriptionsModule,
    SupportTicketsModule,
    OnboardingModule,
    IntegrationsApiModule,
    TenantApplicationsModule,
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
