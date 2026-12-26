import { Body, Controller, Get, Inject, NotFoundException, Post } from '@nestjs/common';
import { IsNotEmpty, IsString } from 'class-validator';
import { AppService } from './app.service.js';

export class EchoTestDto {
  @IsString()
  @IsNotEmpty()
  message!: string;
}

@Controller()
export class AppController {
  constructor(@Inject(AppService) private readonly appService: AppService) {}

  private assertNonProduction(): void {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException('Resource not found');
    }
  }

  @Get()
  getRoot(): { name: string; status: string; version: string } {
    return {
      name: 'Smart Campus Management Platform API',
      status: 'online',
      version: 'v1',
    };
  }

  @Get('info')
  getInfo(): { status: string; timestamp: string } {
    return this.appService.getHealthStatus();
  }

  @Post('test/echo')
  echoPayload(@Body() dto: EchoTestDto): { message: string } {
    this.assertNonProduction();
    return { message: dto.message };
  }

  @Get('test/error')
  triggerError(): void {
    this.assertNonProduction();
    throw new Error('Database query failure: SELECT * FROM sensitive_students_table');
  }
}
