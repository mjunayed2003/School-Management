import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { DataImportService } from './data-import.service.js';
import type {
  CommitResult,
  DryRunReport,
  ImportBatchSummary,
  ImportEntityType,
  ImportFileType,
  RollbackResult,
  RowValidationError,
  RowWarning,
} from './data-import.types.js';
import {
  type CommitBatchDto,
  commitBatchSchema,
  type ImportBatchQueryDto,
  importBatchQuerySchema,
  type RollbackBatchDto,
  rollbackBatchSchema,
  type UploadImportDto,
  uploadImportSchema,
} from './dto/import.dto.js';
import {
  ImportPermissionGuard,
  RequireImportPermission,
} from './guards/import-permission.guard.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('data-import')
@UseGuards(JwtAuthGuard, TenantAuthGuard, ImportPermissionGuard)
export class DataImportController {
  constructor(
    @Inject(DataImportService)
    private readonly dataImportService: DataImportService,
  ) {}

  /**
   * Download a bilingual template (CSV with UTF-8 BOM or OpenXML .xlsx).
   */
  @Get('templates/:entityType')
  @RequireImportPermission('read')
  async downloadTemplate(
    @Param('entityType') entityTypeParam: string,
    @Query('format') formatParam: string = 'CSV',
    @Res() res: Response,
  ): Promise<void> {
    const entityType = entityTypeParam.toUpperCase() as ImportEntityType;
    if (entityType !== 'STUDENT' && entityType !== 'TEACHER' && entityType !== 'GUARDIAN') {
      throw new BadRequestException(
        `Invalid entity type '${entityTypeParam}'. Supported: STUDENT, TEACHER, GUARDIAN`,
      );
    }

    const format = (formatParam.toUpperCase() === 'XLSX' ? 'XLSX' : 'CSV') as ImportFileType;
    const template = this.dataImportService.getTemplate(entityType, format);

    res.setHeader('Content-Type', template.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${template.fileName}"`);
    res.send(template.buffer);
  }

  /**
   * Upload and validate bulk import data in Dry-Run mode.
   * Returns validation errors, warnings, counts, and top 5 row preview.
   */
  @Post('upload')
  @RequireImportPermission('run')
  @RateLimit({ max: 20, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async uploadAndDryRun(
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ): Promise<DryRunReport> {
    const principal = req.user!;
    const dto: UploadImportDto = uploadImportSchema.parse(body);

    return this.dataImportService.uploadAndDryRun(principal.tenantId, dto, principal);
  }

  /**
   * Commits a previously validated import batch into production tables.
   */
  @Post('batches/:batchId/commit')
  @RequireImportPermission('run')
  @RateLimit({ max: 10, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async commitBatch(
    @Param('batchId') batchId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ): Promise<CommitResult> {
    const principal = req.user!;
    const _dto: CommitBatchDto = commitBatchSchema.parse(body || {});

    return this.dataImportService.commitBatch(principal.tenantId, batchId, principal);
  }

  /**
   * Rolls back a committed import batch within the designated rollback window (e.g. 24h).
   */
  @Post('batches/:batchId/rollback')
  @RequireImportPermission('run')
  @RateLimit({ max: 10, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async rollbackBatch(
    @Param('batchId') batchId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ): Promise<RollbackResult> {
    const principal = req.user!;
    const dto: RollbackBatchDto = rollbackBatchSchema.parse(body);

    return this.dataImportService.rollbackBatch(principal.tenantId, batchId, dto.reason, principal);
  }

  /**
   * Lists past import batches for this tenant.
   */
  @Get('batches')
  @RequireImportPermission('read')
  async listBatches(
    @Query() query: unknown,
    @Req() req: RequestWithPrincipal,
  ): Promise<{
    data: ImportBatchSummary[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const principal = req.user!;
    const parsedQuery: ImportBatchQueryDto = importBatchQuerySchema.parse(query);

    return this.dataImportService.listBatches(principal.tenantId, parsedQuery);
  }

  /**
   * Retrieves single batch details including errors and warnings.
   */
  @Get('batches/:batchId')
  @RequireImportPermission('read')
  async getBatchById(
    @Param('batchId') batchId: string,
    @Req() req: RequestWithPrincipal,
  ): Promise<ImportBatchSummary & { errors: RowValidationError[]; warnings: RowWarning[] }> {
    const principal = req.user!;

    return this.dataImportService.getBatchById(principal.tenantId, batchId);
  }
}
