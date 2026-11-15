import { Global, Module } from '@nestjs/common';
import { I18nModule } from '../i18n/i18n.module.js';
import { PdfService } from './pdf.service.js';

@Global()
@Module({
  imports: [I18nModule],
  providers: [PdfService],
  exports: [PdfService],
})
export class PdfModule {}
