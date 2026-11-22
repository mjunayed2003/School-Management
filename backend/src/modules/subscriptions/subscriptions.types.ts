import type { Request } from 'express';
import type {
  DunningStage,
  PlanTier,
  PlatformInvoiceLineType,
  PlatformInvoiceStatus,
  PlatformPaymentMethod,
  PlatformPaymentStatus,
  SubscriptionBillingCycle,
  SubscriptionStatus,
} from '@prisma/client';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

export interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

export interface PlanItemizedCalculation {
  studentCount: number;
  perStudentMonthlyPoisha: number;
  calculatedStudentChargePoisha: number;
  minimumMonthlyFeePoisha: number;
  effectiveMonthlyBasePoisha: number;
  billingMonths: number;
  grossAmountPoisha: number;
  annualDiscountBasisPoints: number;
  discountPoisha: number;
  netStudentChargePoisha: number;
  setupFeePoisha: number;
  smsUsagePoisha: number;
  hardwareAddonPoisha: number;
  subtotalPoisha: number;
  taxPoisha: number;
  totalNetAmountPoisha: number;
}

export interface ProrationCalculation {
  totalDaysInCycle: number;
  remainingDays: number;
  oldMonthlyPoisha: number;
  newMonthlyPoisha: number;
  unusedOldCreditPoisha: number;
  proratedNewChargePoisha: number;
  netProratedChargePoisha: number;
}

export interface InvoiceLineItemDraft {
  description: string;
  descriptionBn?: string;
  lineType: PlatformInvoiceLineType;
  quantity: number;
  unitPricePoisha: number;
  totalAmountPoisha: number;
  metadata?: Record<string, unknown>;
}

export interface InvoiceGenerationResult {
  invoiceId: string;
  invoiceNumber: string;
  tenantId: string;
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
  dueDate: Date;
  totalNetAmountPoisha: number;
  pdfPath?: string;
  lines: InvoiceLineItemDraft[];
}

export interface DunningTransitionResult {
  tenantId: string;
  previousStage: DunningStage;
  newStage: DunningStage;
  daysOverdue: number;
  outstandingBalancePoisha: number;
  actionTaken: 'WARNING_NOTICE_SENT' | 'READ_ONLY_MODE_ACTIVATED' | 'TENANT_SUSPENDED' | 'NO_CHANGE' | 'RESTORED_ACTIVE';
  noticeSent: boolean;
}
