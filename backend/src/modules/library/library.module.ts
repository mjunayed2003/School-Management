import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { LibraryController } from './library.controller.js';
import { LibraryCatalogService } from './services/library-catalog.service.js';
import { LibraryMemberService } from './services/library-member.service.js';
import { LibraryCirculationService } from './services/library-circulation.service.js';
import { LibraryReportService } from './services/library-report.service.js';
import { LibraryPermissionGuard } from './guards/library-permission.guard.js';
import { LibraryPublicServiceImpl } from './library.public-api.js';

@Module({
  imports: [CoreModule],
  controllers: [LibraryController],
  providers: [
    LibraryCatalogService,
    LibraryMemberService,
    LibraryCirculationService,
    LibraryReportService,
    LibraryPermissionGuard,
    LibraryPublicServiceImpl,
    {
      provide: 'LibraryPublicService',
      useClass: LibraryPublicServiceImpl,
    },
  ],
  exports: [
    LibraryCatalogService,
    LibraryMemberService,
    LibraryCirculationService,
    LibraryReportService,
    LibraryPublicServiceImpl,
    'LibraryPublicService',
  ],
})
export class LibraryModule {}
