'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, ConfirmDialog, Select } from '@/components/ui/index';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import type { DryRunReportData } from './types';

interface BulkImportTabProps {
  onImportCommitted: () => void;
}

export function BulkImportTab({ onImportCommitted }: BulkImportTabProps) {
  const { bi } = useDashboardI18n();

  const [importStep, setImportStep] = useState<1 | 2 | 3 | 4>(1);
  const [importEntity, setImportEntity] = useState<'STUDENT' | 'TEACHER'>('STUDENT');
  const [dryRunReport, setDryRunReport] = useState<DryRunReportData | null>(null);
  const [isProcessingImport, setIsProcessingImport] = useState(false);
  const [showRollbackConfirm, setShowRollbackConfirm] = useState(false);
  const [uploadedBatchId, setUploadedBatchId] = useState<string | null>(null);

  const handleSimulateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsProcessingImport(true);
      setTimeout(() => {
        setDryRunReport({
          totalRows: 40,
          validRows: 38,
          errorRows: 2,
          errors: [
            {
              row: 14,
              field: 'phone',
              message: bi(
                'Invalid Bangladeshi phone number format (+88018...)',
                'ভুল বাংলাদেশি মোবাইল নম্বর ফরম্যাট (+88018...)',
              ),
            },
          ],
          warnings: [
            {
              row: 5,
              message: bi(
                'Possible duplicate guardian name spelling',
                'অভিভাবকের নাম বাংলা বানানে ডুপ্লিকেট সম্ভাবনা',
              ),
            },
          ],
        });
        setUploadedBatchId('IMP-2026-991');
        setIsProcessingImport(false);
        setImportStep(2);
      }, 700);
    }
  };

  const handleCommitImport = () => {
    setIsProcessingImport(true);
    setTimeout(() => {
      setIsProcessingImport(false);
      setImportStep(4);
      onImportCommitted();
    }, 600);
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
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {bi('Bulk Excel / CSV Data Import Wizard', 'বাল্ক এক্সেল / সিএসভি ডেটা ইমপোর্ট উইজার্ড')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Safe dry-run report, reversible transaction, and audit rollback',
                'নিরাপদ ড্রাই-রান (Dry-run) রিপোর্ট, রিভার্সিবল ট্রানজেকশন এবং অডিট রোলব্যাক',
              )}
            </p>
          </div>
          <div className="flex items-center space-x-1 font-mono text-xs font-bold text-brand-primary">
            <span>{bi(`Step ${importStep} / 4`, `ধাপ ${importStep} / ৪`)}</span>
          </div>
        </div>

        {/* Step 1: Upload */}
        {importStep === 1 && (
          <div className="space-y-4 max-w-lg">
            <Select
              label={bi('Select Import Entity', 'ইমপোর্ট এনটিটি নির্বাচন')}
              value={importEntity}
              onChange={(e) => setImportEntity(e.target.value as 'STUDENT' | 'TEACHER')}
              options={[
                {
                  value: 'STUDENT',
                  label: bi('Student Data (Student Import)', 'শিক্ষার্থী ডেটা (Student Import)'),
                },
                {
                  value: 'TEACHER',
                  label: bi('Teacher Data (Teacher Import)', 'শিক্ষক ডেটা (Teacher Import)'),
                },
              ]}
            />
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-brand-primary transition-colors">
              <input
                type="file"
                accept=".csv, .xlsx"
                onChange={handleSimulateUpload}
                className="hidden"
                id="bulk-file-upload"
              />
              <label htmlFor="bulk-file-upload" className="cursor-pointer">
                <div className="text-3xl mb-2">📁</div>
                <p className="text-sm font-semibold text-slate-900">
                  {bi('Upload CSV or Excel file', 'সিএসভি বা এক্সেল ফাইল আপলোড করুন')}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {bi(
                    '.csv or .xlsx format (max 5 MB)',
                    '.csv অথবা .xlsx ফরম্যাট (সর্বোচ্চ ৫ মেগাবাইট)',
                  )}
                </p>
              </label>
            </div>
          </div>
        )}

        {/* Step 2: Dry Run Report */}
        {importStep === 2 && dryRunReport && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center">
                <p className="text-xs text-slate-500">{bi('Total Rows', 'মোট সারি')}</p>
                <p className="text-xl font-bold text-slate-900">{dryRunReport.totalRows}</p>
              </div>
              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-center">
                <p className="text-xs text-emerald-700">{bi('Valid Rows', 'সঠিক সারি')}</p>
                <p className="text-xl font-bold text-emerald-800">{dryRunReport.validRows}</p>
              </div>
              <div className="p-4 bg-rose-50 rounded-xl border border-rose-200 text-center">
                <p className="text-xs text-rose-700">{bi('Errors', 'ত্রুটি')}</p>
                <p className="text-xl font-bold text-rose-800">{dryRunReport.errorRows}</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setImportStep(1)}>
                {bi('Re-upload', 'পুনরায় আপলোড')}
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={dryRunReport.errorRows > 0}
                onClick={() => setImportStep(3)}
              >
                {bi('Next Step (Review & Commit) →', 'পরবর্তী ধাপ (Review & Commit) →')}
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Confirmation */}
        {importStep === 3 && dryRunReport && (
          <div className="space-y-4 max-w-lg">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs space-y-1">
              <p className="font-bold">
                {bi('⚠️ Database Commit Confirmation', '⚠️ ডাটাবেজ কমিট নিশ্চিতকরণ')}
              </p>
              <p>
                {bi(
                  `${dryRunReport.validRows} student records will be permanently saved to the database. Rollback will remain available within 24 hours after import.`,
                  `${dryRunReport.validRows} জন শিক্ষার্থীর তথ্য ডাটাবেজে স্থায়ীভাবে সংরক্ষণ করা হবে। ইমপোর্টের পর ২৪ ঘণ্টার মধ্যে রোলব্যাক করার সুযোগ থাকবে।`,
                )}
              </p>
            </div>
            <div className="flex items-center space-x-3 rtl:space-x-reverse pt-2">
              <Button
                type="button"
                variant="primary"
                isLoading={isProcessingImport}
                onClick={handleCommitImport}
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
        {importStep === 4 && (
          <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-4 max-w-lg mx-auto">
            <div className="text-4xl">✅</div>
            <h3 className="text-base font-bold text-emerald-950">
              {bi('Bulk import completed successfully!', 'বাল্ক ইমপোর্ট সফলভাবে সম্পন্ন হয়েছে!')}
            </h3>
            <p className="text-xs text-emerald-800">
              {bi(
                `${dryRunReport?.validRows || 38} student profiles have been saved to the database. Batch ID:`,
                `${dryRunReport?.validRows || 38} জন শিক্ষার্থীর প্রোফাইল ডাটাবেজে সংরক্ষণ করা হয়েছে। ব্যাচ আইডি:`,
              )}{' '}
              <span className="font-mono font-bold">{uploadedBatchId || 'IMP-2026-991'}</span>
            </p>
            <div className="pt-2 flex items-center justify-center space-x-3 rtl:space-x-reverse">
              <Button type="button" variant="outline" onClick={() => setImportStep(1)}>
                {bi('New Import', 'নতুন ইমপোর্ট')}
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setShowRollbackConfirm(true)}
              >
                {bi('Rollback Batch', 'ব্যাচ রোলব্যাক (Rollback)')}
              </Button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={showRollbackConfirm}
        onCancel={() => setShowRollbackConfirm(false)}
        onConfirm={() => {
          setShowRollbackConfirm(false);
          setImportStep(1);
          setDryRunReport(null);
        }}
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
