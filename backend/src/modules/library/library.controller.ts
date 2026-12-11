import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  LibraryPermissionGuard,
  RequireLibraryPermission,
} from './guards/library-permission.guard.js';
import { LibraryCatalogService } from './services/library-catalog.service.js';
import { LibraryMemberService } from './services/library-member.service.js';
import { LibraryCirculationService } from './services/library-circulation.service.js';
import { LibraryReportService } from './services/library-report.service.js';
import {
  AddBookCopiesDto,
  CreateLibraryBookDto,
  CreateLibraryCategoryDto,
  SearchBooksQueryDto,
  UpdateCopyStatusDto,
} from './dto/book.dto.js';
import { ListMembersQueryDto, RegisterLibraryMemberDto } from './dto/member.dto.js';
import {
  ConfigureFineRuleDto,
  IssueBookDto,
  ListIssuesQueryDto,
  RenewBookDto,
  ReportLostBookDto,
  ReturnBookDto,
  SettleLibraryFineDto,
} from './dto/issue.dto.js';
import { serializeLibraryPayload } from './library-serializer.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('library')
@UseGuards(JwtAuthGuard, TenantAuthGuard, LibraryPermissionGuard)
export class LibraryController {
  constructor(
    private readonly catalogService: LibraryCatalogService,
    private readonly memberService: LibraryMemberService,
    private readonly circulationService: LibraryCirculationService,
    private readonly reportService: LibraryReportService,
  ) {}

  // ==========================================================================
  // Categories & Books (Catalog)
  // ==========================================================================

  @Post('categories')
  @RequireLibraryPermission('library.manage')
  async createCategory(@Req() req: RequestWithPrincipal, @Body() dto: CreateLibraryCategoryDto) {
    const principal = req.user!;
    return this.catalogService.createCategory(principal.tenantId, dto, principal);
  }

  @Get('categories')
  @RequireLibraryPermission('library.read')
  async listCategories(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.catalogService.listCategories(principal.tenantId);
  }

  @Post('books')
  @RequireLibraryPermission('library.manage')
  async createBook(@Req() req: RequestWithPrincipal, @Body() dto: CreateLibraryBookDto) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.catalogService.createBook(principal.tenantId, dto, principal),
    );
  }

  @Get('books')
  @RequireLibraryPermission('library.read')
  async searchBooks(@Req() req: RequestWithPrincipal, @Query() query: SearchBooksQueryDto) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.catalogService.searchBooks(principal.tenantId, query),
    );
  }

  @Get('books/:id')
  @RequireLibraryPermission('library.read')
  async getBook(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.catalogService.getBookDetails(principal.tenantId, id),
    );
  }

  @Post('books/:id/copies')
  @RequireLibraryPermission('library.manage')
  async addCopies(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: AddBookCopiesDto,
  ) {
    const principal = req.user!;
    return this.catalogService.addBookCopies(principal.tenantId, id, dto, principal);
  }

  @Patch('copies/:id/status')
  @RequireLibraryPermission('library.manage')
  async updateCopyStatus(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateCopyStatusDto,
  ) {
    const principal = req.user!;
    return this.catalogService.updateCopyStatus(principal.tenantId, id, dto, principal);
  }

  // ==========================================================================
  // Members
  // ==========================================================================

  @Post('members')
  @RequireLibraryPermission('library.manage')
  async registerMember(@Req() req: RequestWithPrincipal, @Body() dto: RegisterLibraryMemberDto) {
    const principal = req.user!;
    return this.memberService.registerMember(principal.tenantId, dto, principal);
  }

  @Get('members')
  @RequireLibraryPermission('library.manage')
  async listMembers(@Req() req: RequestWithPrincipal, @Query() query: ListMembersQueryDto) {
    const principal = req.user!;
    return this.memberService.listMembers(principal.tenantId, query);
  }

  @Get('members/:id')
  @RequireLibraryPermission('library.read')
  async getMember(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.memberService.getMember(principal.tenantId, id);
  }

  // ==========================================================================
  // Circulation (Issue / Return / Renew / Lost)
  // ==========================================================================

  @Post('circulation/issue')
  @RequireLibraryPermission('library.issue')
  async issueBook(@Req() req: RequestWithPrincipal, @Body() dto: IssueBookDto) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.circulationService.issueBook(principal.tenantId, dto, principal),
    );
  }

  @Post('circulation/return')
  @RequireLibraryPermission('library.issue')
  async returnBook(@Req() req: RequestWithPrincipal, @Body() dto: ReturnBookDto) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.circulationService.returnBook(principal.tenantId, dto, principal),
    );
  }

  @Post('circulation/renew')
  @RequireLibraryPermission('library.issue')
  async renewBook(@Req() req: RequestWithPrincipal, @Body() dto: RenewBookDto) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.circulationService.renewBook(principal.tenantId, dto, principal),
    );
  }

  @Post('circulation/lost')
  @RequireLibraryPermission('library.issue')
  async reportLost(@Req() req: RequestWithPrincipal, @Body() dto: ReportLostBookDto) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.circulationService.reportLostBook(principal.tenantId, dto, principal),
    );
  }

  @Post('circulation/settle-fine')
  @RequireLibraryPermission('library.issue')
  async settleFine(@Req() req: RequestWithPrincipal, @Body() dto: SettleLibraryFineDto) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.circulationService.settleFine(principal.tenantId, dto, principal),
    );
  }

  @Get('circulation/issues')
  @RequireLibraryPermission('library.read')
  async listIssues(@Req() req: RequestWithPrincipal, @Query() query: ListIssuesQueryDto) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.circulationService.listIssues(principal.tenantId, query, principal),
    );
  }

  // ==========================================================================
  // Reports & Fine Rules
  // ==========================================================================

  @Get('reports/stock-taking')
  @RequireLibraryPermission('library.manage')
  async getStockTakingReport(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.reportService.getStockTakingReport(principal.tenantId),
    );
  }

  @Post('rules/fines')
  @RequireLibraryPermission('library.manage')
  async configureFineRule(@Req() req: RequestWithPrincipal, @Body() dto: ConfigureFineRuleDto) {
    const principal = req.user!;
    return serializeLibraryPayload(
      await this.reportService.configureFineRule(principal.tenantId, dto, principal),
    );
  }

  @Get('rules/fines')
  @RequireLibraryPermission('library.read')
  async getFineRule(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return serializeLibraryPayload(await this.reportService.getFineRule(principal.tenantId));
  }
}
