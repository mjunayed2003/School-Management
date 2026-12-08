import { Global, Module } from '@nestjs/common';
import { FileOptimizerService } from './file-optimizer.service.js';
import { StorageService } from './storage.service.js';

@Global()
@Module({
  providers: [FileOptimizerService, StorageService],
  exports: [FileOptimizerService, StorageService],
})
export class StorageModule {}
