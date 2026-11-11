import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { registerSchoolSchema } from './schemas/register-school.schema.js';
import type { RegisterSchoolDto } from './schemas/register-school.schema.js';
import { loginSchema } from './schemas/login.schema.js';
import type { LoginDto } from './schemas/login.schema.js';
import { refreshTokenSchema } from './schemas/refresh-token.schema.js';
import type { RefreshTokenDto } from './schemas/refresh-token.schema.js';
import { Public } from '../common/decorators/public.decorator.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import {
  CurrentSchoolId,
  CurrentUser,
} from '../common/decorators/current-user.decorator.js';

@Controller('api/v1/auth')
@UseGuards(JwtAuthGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register-school')
  async registerSchool(
    @Body({ schema: registerSchoolSchema }) dto: RegisterSchoolDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.authService.registerSchool(dto, { ip, userAgent });
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body({ schema: loginSchema }) dto: LoginDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.authService.login(dto, { ip, userAgent });
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refreshToken(
    @Body({ schema: refreshTokenSchema }) dto: RefreshTokenDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.authService.refreshToken(dto, { ip, userAgent });
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser('userId') userId: string,
    @Headers('authorization') authHeader: string,
  ) {
    const token = authHeader?.replace('Bearer ', '').trim();
    return this.authService.logout(userId, token);
  }

  @Get('me')
  async getMe(
    @CurrentUser('userId') userId: string,
    @CurrentSchoolId() schoolId: string,
  ) {
    return this.authService.getMe(userId, schoolId);
  }
}
