import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { CmsPublicController } from './cms-public.controller.js';
import { CmsController } from './cms.controller.js';
import { CmsPublicApi, CmsPublicApiImpl } from './cms.public-api.js';
import { CmsAdmissionService } from './services/cms-admission.service.js';
import { CmsCacheService } from './services/cms-cache.service.js';
import { CmsContactService } from './services/cms-contact.service.js';
import { CmsDirectoryService } from './services/cms-directory.service.js';
import { CmsDomainService } from './services/cms-domain.service.js';
import { CmsMediaService } from './services/cms-media.service.js';
import { CmsNewsService } from './services/cms-news.service.js';
import { CmsPageService } from './services/cms-page.service.js';
import { CmsPublicService } from './services/cms-public.service.js';
import { CmsSiteConfigService } from './services/cms-site-config.service.js';

@Module({
  imports: [CoreModule],
  controllers: [CmsController, CmsPublicController],
  providers: [
    CmsCacheService,
    CmsDomainService,
    CmsPageService,
    CmsNewsService,
    CmsMediaService,
    CmsDirectoryService,
    CmsAdmissionService,
    CmsContactService,
    CmsSiteConfigService,
    CmsPublicService,
    {
      provide: CmsPublicApi,
      useClass: CmsPublicApiImpl,
    },
  ],
  exports: [
    CmsPublicApi,
    CmsPublicService,
    CmsDomainService,
    CmsCacheService,
    CmsPageService,
    CmsSiteConfigService,
  ],
})
export class CmsModule {}
