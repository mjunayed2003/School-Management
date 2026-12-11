import { Body, Controller, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  InventoryPermissionGuard,
  RequireInventoryPermission,
} from './guards/inventory-permission.guard.js';
import { InventoryCatalogService } from './services/inventory-catalog.service.js';
import { InventorySupplierService } from './services/inventory-supplier.service.js';
import { InventoryPurchaseService } from './services/inventory-purchase.service.js';
import { InventoryStockService } from './services/inventory-stock.service.js';
import { CreateStoreDto, ListStoresQueryDto, UpdateStoreDto } from './dto/store.dto.js';
import {
  CreateInventoryItemDto,
  ListInventoryItemsQueryDto,
  UpdateInventoryItemDto,
} from './dto/item.dto.js';
import { CreateSupplierDto, ListSuppliersQueryDto, UpdateSupplierDto } from './dto/supplier.dto.js';
import {
  ApprovePurchaseRequestDto,
  CreatePurchaseRequestDto,
  ListPurchasesQueryDto,
} from './dto/purchase-request.dto.js';
import {
  IssueToDepartmentDto,
  ListStockTransactionsQueryDto,
  RecordStockInDto,
  RecordStockOutDto,
  StockAdjustmentDto,
} from './dto/stock-transaction.dto.js';
import { serializeInventoryPayload } from './inventory-serializer.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('inventory')
@UseGuards(JwtAuthGuard, TenantAuthGuard, InventoryPermissionGuard)
export class InventoryController {
  constructor(
    private readonly catalogService: InventoryCatalogService,
    private readonly supplierService: InventorySupplierService,
    private readonly purchaseService: InventoryPurchaseService,
    private readonly stockService: InventoryStockService,
  ) {}

  // ==========================================================================
  // Stores
  // ==========================================================================

  @Post('stores')
  @RequireInventoryPermission('inventory.manage')
  async createStore(@Req() req: RequestWithPrincipal, @Body() dto: CreateStoreDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.catalogService.createStore(principal.tenantId, dto, principal),
    );
  }

  @Put('stores/:id')
  @RequireInventoryPermission('inventory.manage')
  async updateStore(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateStoreDto,
  ) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.catalogService.updateStore(principal.tenantId, id, dto, principal),
    );
  }

  @Get('stores')
  @RequireInventoryPermission('inventory.read')
  async listStores(@Req() req: RequestWithPrincipal, @Query() query: ListStoresQueryDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.catalogService.listStores(principal.tenantId, query),
    );
  }

  // ==========================================================================
  // Catalog Items & Alerts
  // ==========================================================================

  @Post('items')
  @RequireInventoryPermission('inventory.manage')
  async createItem(@Req() req: RequestWithPrincipal, @Body() dto: CreateInventoryItemDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.catalogService.createItem(principal.tenantId, dto, principal),
    );
  }

  @Put('items/:id')
  @RequireInventoryPermission('inventory.manage')
  async updateItem(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateInventoryItemDto,
  ) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.catalogService.updateItem(principal.tenantId, id, dto, principal),
    );
  }

  @Get('items')
  @RequireInventoryPermission('inventory.read')
  async listItems(@Req() req: RequestWithPrincipal, @Query() query: ListInventoryItemsQueryDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.catalogService.listItems(principal.tenantId, query),
    );
  }

  @Get('items/alerts/low-stock')
  @RequireInventoryPermission('inventory.read')
  async checkLowStock(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.catalogService.checkLowStockAlerts(principal.tenantId),
    );
  }

  // ==========================================================================
  // Suppliers
  // ==========================================================================

  @Post('suppliers')
  @RequireInventoryPermission('inventory.manage')
  async createSupplier(@Req() req: RequestWithPrincipal, @Body() dto: CreateSupplierDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.supplierService.createSupplier(principal.tenantId, dto, principal),
    );
  }

  @Put('suppliers/:id')
  @RequireInventoryPermission('inventory.manage')
  async updateSupplier(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateSupplierDto,
  ) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.supplierService.updateSupplier(principal.tenantId, id, dto, principal),
    );
  }

  @Get('suppliers')
  @RequireInventoryPermission('inventory.read')
  async listSuppliers(@Req() req: RequestWithPrincipal, @Query() query: ListSuppliersQueryDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.supplierService.listSuppliers(principal.tenantId, query),
    );
  }

  // ==========================================================================
  // Purchase Requests & Approval Workflow
  // ==========================================================================

  @Post('purchases')
  @RequireInventoryPermission('inventory.manage')
  async createPurchaseRequest(
    @Req() req: RequestWithPrincipal,
    @Body() dto: CreatePurchaseRequestDto,
  ) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.purchaseService.createPurchaseRequest(principal.tenantId, dto, principal),
    );
  }

  @Post('purchases/:id/approve')
  @RequireInventoryPermission('inventory.approve')
  async approvePurchaseRequest(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: ApprovePurchaseRequestDto,
  ) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.purchaseService.approvePurchaseRequest(principal.tenantId, id, dto, principal),
    );
  }

  @Get('purchases')
  @RequireInventoryPermission('inventory.read')
  async listPurchases(@Req() req: RequestWithPrincipal, @Query() query: ListPurchasesQueryDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.purchaseService.listPurchaseRequests(principal.tenantId, query),
    );
  }

  // ==========================================================================
  // Stock Transactions (In, Out, Issue, Adjust)
  // ==========================================================================

  @Post('stock/in')
  @RequireInventoryPermission('inventory.manage')
  async recordStockIn(@Req() req: RequestWithPrincipal, @Body() dto: RecordStockInDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.stockService.recordStockIn(principal.tenantId, dto, principal),
    );
  }

  @Post('stock/out')
  @RequireInventoryPermission('inventory.manage')
  async recordStockOut(@Req() req: RequestWithPrincipal, @Body() dto: RecordStockOutDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.stockService.recordStockOut(principal.tenantId, dto, principal),
    );
  }

  @Post('stock/issue')
  @RequireInventoryPermission('inventory.manage')
  async issueToDepartment(@Req() req: RequestWithPrincipal, @Body() dto: IssueToDepartmentDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.stockService.issueToDepartment(principal.tenantId, dto, principal),
    );
  }

  @Post('stock/adjust')
  @RequireInventoryPermission('inventory.approve')
  async recordStockAdjustment(@Req() req: RequestWithPrincipal, @Body() dto: StockAdjustmentDto) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.stockService.recordStockAdjustment(principal.tenantId, dto, principal),
    );
  }

  @Get('stock/transactions')
  @RequireInventoryPermission('inventory.read')
  async listTransactions(
    @Req() req: RequestWithPrincipal,
    @Query() query: ListStockTransactionsQueryDto,
  ) {
    const principal = req.user!;
    return serializeInventoryPayload(
      await this.stockService.listTransactions(principal.tenantId, query),
    );
  }
}
