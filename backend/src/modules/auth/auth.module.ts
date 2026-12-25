import { forwardRef, Global, Module } from '@nestjs/common';
import { AuditModule } from '../../core/audit/audit.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { TenancyModule } from '../../core/tenancy/tenancy.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AuthController } from './auth.controller.js';
import { AuthPublicService } from './auth.public-api.js';
import { AuthService } from './auth.service.js';
import { AuthMailService } from './auth-mail.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { MfaGuard } from './guards/mfa.guard.js';
import { TwoFactorSetupGuard } from './guards/two-factor-setup.guard.js';
import { LockoutService } from './lockout.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';
import { TotpService } from './totp.service.js';
import { TwoFactorService } from './two-factor.service.js';

@Global()
@Module({
  imports: [DatabaseModule, TenancyModule, AuditModule, forwardRef(() => NotificationsModule)],
  controllers: [AuthController],
  providers: [
    PasswordService,
    TokenService,
    LockoutService,
    AuthMailService,
    TotpService,
    TwoFactorService,
    AuthService,
    {
      provide: AuthPublicService,
      useExisting: AuthService,
    },
    JwtAuthGuard,
    MfaGuard,
    TwoFactorSetupGuard,
  ],
  exports: [
    AuthService,
    AuthPublicService,
    PasswordService,
    TokenService,
    TotpService,
    TwoFactorService,
    JwtAuthGuard,
    MfaGuard,
    TwoFactorSetupGuard,
  ],
})
export class AuthModule {}
