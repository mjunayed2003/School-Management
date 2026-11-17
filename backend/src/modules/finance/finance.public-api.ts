import type { StudentBalanceSummary, InvoiceSummary } from './finance.types.js';

export interface FinancePublicApi {
  getStudentBalance(tenantId: string, studentId: string): Promise<StudentBalanceSummary>;
  getInvoiceById(tenantId: string, invoiceId: string): Promise<InvoiceSummary>;
  isInvoicePaid(tenantId: string, invoiceId: string): Promise<boolean>;
}
