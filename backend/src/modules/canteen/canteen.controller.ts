import { Body, Controller, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  CanteenPermissionGuard,
  RequireCanteenPermission,
} from './guards/canteen-permission.guard.js';
import { CanteenMenuService } from './services/canteen-menu.service.js';
import { CanteenWalletService } from './services/canteen-wallet.service.js';
import { CanteenPosService } from './services/canteen-pos.service.js';
import { CanteenRegisterService } from './services/canteen-register.service.js';
import {
  CreateMenuItemDto,
  ListMenuItemsQueryDto,
  UpdateMenuItemDto,
} from './dto/menu-item.dto.js';
import { CreateWalletDto, TopupWalletDto, UpdateWalletLimitsDto } from './dto/wallet.dto.js';
import {
  CreatePosSaleDto,
  ListCanteenSalesQueryDto,
  OfflineSyncBatchDto,
  RefundSaleDto,
} from './dto/pos-sale.dto.js';
import { CloseRegisterDto, OpenRegisterDto } from './dto/daily-register.dto.js';
import { serializeCanteenPayload } from './canteen-serializer.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('canteen')
@UseGuards(JwtAuthGuard, TenantAuthGuard, CanteenPermissionGuard)
export class CanteenController {
  constructor(
    private readonly menuService: CanteenMenuService,
    private readonly walletService: CanteenWalletService,
    private readonly posService: CanteenPosService,
    private readonly registerService: CanteenRegisterService,
  ) {}

  // ==========================================================================
  // Menu Items
  // ==========================================================================

  @Post('menu')
  @RequireCanteenPermission('canteen.manage')
  async createMenuItem(@Req() req: RequestWithPrincipal, @Body() dto: CreateMenuItemDto) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.menuService.createMenuItem(principal.tenantId, dto, principal),
    );
  }

  @Put('menu/:id')
  @RequireCanteenPermission('canteen.manage')
  async updateMenuItem(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateMenuItemDto,
  ) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.menuService.updateMenuItem(principal.tenantId, id, dto, principal),
    );
  }

  @Get('menu')
  @RequireCanteenPermission('canteen.sell')
  async listMenuItems(@Req() req: RequestWithPrincipal, @Query() query: ListMenuItemsQueryDto) {
    const principal = req.user!;
    return serializeCanteenPayload(await this.menuService.listMenuItems(principal.tenantId, query));
  }

  @Get('menu/:id')
  @RequireCanteenPermission('canteen.sell')
  async getMenuItem(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return serializeCanteenPayload(await this.menuService.getMenuItem(principal.tenantId, id));
  }

  // ==========================================================================
  // Prepaid Wallets
  // ==========================================================================

  @Post('wallets')
  @RequireCanteenPermission('canteen.manage')
  async createWallet(@Req() req: RequestWithPrincipal, @Body() dto: CreateWalletDto) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.walletService.createWallet(principal.tenantId, dto, principal),
    );
  }

  @Post('wallets/topup')
  @RequireCanteenPermission('wallet.topup')
  async topupWallet(@Req() req: RequestWithPrincipal, @Body() dto: TopupWalletDto) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.walletService.topupWallet(principal.tenantId, dto, principal),
    );
  }

  @Put('wallets/:id/limits')
  @RequireCanteenPermission('wallet.limits')
  async updateWalletLimits(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateWalletLimitsDto,
  ) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.walletService.updateWalletLimits(principal.tenantId, id, dto, principal),
    );
  }

  @Get('wallets/:id')
  @RequireCanteenPermission('wallet.limits')
  async getWalletSummary(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.walletService.getWalletSummary(principal.tenantId, id, principal),
    );
  }

  @Get('wallets/student/:studentId')
  @RequireCanteenPermission('wallet.limits')
  async getWalletByStudent(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
  ) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.walletService.getWalletByStudent(principal.tenantId, studentId, principal),
    );
  }

  // ==========================================================================
  // POS Sales & Offline Reconcile
  // ==========================================================================

  @Post('sales')
  @RequireCanteenPermission('canteen.sell')
  async processSale(@Req() req: RequestWithPrincipal, @Body() dto: CreatePosSaleDto) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.posService.processSale(principal.tenantId, dto, principal),
    );
  }

  @Get('sales')
  @RequireCanteenPermission('canteen.sell')
  async listSales(@Req() req: RequestWithPrincipal, @Query() query: ListCanteenSalesQueryDto) {
    const principal = req.user!;
    return serializeCanteenPayload(await this.posService.listSales(principal.tenantId, query));
  }

  @Post('sales/offline-sync')
  @RequireCanteenPermission('canteen.sell')
  async syncOfflineBatch(@Req() req: RequestWithPrincipal, @Body() batchDto: OfflineSyncBatchDto) {
    const principal = req.user!;
    return this.posService.reconcileOfflineBatch(principal.tenantId, batchDto, principal);
  }

  @Post('sales/refund')
  @RequireCanteenPermission('canteen.manage')
  async refundSale(@Req() req: RequestWithPrincipal, @Body() dto: RefundSaleDto) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.posService.refundSale(principal.tenantId, dto, principal),
    );
  }

  // ==========================================================================
  // Daily Cash Register Closing
  // ==========================================================================

  @Post('register/open')
  @RequireCanteenPermission('canteen.sell')
  async openRegister(@Req() req: RequestWithPrincipal, @Body() dto: OpenRegisterDto) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.registerService.openRegister(principal.tenantId, dto, principal),
    );
  }

  @Post('register/:id/close')
  @RequireCanteenPermission('canteen.manage')
  async closeRegister(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: CloseRegisterDto,
  ) {
    const principal = req.user!;
    return serializeCanteenPayload(
      await this.registerService.closeRegister(principal.tenantId, id, dto, principal),
    );
  }

  @Get('register/today')
  @RequireCanteenPermission('canteen.sell')
  async getTodayRegister(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return serializeCanteenPayload(await this.registerService.getTodayRegister(principal.tenantId));
  }
}
