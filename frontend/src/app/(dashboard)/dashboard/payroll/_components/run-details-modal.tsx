'use client';

import React, { useState } from 'react';
import { FileTextIcon, XIcon } from '@/components/ui/icons';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatBdtFromPoisha, type DecryptedRunItemRow, type PayrollRunItem } from './types';

interface RunDetailsModalProps {
  run: PayrollRunItem;
  items: DecryptedRunItemRow[];
  loading: boolean;
  onClose: () => void;
  onAddAdjustment: (payload: {
    teacherId: string;
    adjustmentAmountMinorUnits: number;
    adjustmentReason: string;
  }) => Promise<void>;
}

export function RunDetailsModal({
  run,
  items,
  loading,
  onClose,
  onAddAdjustment,
}: RunDetailsModalProps) {
  const { bi } = useDashboardI18n();
  const [adjTeacherId, setAdjTeacherId] = useState<string>('');
  const [adjAmountBdt, setAdjAmountBdt] = useState<string>('');
  const [adjReason, setAdjReason] = useState<string>('');
  const [savingAdj, setSavingAdj] = useState(false);

  const isLocked = run.status === 'FINALIZED';

  const handleAdjSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjTeacherId || !adjReason.trim()) return;
    setSavingAdj(true);
    try {
      await onAddAdjustment({
        teacherId: adjTeacherId,
        adjustmentAmountMinorUnits: Math.round((Number(adjAmountBdt) || 0) * 100),
        adjustmentReason: adjReason.trim(),
      });
      setAdjTeacherId('');
      setAdjAmountBdt('');
      setAdjReason('');
    } finally {
      setSavingAdj(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-none border border-slate-200 shadow-xl max-w-5xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 p-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">{run.title}</h3>
            <p className="text-xs text-slate-500 font-mono">
              {run.month}/{run.year} · {run.status} · {bi('Net Payable:', 'মোট প্রদেয়:')}{' '}
              {formatBdtFromPoisha(run.totalNetSalary ?? run.totalNetMinorUnits)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Close"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {loading ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {bi('Decrypting payroll items...', 'বেতন তালিকা ডিক্রিপ্ট হচ্ছে...')}
            </p>
          ) : items.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200">
              {bi(
                'No calculated staff items yet. Click "Calculate" first.',
                'এখনো কোনো স্টাফের বেতন হিসাব করা হয়নি। আগে "হিসাব করুন" বাটনে ক্লিক করুন।',
              )}
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="py-2 px-3">{bi('Staff', 'স্টাফ')}</th>
                    <th className="py-2 px-3">{bi('Gross', 'মোট বেতন')}</th>
                    <th className="py-2 px-3">{bi('Deductions', 'কর্তন')}</th>
                    <th className="py-2 px-3">{bi('Adjustment', 'সমন্বয়')}</th>
                    <th className="py-2 px-3">{bi('Net Payable', 'প্রদেয়')}</th>
                    <th className="py-2 px-3 text-right">{bi('Payslip', 'পে-স্লিপ')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-[#EDF7EE]/40">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-900">
                          {bi(
                            item.teacherNameEn || item.teacherNameBn,
                            item.teacherNameBn || item.teacherNameEn,
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.designation} · {item.paymentMethod}
                        </div>
                      </td>
                      <td className="py-2 px-3 font-mono">
                        {formatBdtFromPoisha(item.grossSalary)}
                      </td>
                      <td className="py-2 px-3 font-mono text-rose-700">
                        {formatBdtFromPoisha(item.totalDeductions)}
                      </td>
                      <td className="py-2 px-3 font-mono">
                        {formatBdtFromPoisha(item.adjustmentAmount)}
                        {item.adjustmentReason && (
                          <div className="text-[10px] text-slate-500 font-sans">
                            {item.adjustmentReason}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-[#2E7D32]">
                        {formatBdtFromPoisha(item.netSalary)}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => {
                                setAdjTeacherId(item.teacherId);
                                setAdjAmountBdt(
                                  String(Math.round((item.adjustmentAmount || 0) / 100)),
                                );
                                setAdjReason(item.adjustmentReason ?? '');
                              }}
                              className="px-2 py-1 text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-none cursor-pointer"
                            >
                              {bi('Adjust', 'সমন্বয়')}
                            </button>
                          )}
                          <a
                            href={`/api/v1/payroll/payslips/${item.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 text-[11px] font-semibold border border-[#C8E6C9] bg-[#EDF7EE] text-[#2E7D32] hover:bg-[#2E7D32] hover:text-white rounded-none inline-flex items-center gap-1"
                          >
                            <FileTextIcon className="w-3 h-3" />
                            <span>{bi('PDF', 'পিডিএফ')}</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!isLocked && adjTeacherId && (
            <form
              onSubmit={(e) => void handleAdjSubmit(e)}
              className="p-4 border border-[#C8E6C9] bg-[#EDF7EE]/40 rounded-none space-y-3"
            >
              <h4 className="text-xs font-bold text-slate-900">
                {bi(
                  'Apply Manual Adjustment (Positive bonus or negative deduction in BDT)',
                  'ম্যানুয়াল সমন্বয় যোগ করুন (বোনাস বা কর্তন টাকায়)',
                )}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Amount (BDT)', 'টাকার পরিমাণ')}
                  </label>
                  <input
                    type="number"
                    required
                    value={adjAmountBdt}
                    onChange={(e) => setAdjAmountBdt(e.target.value)}
                    placeholder="500 or -200"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-none text-xs bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {bi('Reason *', 'কারণ *')}
                  </label>
                  <input
                    required
                    value={adjReason}
                    onChange={(e) => setAdjReason(e.target.value)}
                    placeholder={bi(
                      'e.g., Extra invigilation allowance',
                      'যেমন: অতিরিক্ত পরীক্ষার ভাতা',
                    )}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-none text-xs bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdjTeacherId('')}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-none cursor-pointer"
                >
                  {bi('Cancel', 'বাতিল')}
                </button>
                <button
                  type="submit"
                  disabled={savingAdj}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none disabled:opacity-50 cursor-pointer"
                >
                  {savingAdj
                    ? bi('Applying...', 'সংরক্ষণ হচ্ছে...')
                    : bi('Apply Adjustment', 'সমন্বয় সংরক্ষণ')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
