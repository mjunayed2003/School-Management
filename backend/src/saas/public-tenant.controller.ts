import { Controller, Get, Query } from '@nestjs/common';
import { SaasService } from './saas.service.js';
import { Public } from '../common/decorators/public.decorator.js';

@Controller('api/v1/public')
export class PublicTenantController {
  constructor(private readonly saasService: SaasService) {}

  @Public()
  @Get('tenant-info')
  async getTenantInfo(
    @Query('domain') domain?: string,
    @Query('slug') slug?: string,
  ) {
    return this.saasService.getPublicTenantInfo({ domain, slug });
  }
}

