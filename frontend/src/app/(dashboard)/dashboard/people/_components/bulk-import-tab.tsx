'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, ConfirmDialog, Select } from '@/components/ui/index';
import { AlertTriangleIcon, CheckCircleIcon, FileTextIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

interface LiveDryRunReport {
  batchId: string;
  batchNumber: string;
  entityType: 'STUDENT' | 'TEACHER' | 'GUARDIAN';
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: Array<{ rowNumber: number; field: string; message: string }>;
  warnings: Array<{ rowNumber: number; message: string }>;
  preview: Array<Record<string, unknown>>;
  canCommit: boolean;
}

interface ImportBatchRow {
  id: string;
  batchNumber: string;
  entityType: 'STUDENT' | 'TEACHER' | 'GUARDIAN';
  fileName: string;
  status: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  committedAt?: string | null;
  createdAt: string;
}

interface BulkImportTabProps {
  onImportCommitted: () => void;
}

export function BulkImportTab({ onImportCommitted }: BulkImportTabProps) {
  const { bi, locale } = useDashboardI18n();

  const [importStep, setImportStep] = useState<1 | 2 | 3 | 4>(1);
  const [importEntity, setImportEntity] = useState<'STUDENT' | 'TEACHER' | 'GUARDIAN'>('STUDENT');
  const [dryRunReport, setDryRunReport] = useState<LiveDryRunReport | null>(null);
  const [committedCount, setCommittedCount] = useState<number>(0);
  const [isProcessingImport, setIsProcessingImport] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Batch History & Rollback
  const [batches, setBatches] = useState<ImportBatchRow[]>([]);
  const [rollbackTargetId, setRollbackTargetId] = useState<string | null>(null);
  const [rollbackSuccessMsg, setRollbackSuccessMsg] = useState<string | null>(null);

  const loadBatches = useCallback(async () => {
    try {
      const res = await apiClient.get<{ data?: ImportBatchRow[] }>(
        '/api/data-import/batches?limit=15',
      );
      setBatches(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setBatches([]);
    }
  }, []);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  const handleDownloadTemplate = (format: 'CSV' | 'XLSX') => {
    const url = `/api/data-import/templates/${importEntity}?format=${format}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleUploadDryRun = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setRollbackSuccessMsg(null);

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg(
        bi('File size cannot exceed 5 MB.', 'ফাইলের সাইজ ৫ মেগাবাইটের বেশি হতে পারবে না।'),
      );
      return;
    }

    setIsProcessingImport(true);
    try {
      const contentBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1] || '');
        };
        reader.onerror = () => reject(new Error('Failed to read selected file'));
        reader.readAsDataURL(file);
      });

      const ext = file.name.toLowerCase().endsWith('.xlsx') ? 'XLSX' : 'CSV';
      const report = await apiClient.post<LiveDryRunReport>('/api/data-import/upload', {
        entityType: importEntity,
        fileName: file.name,
        contentBase64,
        fileType: ext,
      });

      setDryRunReport(report);
      setImportStep(2);
      void loadBatches();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : bi('Failed to validate uploaded file.', 'ফাইল যাচাই করতে ব্যর্থ হয়েছে।'),
        );
      }
    } finally {
      setIsProcessingImport(false);
      e.target.value = '';
    }
  };

  const handleCommitImport = async () => {
    if (!dryRunReport?.batchId) return;
    setIsProcessingImport(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.post<{ committedCount: number }>(
        `/api/data-import/batches/${encodeURIComponent(dryRunReport.batchId)}/commit`,
        { confirm: true },
      );
      setCommittedCount(res?.committedCount ?? dryRunReport.validRows);
      setImportStep(4);
      onImportCommitted();
      void loadBatches();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg(bi('Failed to commit import batch.', 'ডেটাবেজে ইমপোর্ট সংরক্ষণ ব্যর্থ হয়েছে।'));
      }
    } finally {
      setIsProcessingImport(false);
    }
  };

  const handleRollbackBatch = async () => {
    const targetId = rollbackTargetId || dryRunReport?.batchId;
    if (!targetId) return;
    setIsProcessingImport(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.post<{ rolledBackCount: number }>(
        `/api/data-import/batches/${encodeURIComponent(targetId)}/rollback`,
        { reason: 'Administrative rollback initiated from Bulk Import Wizard' },
      );
      setRollbackTargetId(null);
      if (dryRunReport?.batchId === targetId) {
        setImportStep(1);
        setDryRunReport(null);
      }
      setRollbackSuccessMsg(
        bi(
          `Batch rolled back cleanly (${res?.rolledBackCount ?? 0} records reverted).`,
          `ব্যাচ রোলব্যাক সম্পন্ন হয়েছে (${formatDigits(res?.rolledBackCount ?? 0, locale)}টি রেকর্ড ফেরত নেওয়া হয়েছে)।`,
        ),
      );
      onImportCommitted();
      void loadBatches();
    } catch (err: unknown) {
      setRollbackTargetId(null);
      if (err instanceof ApiClientError) {
        setErrorMsg(err.userMessage);
      } else {
        setErrorMsg(bi('Failed to roll back batch.', 'রোলব্যাক করা যায়নি।'));
      }
    } finally {
      setIsProcessingImport(false);
    }
  };

  return (
    <Can
      permission="import.run"
      fallback={
        <p className="text-slate-500 text-sm">
          {bi('You do not have permission to import data.', 'ডেটা ইমপোর্ট করার অনুমতি নেই।')}
        </p>
      }
    >
      <div className="space-y-5">
        <div className="bg-white rounded-none border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {bi(
                  'Bulk Excel / CSV Data Import Wizard',
                  'বাল্ক এক্সেল / সিএসভি ডেটা ইমপোর্ট উইজার্ড',
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Download bilingual template, validate in Dry-Run mode, commit records securely, with 24-hour audit rollback.',
                  'বাংলা-ইংরেজি টেমপ্লেট ডাউনলোড করুন, ড্রাই-রান যাচাই শেষে সংরক্ষণ করুন এবং ২৪ ঘণ্টার রোলব্যাক সুবিধা পান।',
                )}
              </p>
            </div>
            <div className="px-3 py-1 bg-[#EDF7EE] border border-[#C8E6C9] font-mono text-xs font-bold text-[#1B5E20] rounded-none">
              {bi(`Step ${importStep} / 4`, `ধাপ ${formatDigits(importStep, locale)} / ৪`)}
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="px-4 py-3 bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2 rounded-none"
            >
              <AlertTriangleIcon className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {rollbackSuccessMsg && (
            <div className="px-4 py-3 bg-[#EDF7EE] border border-[#C8E6C9] text-[#1B5E20] text-xs flex items-center gap-2 rounded-none">
              <CheckCircleIcon className="w-4 h-4 text-[#2E7D32] shrink-0" />
              <span>{rollbackSuccessMsg}</span>
            </div>
          )}

          {/* Step 1: Template Download + Upload */}
          {importStep === 1 && (
            <div className="space-y-4 max-w-xl">
              <Select
                label={bi('Select Import Entity', 'ইমপোর্ট এনটিটি নির্বাচন')}
                value={importEntity}
                onChange={(e) =>
                  setImportEntity(e.target.value as 'STUDENT' | 'TEACHER' | 'GUARDIAN')
                }
                options={[
                  {
                    value: 'STUDENT',
                    label: bi('Student Data (Students)', 'শিক্ষার্থী ডেটা (Students)'),
                  },
                  {
                    value: 'TEACHER',
                    label: bi('Teacher Data (Teachers)', 'শিক্ষক ডেটা (Teachers)'),
                  },
                  {
                    value: 'GUARDIAN',
                    label: bi('Guardian Data (Guardians)', 'অভিভাবক ডেটা (Guardians)'),
                  },
                ]}
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadTemplate('CSV')}
                  className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                >
                  {bi('Download CSV Template', 'CSV টেমপ্লেট ডাউনলোড')}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadTemplate('XLSX')}
                  className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-[#EDF7EE] hover:border-[#2E7D32] hover:text-[#2E7D32] text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                >
                  {bi('Download Excel (.xlsx) Template', 'Excel (.xlsx) টেমপ্লেট ডাউনলোড')}
                </button>
              </div>

              <div className="border-2 border-dashed border-slate-300 rounded-none p-8 text-center hover:border-[#2E7D32] transition-colors bg-slate-50/60">
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  disabled={isProcessingImport}
                  onChange={(e) => void handleUploadDryRun(e)}
                  className="hidden"
                  id="bulk-file-upload"
                />
                <label htmlFor="bulk-file-upload" className="cursor-pointer block space-y-2">
                  <div className="inline-flex items-center justify-center w-10 h-10 bg-[#EDF7EE] border border-[#C8E6C9] text-[#2E7D32] mx-auto">
                    <FileTextIcon className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {isProcessingImport
                      ? bi('Validating file rows...', 'ফাইলের তথ্য যাচাই করা হচ্ছে...')
                      : bi(
                          'Click to upload CSV or Excel (.xlsx) file',
                          'CSV বা Excel (.xlsx) ফাইল আপলোড করুন',
                        )}
                  </p>
                  <p className="text-xs text-slate-500">
                    {bi(
                      'Strict validation & formula-injection check (max 5 MB)',
                      'স্বয়ংক্রিয় ফরম্যাট ও নিরাপত্তা যাচাই (সর্বোচ্চ ৫ মেগাবাইট)',
                    )}
                  </p>
                </label>
              </div>
            </div>
          )}

          {/* Step 2: Live Dry-Run Report */}
          {importStep === 2 && dryRunReport && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 rounded-none border border-slate-200 text-center">
                  <p className="text-xs text-slate-500">{bi('Total Rows', 'মোট সারি')}</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">
                    {formatDigits(dryRunReport.totalRows, locale)}
                  </p>
                </div>
                <div className="p-4 bg-[#EDF7EE] rounded-none border border-[#C8E6C9] text-center">
                  <p className="text-xs text-[#1B5E20]">{bi('Valid Rows', 'সঠিক সারি')}</p>
                  <p className="text-xl font-bold text-[#2E7D32] mt-1">
                    {formatDigits(dryRunReport.validRows, locale)}
                  </p>
                </div>
                <div className="p-4 bg-red-50 rounded-none border border-red-200 text-center">
                  <p className="text-xs text-red-700">{bi('Invalid Rows', 'ত্রুটিপূর্ণ সারি')}</p>
                  <p className="text-xl font-bold text-red-800 mt-1">
                    {formatDigits(dryRunReport.invalidRows, locale)}
                  </p>
                </div>
              </div>

              {dryRunReport.errors.length > 0 && (
                <div className="border border-red-200 bg-red-50 p-4 rounded-none space-y-2">
                  <h4 className="text-xs font-bold text-red-800">
                    {bi(
                      'Validation Errors (fix and re-upload)',
                      'ভ্যালিডেশন ত্রুটি (সংশোধন করে পুনরায় আপলোড করুন)',
                    )}
                  </h4>
                  <ul className="space-y-1 text-xs text-red-700 max-h-44 overflow-y-auto">
                    {dryRunReport.errors.slice(0, 25).map((err, i) => (
                      <li key={i}>
                        {bi(`Row ${err.rowNumber}`, `সারি ${formatDigits(err.rowNumber, locale)}`)}{' '}
                        ({err.field}): {err.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {dryRunReport.warnings.length > 0 && (
                <div className="border border-amber-200 bg-amber-50 p-4 rounded-none space-y-1.5">
                  <h4 className="text-xs font-bold text-amber-900">
                    {bi('Warnings', 'সতর্কবার্তা')}
                  </h4>
                  <ul className="space-y-1 text-xs text-amber-800 max-h-32 overflow-y-auto">
                    {dryRunReport.warnings.slice(0, 15).map((w, i) => (
                      <li key={i}>
                        {bi(`Row ${w.rowNumber}`, `সারি ${formatDigits(w.rowNumber, locale)}`)}:{' '}
                        {w.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setImportStep(1)}>
                  {bi('Re-upload File', 'পুনরায় আপলোড')}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={!dryRunReport.canCommit || dryRunReport.validRows === 0}
                  onClick={() => setImportStep(3)}
                >
                  {bi('Next Step (Confirm Commit)', 'পরবর্তী ধাপ (কমিট নিশ্চিত করুন)')}
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Confirmation */}
          {importStep === 3 && dryRunReport && (
            <div className="space-y-4 max-w-lg">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-none text-amber-900 text-xs space-y-1.5">
                <p className="font-bold flex items-center gap-2">
                  <AlertTriangleIcon className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>{bi('Database Commit Confirmation', 'ডাটাবেজ কমিট নিশ্চিতকরণ')}</span>
                </p>
                <p>
                  {bi(
                    `${dryRunReport.validRows} verified records from batch ${dryRunReport.batchNumber} will be saved to the database. 24-hour rollback remains available after commit.`,
                    `${formatDigits(dryRunReport.validRows, locale)}টি যাচাইকৃত রেকর্ড (ব্যাচ ${dryRunReport.batchNumber}) ডাটাবেজে সংরক্ষণ করা হবে। ২৪ ঘণ্টার মধ্যে রোলব্যাক করা যাবে।`,
                  )}
                </p>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <Button
                  type="button"
                  variant="primary"
                  isLoading={isProcessingImport}
                  onClick={() => void handleCommitImport()}
                >
                  {bi('Commit & Save', 'কমিট ও সংরক্ষণ করুন')}
                </Button>
                <Button type="button" variant="outline" onClick={() => setImportStep(2)}>
                  {bi('Go Back', 'ফিরে যান')}
                </Button>
              </div>
            </div>
          )}

          {/* Step 4: Success & Rollback */}
          {importStep === 4 && dryRunReport && (
            <div className="p-6 bg-[#EDF7EE] border border-[#C8E6C9] rounded-none text-center space-y-4 max-w-lg mx-auto">
              <div className="inline-flex items-center justify-center w-10 h-10 bg-white border border-[#C8E6C9] text-[#2E7D32] mx-auto">
                <CheckCircleIcon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#1B5E20]">
                {bi('Bulk import completed successfully!', 'বাল্ক ইমপোর্ট সফলভাবে সম্পন্ন হয়েছে!')}
              </h3>
              <p className="text-xs text-[#1B5E20]">
                {bi(
                  `${committedCount} records saved securely. Batch Number:`,
                  `${formatDigits(committedCount, locale)}টি রেকর্ড ডাটাবেজে সংরক্ষণ করা হয়েছে। ব্যাচ নম্বর:`,
                )}{' '}
                <span className="font-mono font-bold">{dryRunReport.batchNumber}</span>
              </p>
              <div className="pt-2 flex items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setImportStep(1);
                    setDryRunReport(null);
                  }}
                >
                  {bi('New Import', 'নতুন ইমপোর্ট')}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => setRollbackTargetId(dryRunReport.batchId)}
                >
                  {bi('Rollback Batch', 'ব্যাচ রোলব্যাক (Rollback)')}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Live Batch History Table */}
        <div className="bg-white rounded-none border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              {bi('Recent Import Batches', 'সাম্প্রতিক ইমপোর্ট ব্যাচ ইতিহাস')} (
              {formatDigits(batches.length, locale)})
            </h3>
            <button
              type="button"
              onClick={() => void loadBatches()}
              className="text-xs font-semibold text-[#2E7D32] hover:underline cursor-pointer"
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
          </div>
          {batches.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              {bi(
                'No bulk import batches recorded yet.',
                'এখনো কোনো বাল্ক ইমপোর্ট ব্যাচ পাওয়া যায়নি।',
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <th className="py-2.5 px-4 font-bold">{bi('Batch #', 'ব্যাচ নম্বর')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Entity & File', 'ধরন ও ফাইল')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Rows (Valid/Total)', 'সারি')}</th>
                    <th className="py-2.5 px-4 font-bold">{bi('Status', 'অবস্থা')}</th>
                    <th className="py-2.5 px-4 font-bold text-right">{bi('Action', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-800">
                        {b.batchNumber}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-900">{b.entityType}</div>
                        <div className="text-[11px] text-slate-500">{b.fileName}</div>
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-700">
                        {formatDigits(b.validRows, locale)} / {formatDigits(b.totalRows, locale)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold border rounded-none ${
                            b.status === 'COMMITTED'
                              ? 'bg-[#EDF7EE] border-[#C8E6C9] text-[#1B5E20]'
                              : b.status === 'ROLLED_BACK'
                                ? 'bg-red-50 border-red-200 text-red-700'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {b.status === 'COMMITTED' && (
                          <button
                            type="button"
                            disabled={isProcessingImport}
                            onClick={() => setRollbackTargetId(b.id)}
                            className="px-2.5 py-1 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold rounded-none cursor-pointer"
                          >
                            {bi('Rollback', 'রোলব্যাক')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(rollbackTargetId)}
        onCancel={() => setRollbackTargetId(null)}
        onConfirm={() => void handleRollbackBatch()}
        title={bi('Confirm Batch Rollback', 'ব্যাচ রোলব্যাক নিশ্চিতকরণ')}
        message={bi(
          'This will revert all imported records in this batch and log the rollback in the audit trail.',
          'এটি এই ব্যাচে ইমপোর্ট করা সকল রেকর্ড পূর্বাবস্থায় ফিরিয়ে নেবে এবং অডিট লগে সংরক্ষণ করবে।',
        )}
        confirmLabel={bi('Yes, Rollback Batch', 'হ্যাঁ, রোলব্যাক করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={true}
      />
    </Can>
  );
}
