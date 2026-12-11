'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/auth/can';
import { formatBdtPoisha, type LedgerEntry, type TenantInvoice } from './types';

interface BillingTablesProps {
  invoices: TenantInvoice[];
  ledgerEntries: LedgerEntry[];
  isLoading: boolean;
  isSubmitting: boolean;
  dateLocale: string;
  bi: (en: string, bn: string) => string;
  onViewReceipt: (inv: TenantInvoice) => void;
  onPayOnline: (inv: TenantInvoice) => void;
  onOpenManualSlip: (inv: TenantInvoice) => void;
}

export function BillingTables({
  invoices,
  ledgerEntries,
  isLoading,
  isSubmitting,
  dateLocale,
  bi,
  onViewReceipt,
  onPayOnline,
  onOpenManualSlip,
}: BillingTablesProps) {
  const [activeSection, setActiveSection] = useState<'invoices' | 'ledger'>('invoices');

  const renderInvoiceStatus = (status: TenantInvoice['status']) => {
    if (status === 'PAID') {
      return (
        <span className="px-2.5 py-0.5 rounded-none text-[10px] font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
          {bi('Paid', 'পরিশোধিত')}
        </span>
      );
    }
    if (status === 'PARTIALLY_PAID') {
      return (
        <span className="px-2.5 py-0.5 rounded-none text-[10px] font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
          {bi('Partially Paid', 'আংশিক পরিশোধিত')}
        </span>
      );
    }
    if (status === 'OVERDUE') {
      return (
        <span className="px-2.5 py-0.5 rounded-none text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          {bi('Overdue', 'মেয়াদোত্তীর্ণ')}
        </span>
      );
    }
    if (status === 'VOID' || status === 'UNCOLLECTIBLE') {
      return (
        <span className="px-2.5 py-0.5 rounded-none text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
          {status}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-none text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
        {bi('Due', 'বকেয়া')}
      </span>
    );
  };

  return (
    <div className="bg-white rounded-none border border-slate-200 overflow-hidden">
      <div className="px-4 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setActiveSection('invoices')}
            className={`px-3 py-3 text-xs font-semibold border-b-2 rounded-none cursor-pointer ${
              activeSection === 'invoices'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(`Invoices & Payments (${invoices.length})`, `ইনভয়েস ও পেমেন্ট (${invoices.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('ledger')}
            className={`px-3 py-3 text-xs font-semibold border-b-2 rounded-none cursor-pointer ${
              activeSection === 'ledger'
                ? 'border-[#2E7D32] text-[#2E7D32] bg-[#EDF7EE]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(
              `Billing Ledger (${ledgerEntries.length})`,
              `বিলিং লেজার (${ledgerEntries.length})`,
            )}
          </button>
        </div>
        <span className="text-xs text-slate-500 font-mono">
          {bi(`Total Invoices: ${invoices.length}`, `মোট ইনভয়েস: ${invoices.length}টি`)}
        </span>
      </div>

      {activeSection === 'invoices' ? (
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi('Loading invoices...', 'ইনভয়েস লোড হচ্ছে...')}
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi(
                'No platform invoices have been issued for this institution yet.',
                'এই প্রতিষ্ঠানের জন্য এখনো কোনো প্ল্যাটফর্ম ইনভয়েস ইস্যু করা হয়নি।',
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">{bi('Invoice Number', 'ইনভয়েস নম্বর')}</th>
                  <th className="px-4 py-3">{bi('Billing Period', 'বিলিং মেয়াদ')}</th>
                  <th className="px-4 py-3">{bi('Amount (BDT)', 'পরিমাণ (BDT)')}</th>
                  <th className="px-4 py-3">{bi('Due Date', 'পরিশোধের শেষ তারিখ')}</th>
                  <th className="px-4 py-3">{bi('Status', 'অবস্থা')}</th>
                  <th className="px-4 py-3 text-right">
                    {bi('Receipt / Payment', 'রসিদ / পেমেন্ট')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-bold text-[#2E7D32]">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {new Date(inv.billingPeriodStart).toLocaleDateString(dateLocale)} -{' '}
                      {new Date(inv.billingPeriodEnd).toLocaleDateString(dateLocale)}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      BDT {formatBdtPoisha(inv.totalNetAmountPoisha, dateLocale)}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {new Date(inv.dueDate).toLocaleDateString(dateLocale)}
                    </td>
                    <td className="px-4 py-3">{renderInvoiceStatus(inv.status)}</td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onViewReceipt(inv)}
                        className="text-[11px] h-7 border-slate-300 rounded-none cursor-pointer"
                      >
                        {bi('View Receipt', 'রসিদ দেখুন')}
                      </Button>
                      {inv.status !== 'PAID' &&
                        inv.status !== 'VOID' &&
                        inv.status !== 'UNCOLLECTIBLE' && (
                          <Can anyPermissions={['billing.pay']}>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isSubmitting}
                              onClick={() => onPayOnline(inv)}
                              className="bg-[#2E7D32] hover:bg-[#256628] text-white text-[11px] h-7 rounded-none cursor-pointer"
                            >
                              {bi('Pay Online', 'অনলাইনে পরিশোধ')}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isSubmitting}
                              onClick={() => onOpenManualSlip(inv)}
                              className="text-[11px] h-7 border-slate-300 rounded-none cursor-pointer"
                            >
                              {bi('Submit Bank Slip', 'ব্যাংক স্লিপ জমা')}
                            </Button>
                          </Can>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          {ledgerEntries.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi('No billing ledger transactions recorded yet.', 'কোনো লেজার লেনদেন পাওয়া যায়নি।')}
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">{bi('Date', 'তারিখ')}</th>
                  <th className="px-4 py-3">{bi('Type', 'ধরন')}</th>
                  <th className="px-4 py-3">{bi('Reason', 'বিবরণ')}</th>
                  <th className="px-4 py-3 text-right">{bi('Debit', 'ডেবিট')}</th>
                  <th className="px-4 py-3 text-right">{bi('Credit', 'ক্রেডিট')}</th>
                  <th className="px-4 py-3 text-right">{bi('Balance', 'ব্যালেন্স')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {ledgerEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-2.5">
                      {new Date(entry.createdAt).toLocaleDateString(dateLocale)}
                    </td>
                    <td className="px-4 py-2.5 font-sans font-semibold">{entry.entryType}</td>
                    <td className="px-4 py-2.5 font-sans">{entry.reason}</td>
                    <td className="px-4 py-2.5 text-right">
                      {formatBdtPoisha(entry.debitPoisha, dateLocale)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#2E7D32]">
                      {formatBdtPoisha(entry.creditPoisha, dateLocale)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold">
                      {formatBdtPoisha(entry.balanceAfterPoisha, dateLocale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
