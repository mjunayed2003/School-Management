'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { FileTextIcon, InfoIcon } from '@/components/ui/icons';
import {
  formatBdtPoisha,
  type AvailablePlan,
  type ManualPaymentMethod,
  type TenantInvoice,
  type TenantSubscriptionData,
} from './types';

interface BillingModalsProps {
  selectedInvoice: TenantInvoice | null;
  subscription: TenantSubscriptionData | null;
  availablePlans: AvailablePlan[];
  isInvoiceDetailsOpen: boolean;
  isManualPaymentOpen: boolean;
  isPlanModalOpen: boolean;
  isSubmitting: boolean;
  locale: 'en' | 'bn';
  dateLocale: string;
  bi: (en: string, bn: string) => string;
  onCloseInvoiceDetails: () => void;
  onCloseManualPayment: () => void;
  onClosePlanModal: () => void;
  onSubmitManualPayment: (payload: {
    method: ManualPaymentMethod;
    bankRef: string;
    notes: string;
  }) => Promise<boolean>;
  onSelectPlan: (versionId: string, isUpgrade: boolean) => void;
}

export function BillingModals({
  selectedInvoice,
  subscription,
  availablePlans,
  isInvoiceDetailsOpen,
  isManualPaymentOpen,
  isPlanModalOpen,
  isSubmitting,
  locale,
  dateLocale,
  bi,
  onCloseInvoiceDetails,
  onCloseManualPayment,
  onClosePlanModal,
  onSubmitManualPayment,
  onSelectPlan,
}: BillingModalsProps) {
  const [manualPaymentMethod, setManualPaymentMethod] =
    useState<ManualPaymentMethod>('MANUAL_BANK_TRANSFER');
  const [manualBankRef, setManualBankRef] = useState('');
  const [manualNotes, setManualNotes] = useState('');

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (manualBankRef.trim().length < 3) return;
    const ok = await onSubmitManualPayment({
      method: manualPaymentMethod,
      bankRef: manualBankRef.trim(),
      notes: manualNotes.trim(),
    });
    if (ok) {
      setManualBankRef('');
      setManualNotes('');
    }
  };

  return (
    <>
      {selectedInvoice && (
        <Modal
          isOpen={isInvoiceDetailsOpen}
          onClose={onCloseInvoiceDetails}
          title={bi(
            `Official Invoice & Receipt - ${selectedInvoice.invoiceNumber}`,
            `অফিসিয়াল ইনভয়েস ও রসিদ - ${selectedInvoice.invoiceNumber}`,
          )}
          size="md"
        >
          <div className="space-y-4 text-xs" data-testid="invoice-receipt-modal">
            <div className="p-4 bg-slate-50 rounded-none space-y-2 border border-slate-200">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <FileTextIcon className="w-3.5 h-3.5 text-[#2E7D32]" />
                  {bi('Smart Education Invoice', 'স্মার্ট এডুকেশন ইনভয়েস')}
                </span>
                <span className="font-mono text-[#2E7D32] font-bold">
                  {selectedInvoice.invoiceNumber}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{bi('Billing Period:', 'বিলিং পিরিয়ড:')}</span>
                <span className="font-mono">
                  {new Date(selectedInvoice.billingPeriodStart).toLocaleDateString(dateLocale)} -{' '}
                  {new Date(selectedInvoice.billingPeriodEnd).toLocaleDateString(dateLocale)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{bi('Payment Status:', 'পরিশোধের স্থিতি:')}</span>
                <span className="font-bold text-[#2E7D32]">{selectedInvoice.status}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{bi('Paid / Due:', 'পরিশোধিত / বকেয়া:')}</span>
                <span className="font-mono">
                  BDT {formatBdtPoisha(selectedInvoice.paidAmountPoisha, dateLocale)} / BDT{' '}
                  {formatBdtPoisha(selectedInvoice.dueAmountPoisha, dateLocale)}
                </span>
              </div>
            </div>

            <table className="w-full text-left border-collapse border border-slate-200 text-xs">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="p-2 border border-slate-200">{bi('Description', 'বিবরণ')}</th>
                  <th className="p-2 border border-slate-200 text-right">
                    {bi('Quantity', 'পরিমাণ')}
                  </th>
                  <th className="p-2 border border-slate-200 text-right">
                    {bi('Total (BDT)', 'মোট (BDT)')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(selectedInvoice.lines ?? []).map((item, idx) => (
                  <tr key={item.id ?? idx}>
                    <td className="p-2 border border-slate-200">
                      {locale === 'bn' && item.descriptionBn
                        ? item.descriptionBn
                        : item.description}
                    </td>
                    <td className="p-2 border border-slate-200 text-right font-mono">
                      {item.quantity}
                    </td>
                    <td className="p-2 border border-slate-200 text-right font-mono font-bold">
                      {formatBdtPoisha(item.totalAmountPoisha, dateLocale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <div className="text-[11px] text-slate-400">
                {bi('Computer-generated receipt.', 'কম্পিউটার জেনারেটেড রসিদ।')}
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={onCloseInvoiceDetails}
                className="text-xs rounded-none cursor-pointer"
              >
                {bi('Close', 'বন্ধ করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {selectedInvoice && (
        <Modal
          isOpen={isManualPaymentOpen}
          onClose={onCloseManualPayment}
          title={bi(
            `Submit Bank Slip - ${selectedInvoice.invoiceNumber}`,
            `ব্যাংক স্লিপ জমা - ${selectedInvoice.invoiceNumber}`,
          )}
        >
          <form onSubmit={(e) => void handleManualSubmit(e)} className="space-y-4 text-xs">
            <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 rounded-none text-[#2E7D32] text-[11px] flex items-start gap-2">
              <InfoIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {bi(
                  'Enter your bank deposit slip number or bKash reference below for verification.',
                  'যাচাইয়ের জন্য ব্যাংক স্লিপ নম্বর বা বিকাশ রেফারেন্স উল্লেখ করুন।',
                )}
              </span>
            </div>

            <div>
              <label
                htmlFor="manualPaymentMethod"
                className="block text-slate-700 mb-1 font-medium"
              >
                {bi('Payment Method', 'পেমেন্টের মাধ্যম')}
              </label>
              <select
                id="manualPaymentMethod"
                value={manualPaymentMethod}
                onChange={(e) => setManualPaymentMethod(e.target.value as ManualPaymentMethod)}
                className="w-full h-9 px-3 rounded-none border border-slate-300 bg-white text-xs text-slate-800"
              >
                <option value="MANUAL_BANK_TRANSFER">
                  {bi('Bank Deposit / Wire Transfer', 'ব্যাংক ডিপোজিট / ট্রান্সফার')}
                </option>
                <option value="MANUAL_BKASH">
                  {bi('Manual bKash Transfer', 'ম্যানুয়াল বিকাশ ট্রান্সফার')}
                </option>
              </select>
            </div>

            <Input
              id="bankRef"
              label={bi('Transaction / Slip Reference', 'ট্রানজেকশন / স্লিপ রেফারেন্স')}
              required
              minLength={3}
              maxLength={100}
              value={manualBankRef}
              onChange={(e) => setManualBankRef(e.target.value)}
              placeholder="e.g. IBBL-DEP-459201"
              className="text-xs font-mono rounded-none"
            />

            <div>
              <label htmlFor="manualPaymentNotes" className="block text-slate-700 mb-1 font-medium">
                {bi('Notes (Optional)', 'অতিরিক্ত নোট (ঐচ্ছিক)')}
              </label>
              <textarea
                id="manualPaymentNotes"
                rows={2}
                maxLength={500}
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                className="w-full p-2.5 rounded-none border border-slate-300 text-xs text-slate-800"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={onCloseManualPayment}
                className="text-slate-600 border-slate-300 text-xs rounded-none"
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#2E7D32] hover:bg-[#256628] text-white font-semibold text-xs rounded-none cursor-pointer"
              >
                {isSubmitting
                  ? bi('Submitting...', 'জমা হচ্ছে...')
                  : bi('Submit Payment Receipt', 'পেমেন্ট রসিদ জমা দিন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {isPlanModalOpen && subscription && (
        <Modal
          isOpen={isPlanModalOpen}
          onClose={onClosePlanModal}
          title={bi('Switch Subscription Plan', 'সাবস্ক্রিপশন প্ল্যান পরিবর্তন করুন')}
        >
          <div className="space-y-3 text-xs">
            {availablePlans.map((plan) => {
              const latestVer =
                plan.versions?.find((v) => !v.isGrandfathered) ?? plan.versions?.[0];
              if (!latestVer) return null;
              const isCurrent = latestVer.id === subscription.planVersion?.id;
              const currentMin = subscription.planVersion?.minimumMonthlyFeePoisha ?? 0;
              const isUpgrade =
                latestVer.minimumMonthlyFeePoisha > currentMin ||
                latestVer.perStudentMonthlyPoisha >
                  (subscription.planVersion?.perStudentMonthlyPoisha ?? 0);

              return (
                <div
                  key={plan.id}
                  className={`p-3 border rounded-none flex items-center justify-between ${
                    isCurrent ? 'border-[#2E7D32] bg-[#EDF7EE]' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {locale === 'bn' && plan.nameBn ? plan.nameBn : plan.name} (v
                      {latestVer.version})
                    </p>
                    <p className="text-slate-500 font-mono">
                      BDT {formatBdtPoisha(latestVer.minimumMonthlyFeePoisha, dateLocale)}/mo • BDT{' '}
                      {formatBdtPoisha(latestVer.perStudentMonthlyPoisha, dateLocale)}/student
                    </p>
                  </div>
                  {isCurrent ? (
                    <span className="px-2 py-1 bg-[#2E7D32] text-white font-semibold rounded-none">
                      {bi('Current', 'বর্তমান')}
                    </span>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() => onSelectPlan(latestVer.id, isUpgrade)}
                      className="bg-[#2E7D32] hover:bg-[#256628] text-white text-xs rounded-none cursor-pointer"
                    >
                      {isUpgrade ? bi('Upgrade', 'আপগ্রেড') : bi('Schedule Downgrade', 'ডাউনগ্রেড')}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </Modal>
      )}
    </>
  );
}
