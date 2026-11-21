import type {
  DonationFundType,
  DonationPaymentMethod,
} from '@prisma/client';

export {
  DonationFundType,
  DonationPaymentMethod,
};

export interface DonationFundSummary {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  nameBn?: string | null;
  fundType: DonationFundType;
  isRestricted: boolean;
  allowedPurpose: string;
  targetAmountMinorUnits: string;
  currentBalanceMinorUnits: string;
  accountId?: string | null;
  accountCode?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DonorDetail {
  id: string;
  tenantId: string;
  donorNumber: string;
  name: string;
  nameBn?: string | null;
  phone: string; // decrypted or masked
  email?: string | null;
  address?: string | null;
  isAnonymous: boolean;
  taxId?: string | null;
  totalDonatedMinorUnits?: string;
  receiptsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DonationReceiptDetail {
  id: string;
  tenantId: string;
  receiptNumber: string;
  fundId: string;
  fundName?: string;
  fundType?: DonationFundType;
  donorId: string;
  donorName?: string;
  donorNumber?: string;
  amountMinorUnits: string;
  donationDate: string;
  paymentMethod: DonationPaymentMethod;
  transactionRef?: string | null;
  isAnonymous: boolean;
  journalEntryId?: string | null;
  voucherNumber?: string | null;
  receiptPdfChecksum?: string | null;
  receivedById: string;
  remarks?: string | null;
  createdAt: string;
}

export interface FundBalanceReportItem {
  fundId: string;
  code: string;
  name: string;
  fundType: DonationFundType;
  isRestricted: boolean;
  allowedPurpose: string;
  totalReceiptsMinorUnits: string;
  totalExpendituresMinorUnits: string;
  currentBalanceMinorUnits: string;
}

export interface AnnualDonorAuditReport {
  fiscalYear: number;
  totalDonors: number;
  anonymousDonorsCount: number;
  totalCollectionsMinorUnits: string;
  fundBreakdown: Array<{
    fundType: DonationFundType;
    fundName: string;
    totalAmountMinorUnits: string;
  }>;
}
