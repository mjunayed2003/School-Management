import { Body, Controller, Get, Inject, Post } from '@nestjs/common';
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
    return { message: dto.message };
  }

  @Get('test/error')
  triggerError(): void {
    throw new Error('Database query failure: SELECT * FROM sensitive_students_table');
  }
}
