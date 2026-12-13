'use client';

import React, { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import {
  DANGER_BTN_CLASS,
  DEFAULT_STUDENT_MAPPING,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  parseCsvText,
  type DryRunResponse,
  type MigrationEntityType,
  type OnboardingStepKey,
  type TemplateColumnDef,
  type TemplateDefinitionResponse,
} from './types';

interface OnboardingMigrationStepProps {
  locale: 'en' | 'bn';
  bi: (en: string, bn: string) => string;
  isSaving: boolean;
  onSetStep: (stepNum: number) => void;
  onSaveStep: (
    step: OnboardingStepKey,
    data: Record<string, unknown>,
    nextStepNum: number,
  ) => Promise<void>;
  onError: (msg: string) => void;
  onNotify: (msg: string) => void;
  onReloadState: () => Promise<void>;
}

export function OnboardingMigrationStep({
  locale,
  bi,
  isSaving,
  onSetStep,
  onSaveStep,
  onError,
  onNotify,
  onReloadState,
}: OnboardingMigrationStepProps) {
  const [entityType, setEntityType] = useState<MigrationEntityType>('STUDENTS');
  const [templateCols, setTemplateCols] = useState<TemplateColumnDef[]>([]);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [dryRunReport, setDryRunReport] = useState<DryRunResponse | null>(null);
  const [committedBatchId, setCommittedBatchId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadTemplateMeta() {
      try {
        const res = await apiClient.get<TemplateDefinitionResponse>(
          `/api/v1/onboarding/migration/template?entityType=${entityType}&lang=${locale}`,
        );
        if (active && Array.isArray(res?.columns) && res.columns.length > 0) {
          setTemplateCols(res.columns);
        }
      } catch {
        if (active) setTemplateCols([]);
      }
    }
    void loadTemplateMeta();
    return () => {
      active = false;
    };
  }, [entityType, locale]);

  const displayedColumns =
    templateCols.length > 0
      ? templateCols.map((c) => ({
          headerEn: c.labelEn,
          headerBn: c.labelBn,
          targetField: c.key,
          required: c.required,
        }))
      : DEFAULT_STUDENT_MAPPING;

  const handleDownloadTemplate = async (lang: 'bn' | 'en') => {
    try {
      const tpl = await apiClient.get<TemplateDefinitionResponse>(
        `/api/v1/onboarding/migration/template?entityType=${entityType}&lang=${lang}`,
      );
      const headers = tpl.columns.map((c) => c.key);
      const sampleCsvRows = (tpl.sampleRows ?? []).map((row) =>
        headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(','),
      );
      const csvContent = '\uFEFF' + [headers.join(','), ...sampleCsvRows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${entityType.toLowerCase()}-template-${lang}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify(
        bi(
          `Downloaded ${entityType} migration CSV template (${lang === 'bn' ? 'Bangla' : 'English'}).`,
          `${entityType} মাইগ্রেশন সিএসভি টেমপ্লেট (${lang === 'bn' ? 'বাংলা' : 'English'}) ডাউনলোড হয়েছে।`,
        ),
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : bi(
              'Failed to download migration template.',
              'মাইগ্রেশন টেমপ্লেট ডাউনলোড করতে ব্যর্থ হয়েছে।',
            ),
      );
    }
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    const text = await file.text();
    const { headers, rows } = parseCsvText(text);
    setCsvHeaders(headers);
    setParsedRows(rows);
    setDryRunReport(null);
    setCommittedBatchId(null);

    // Auto-map exact or normalized header matches against target database fields
    const autoMapping: Record<string, string> = {};
    for (const col of displayedColumns) {
      const match = headers.find((h) => h.toLowerCase() === col.targetField.toLowerCase());
      if (match) {
        autoMapping[col.targetField] = match;
      } else if (headers[0]) {
        autoMapping[col.targetField] = '';
      }
    }
    setColumnMapping(autoMapping);

    onNotify(
      bi(
        `Loaded ${rows.length} rows from "${file.name}". Verify mapping and click "Run Dry-Run".`,
        `"${file.name}" থেকে ${rows.length}টি সারি লোড করা হয়েছে। ম্যাপিং যাচাই করে "ড্রাই-রান চালান" ক্লিক করুন।`,
      ),
    );
  };

  const handleRunDryRun = async () => {
    if (!uploadedFileName || parsedRows.length === 0) {
      onError(
        bi(
          'Please upload a CSV file with at least one data row first.',
          'অনুগ্রহ করে প্রথমে কমপক্ষে একটি সারিযুক্ত সিএসভি ফাইল আপলোড করুন।',
        ),
      );
      return;
    }

    setBusy(true);
    try {
      const effectiveMapping: Record<string, string> = {};
      for (const [targetField, sourceHeader] of Object.entries(columnMapping)) {
        if (sourceHeader) effectiveMapping[targetField] = sourceHeader;
      }
      if (Object.keys(effectiveMapping).length === 0) {
        csvHeaders.forEach((h) => {
          effectiveMapping[h] = h;
        });
      }

      const result = await apiClient.post<DryRunResponse>('/api/v1/onboarding/migration/dry-run', {
        entityType,
        fileName: uploadedFileName,
        columnMapping: effectiveMapping,
        rows: parsedRows,
      });

      setDryRunReport(result);
      const errCount = result.invalidRows ?? result.errorRows ?? result.errors?.length ?? 0;
      onNotify(
        bi(
          `Dry-run completed: ${result.validRows} valid, ${errCount} errors.`,
          `ড্রাই-রান সম্পন্ন: ${result.validRows}টি বৈধ, ${errCount}টি ভুল।`,
        ),
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : bi('Dry-run validation failed.', 'ড্রাই-রান যাচাইকরণ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCommitImport = async () => {
    if (!dryRunReport?.batchId) return;
    setBusy(true);
    try {
      await apiClient.post('/api/v1/onboarding/migration/commit', {
        batchId: dryRunReport.batchId,
      });
      setCommittedBatchId(dryRunReport.batchId);
      onNotify(
        bi(
          `Migration batch committed successfully (${dryRunReport.validRows} rows).`,
          `মাইগ্রেশন ব্যাচ সফলভাবে ইমপোর্ট হয়েছে (${dryRunReport.validRows}টি সারি)।`,
        ),
      );
      await onSaveStep('DATA_IMPORT', { batchId: dryRunReport.batchId, entityType }, 5);
      await onReloadState();
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : bi('Failed to commit migration batch.', 'মাইগ্রেশন ব্যাচ ইমপোর্ট করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRollbackImport = async () => {
    if (!committedBatchId) return;
    setBusy(true);
    try {
      await apiClient.post('/api/v1/onboarding/migration/rollback', {
        batchId: committedBatchId,
        reason: 'Admin requested rollback during onboarding wizard',
      });
      setCommittedBatchId(null);
      onNotify(
        bi(
          'Imported batch data has been rolled back successfully.',
          'ইমপোর্টকৃত ব্যাচ ডাটা সফলভাবে রোলব্যাক করা হয়েছে।',
        ),
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : bi('Failed to rollback migration batch.', 'মাইগ্রেশন ব্যাচ রোলব্যাক করতে ব্যর্থ হয়েছে।'),
      );
    } finally {
      setBusy(false);
    }
  };

  const invalidCount = dryRunReport
    ? (dryRunReport.invalidRows ?? dryRunReport.errorRows ?? dryRunReport.errors.length)
    : 0;

  return (
    <div className="space-y-6 max-w-3xl" data-testid="onboarding-step-migration">
      <div>
        <h3 className="text-base font-bold text-slate-900">
          {bi('5. Legacy Data Migration Tool (CSV)', '৫. লেগ্যাসি ডাটা মাইগ্রেশন টুল (CSV)')}
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {bi(
            'Safely import students, teachers, guardians, opening dues, and prior results from CSV sheets with dry-run validation.',
            'ড্রাই-রান যাচাইকরণসহ শিক্ষার্থী, শিক্ষক, অভিভাবক ও প্রারম্ভিক বকেয়া তথ্য নিরাপদভাবে ইমপোর্ট করুন।',
          )}
        </p>
      </div>

      {/* Entity selector + template download + file upload */}
      <div className="p-4 bg-slate-50 border border-slate-200 space-y-3">
        <div>
          <label
            htmlFor="migrationEntity"
            className="block text-xs font-semibold text-slate-800 mb-1"
          >
            {bi('Data Type to Import', 'ইমপোর্টের ডাটার ধরন')}
          </label>
          <select
            id="migrationEntity"
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value as MigrationEntityType);
              setDryRunReport(null);
              setParsedRows([]);
              setCsvHeaders([]);
              setUploadedFileName(null);
              setCommittedBatchId(null);
            }}
            className="h-9 px-3 border border-slate-300 bg-white text-xs text-slate-800 rounded-none focus:outline-none focus:border-[#2E7D32]"
          >
            <option value="STUDENTS">{bi('Students', 'শিক্ষার্থী (Students)')}</option>
            <option value="TEACHERS">{bi('Teachers & Staff', 'শিক্ষক ও কর্মচারী (Teachers)')}</option>
            <option value="GUARDIANS">{bi('Guardians', 'অভিভাবক (Guardians)')}</option>
            <option value="OPENING_FEES">
              {bi('Opening Fee Dues', 'প্রাথমিক বকেয়া ফি (Opening Dues)')}
            </option>
            <option value="PREVIOUS_RESULTS">
              {bi('Previous Exam Results', 'পূর্ববর্তী পরীক্ষার ফলাফল')}
            </option>
          </select>
        </div>

        <span className="text-xs font-semibold text-slate-800 block">
          {bi(
            'Step 1: Download Standard CSV Template',
            'ধাপ ১: স্ট্যান্ডার্ড সিএসভি টেমপ্লেট সংগ্রহ করুন',
          )}
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadTemplate('bn')}
            className={OUTLINE_BTN_CLASS}
          >
            {bi('Bangla CSV Template (.csv)', 'বাংলা সিএসভি টেমপ্লেট (.csv)')}
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadTemplate('en')}
            className={OUTLINE_BTN_CLASS}
          >
            English CSV Template (.csv)
          </button>
        </div>

        <div className="pt-2">
          <label
            htmlFor="migrationCsvFile"
            className="block text-xs font-semibold text-slate-800 mb-1"
          >
            {bi('Upload Filled CSV File', 'পূরণকৃত সিএসভি ফাইল আপলোড করুন')}
          </label>
          <input
            id="migrationCsvFile"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleCsvFileUpload(e)}
            className="block w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:border file:border-slate-300 file:bg-white file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-50"
          />
          {uploadedFileName ? (
            <p className="text-[11px] text-[#2E7D32] mt-1 font-mono">
              {uploadedFileName} ({parsedRows.length} {bi('rows', 'সারি')})
            </p>
          ) : null}
        </div>
      </div>

      {/* Column mapping table */}
      <div className="space-y-2.5">
        <span className="text-xs font-semibold text-slate-800 block">
          {bi(
            'Step 2: Column Mapping (Column Mapping UI)',
            'ধাপ ২: কলাম ম্যাপিং (Column Mapping UI)',
          )}
        </span>
        <div className="border border-slate-200 overflow-x-auto text-xs bg-white">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="p-2.5">{bi('CSV Column Label', 'সিএসভি কলাম লেবেল')}</th>
                <th className="p-2.5">{bi('CSV Header Source', 'আপলোডকৃত কলাম')}</th>
                <th className="p-2.5">
                  {bi('Smart Campus Database Field', 'স্মার্ট ক্যাম্পাস ডাটাবেজ ফিল্ড')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {displayedColumns.map((row) => (
                <tr key={row.targetField}>
                  <td className="p-2.5 font-medium text-slate-800">
                    {locale === 'bn' ? row.headerBn : row.headerEn}
                    {row.required ? <span className="text-red-600 ml-1">*</span> : null}
                  </td>
                  <td className="p-2.5 text-slate-500 font-mono">
                    {csvHeaders.length > 0 ? (
                      <select
                        aria-label={`Map ${row.targetField}`}
                        value={columnMapping[row.targetField] ?? ''}
                        onChange={(e) =>
                          setColumnMapping((prev) => ({
                            ...prev,
                            [row.targetField]: e.target.value,
                          }))
                        }
                        className="px-2 py-1 border border-slate-300 bg-white text-xs font-mono"
                      >
                        <option value="">{bi('-- Skip / Unmapped --', '-- স্কিপ করুন --')}</option>
                        {csvHeaders.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span>&rarr;</span>
                    )}
                  </td>
                  <td className="p-2.5 font-mono text-[#2E7D32] font-semibold">
                    {row.targetField}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dry-run report */}
      <div className="p-4 bg-slate-50 border border-slate-200 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-900">
            {bi(
              'Step 3: Dry-Run Report (Dry-Run Validation Report)',
              'ধাপ ৩: ড্রাই-রান রিপোর্ট (Dry-Run Validation Report)',
            )}
          </span>
          {dryRunReport ? (
            <div className="flex gap-3">
              <span className="text-[#2E7D32] font-semibold font-mono">
                {bi(`Valid: ${dryRunReport.validRows}`, `বৈধ: ${dryRunReport.validRows} টি`)}
              </span>
              <span className="text-red-600 font-semibold font-mono">
                {bi(`Errors: ${invalidCount}`, `ভুল: ${invalidCount} টি`)}
              </span>
            </div>
          ) : (
            <span className="text-[11px] text-slate-500">
              {bi(
                'Upload a CSV file and click Run Dry-Run',
                'একটি সিএসভি ফাইল আপলোড করে ড্রাই-রান চালান',
              )}
            </span>
          )}
        </div>

        {dryRunReport && dryRunReport.errors.length > 0 ? (
          <div className="p-3 bg-red-50 border border-red-200 space-y-1 text-[11px] text-red-800 max-h-40 overflow-y-auto">
            {dryRunReport.errors.map((err, idx) => (
              <p key={idx}>
                &bull; Row {err.rowNumber} ({err.field}):{' '}
                {locale === 'bn'
                  ? err.messageBn || err.message || err.messageEn
                  : err.messageEn || err.message || err.messageBn}
              </p>
            ))}
          </div>
        ) : null}
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
        <button type="button" onClick={() => onSetStep(4)} className={OUTLINE_BTN_CLASS}>
          ← {bi('Previous', 'পূর্ববর্তী')}
        </button>

        <div className="flex flex-wrap gap-2">
          {!committedBatchId ? (
            <>
              <button
                type="button"
                disabled={isSaving || busy || parsedRows.length === 0}
                onClick={() => void handleRunDryRun()}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Run Dry-Run', 'ড্রাই-রান চালান')}
              </button>
              <button
                type="button"
                disabled={
                  isSaving ||
                  busy ||
                  !dryRunReport ||
                  dryRunReport.validRows === 0 ||
                  invalidCount > 0
                }
                onClick={() => void handleCommitImport()}
                className={PRIMARY_BTN_CLASS}
                data-testid="commit-import-btn"
              >
                {bi('Confirm & Commit Import', 'ইমপোর্ট নিশ্চিত করুন (Commit Import)')}
              </button>
              <button
                type="button"
                disabled={isSaving || busy}
                onClick={() => void onSaveStep('DATA_IMPORT', { skipped: true }, 6)}
                className={OUTLINE_BTN_CLASS}
              >
                {bi('Skip / Next Step →', 'এগিয়ে যান →')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isSaving || busy}
                onClick={() => void handleRollbackImport()}
                className={DANGER_BTN_CLASS}
              >
                {bi('Rollback Last Batch', 'সর্বশেষ ব্যাচ রোলব্যাক করুন')}
              </button>
              <button type="button" onClick={() => onSetStep(6)} className={PRIMARY_BTN_CLASS}>
                {bi('Next Step →', 'পরবর্তী ধাপ →')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
