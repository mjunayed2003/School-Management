'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  FileTextIcon,
  InfoIcon,
  LockIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { apiClient, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { GovMappingEditor } from './_components/GovMappingEditor';
import { GovPreviewSection } from './_components/GovPreviewSection';
import { GovTemplateSelector } from './_components/GovTemplateSelector';
import {
  GOV_TEMPLATES,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  extractErrorMessage,
  type GovPreviewResponse,
  type GovTemplateType,
  type SavedGovTemplate,
} from './_components/types';

export default function GovReportsPage() {
  const { hasPermission } = useAuth();
  const { branding } = useBranding();
  const { locale, bi } = useDashboardI18n();
  const canGenerate = hasPermission('gov.report.generate');

  const [selectedType, setSelectedType] = useState<GovTemplateType>('EMIS_ENROLLMENT');
  const [selectedSavedId, setSelectedSavedId] = useState<string>('');
  const [savedTemplates, setSavedTemplates] = useState<SavedGovTemplate[]>([]);
  const [activeMappings, setActiveMappings] = useState<Record<string, string>>(
    GOV_TEMPLATES[0]?.defaultMappings || {},
  );

  const [previewColumns, setPreviewColumns] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [savingTemplate, setSavingTemplate] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  const currentTemplate = GOV_TEMPLATES.find((t) => t.type === selectedType) || GOV_TEMPLATES[0]!;

  const loadTemplates = useCallback(async () => {
    if (!canGenerate) return;
    try {
      const res = await apiClient.get<{ templates?: SavedGovTemplate[] }>(
        '/api/v1/gov-reports/templates',
      );
      if (Array.isArray(res?.templates)) {
        setSavedTemplates(res.templates);
      }
    } catch {
      // Saved custom templates are optional; baseline presets always remain available
    }
  }, [canGenerate]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  const handleRefresh = async () => {
    clearApiCache('/api/v1/gov-reports');
    await loadTemplates();
  };

  const handleTemplateSelect = (type: GovTemplateType) => {
    setSelectedSavedId('');
    setSelectedType(type);
    const tpl = GOV_TEMPLATES.find((t) => t.type === type);
    if (tpl) {
      setActiveMappings({ ...tpl.defaultMappings });
      setPreviewColumns([]);
      setPreviewRows([]);
      setPreviewNotice(null);
      setExportSuccess(null);
      setErrorMsg(null);
    }
  };

  const handleSelectSavedTemplate = (templateId: string) => {
    setSelectedSavedId(templateId);
    if (!templateId) {
      handleTemplateSelect(selectedType);
      return;
    }
    const found = savedTemplates.find((t) => t.id === templateId);
    if (found) {
      setSelectedType(found.templateType);
      setActiveMappings({ ...(found.fieldMappings || {}) });
      setPreviewColumns([]);
      setPreviewRows([]);
      setPreviewNotice(null);
    }
  };

  const handleMappingChange = (colKey: string, sourceProp: string) => {
    setActiveMappings((prev) => ({
      ...prev,
      [colKey]: sourceProp,
    }));
  };

  const handleAddColumn = (colKey: string, sourceProp: string) => {
    setActiveMappings((prev) => ({
      ...prev,
      [colKey]: sourceProp,
    }));
  };

  const handleRemoveColumn = (colKey: string) => {
    setActiveMappings((prev) => {
      const next = { ...prev };
      delete next[colKey];
      return next;
    });
  };

  const handleGeneratePreview = async () => {
    setPreviewLoading(true);
    setErrorMsg(null);
    setPreviewNotice(null);

    try {
      const res = await apiClient.post<GovPreviewResponse>('/api/v1/gov-reports/preview', {
        ...(selectedSavedId ? { templateId: selectedSavedId } : {}),
        templateType: selectedType,
        fieldMappings: activeMappings,
      });

      setPreviewColumns(res.columns || Object.keys(activeMappings));
      setPreviewRows(res.sampleRows || []);
      setPreviewNotice(res.officialLayoutNotice || null);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(
          err,
          bi(
            'Unable to generate government report preview.',
            'সরকারি রিপোর্ট প্রিভিউ জেনারেট করা যায়নি।',
          ),
        ),
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSaveTemplate = async (name: string) => {
    setSavingTemplate(true);
    setErrorMsg(null);
    setExportSuccess(null);

    try {
      const created = await apiClient.post<SavedGovTemplate>('/api/v1/gov-reports/templates', {
        templateType: selectedType,
        name,
        targetAuthority: currentTemplate.authorityCode,
        fieldMappings: activeMappings,
        isActive: true,
      });

      clearApiCache('/api/v1/gov-reports');
      await loadTemplates();
      if (created?.id) setSelectedSavedId(created.id);
      setExportSuccess(
        bi('Custom mapping template saved cleanly.', 'কাস্টম ম্যাপিং টেমপ্লেট সফলভাবে সংরক্ষিত হয়েছে।'),
      );
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(err, bi('Failed to save template.', 'টেমপ্লেট সংরক্ষণ করতে ব্যর্থ হয়েছে।')),
      );
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleExportGovCSV = async () => {
    setExporting(true);
    setErrorMsg(null);
    setExportSuccess(null);

    try {
      const endpoint = selectedSavedId
        ? `/api/v1/gov-reports/templates/${encodeURIComponent(selectedSavedId)}/export`
        : '/api/v1/gov-reports/export';
      const body = selectedSavedId
        ? {}
        : {
            templateType: selectedType,
            fieldMappings: activeMappings,
          };

      const csvText = await apiClient.post<string>(endpoint, body);

      if (typeof csvText === 'string' && typeof window !== 'undefined') {
        const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `gov_report_${currentTemplate.authorityCode}_${Date.now()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      setExportSuccess(
        bi(
          `Official government report (${currentTemplate.authority}) exported cleanly with UTF-8 BOM and formula neutralization.`,
          `অফিসিয়াল সরকারি রিপোর্ট (${currentTemplate.authority}) UTF-8 BOM ও ফর্মুলা সুরক্ষাসহ সফলভাবে ডাউনলোড হয়েছে।`,
        ),
      );
    } catch (err: unknown) {
      setErrorMsg(
        extractErrorMessage(
          err,
          bi('An error occurred while exporting the report.', 'রিপোর্ট এক্সপোর্টে সমস্যা হয়েছে।'),
        ),
      );
    } finally {
      setExporting(false);
    }
  };

  const institutionName = locale === 'bn' ? branding.nameBn || branding.name : branding.name;

  return (
    <Can
      permission="gov.report.generate"
      fallback={
        <div className="bg-white border border-slate-200 rounded-none p-8 text-center space-y-2">
          <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
            <LockIcon className="w-5 h-5 text-slate-600" />
          </div>
          <h1 className="text-base font-bold text-slate-900">
            {bi(
              'Access Denied — Government Compliance Reports',
              'প্রবেশাধিকার নেই — সরকারি কমপ্লায়েন্স রিপোর্ট',
            )}
          </h1>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {bi(
              'You require gov.report.generate permission to access BANBEIS, DSHE, and Education Board reporting tools.',
              'ব্যানবেইস, মাউশি ও শিক্ষা বোর্ড রিপোর্ট জেনারেট করতে gov.report.generate অনুমতি প্রয়োজন।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6 max-w-7xl mx-auto" data-testid="gov-reports-page">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 flex flex-wrap items-center gap-2">
                <span>
                  {bi(
                    'Government & Education Board Report Generator',
                    'সরকারি ও শিক্ষা বোর্ড রিপোর্ট জেনারেটর',
                  )}
                </span>
                <span className="text-[11px] bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30 font-semibold px-2 py-0.5">
                  {bi('National Compliance', 'জাতীয় কমপ্লায়েন্স')}
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Export live institutional data in BANBEIS, DSHE, Madrasah, and General Education Board formats.',
                  'ব্যানবেইস (BANBEIS), মাউশি (DSHE) এবং মাদরাসা ও সাধারণ শিক্ষা বোর্ডের নির্ধারিত অফিসিয়াল ছকে ডেটা এক্সপোর্ট।',
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className={OUTLINE_BTN_CLASS}
            >
              {bi('Refresh', 'রিফ্রেশ')}
            </button>
            <button
              type="button"
              data-testid="gov-export-btn"
              disabled={exporting}
              onClick={() => void handleExportGovCSV()}
              className={PRIMARY_BTN_CLASS}
            >
              <FileTextIcon className="w-3.5 h-3.5" />
              {exporting
                ? bi('Exporting CSV...', 'এক্সপোর্ট হচ্ছে...')
                : bi('Export Official Report (CSV)', 'অফিসিয়াল সরকারি এক্সপোর্ট (CSV)')}
            </button>
          </div>
        </div>

        {/* Official Layout Assumption Box */}
        <div
          data-testid="gov-layout-assumption-notice"
          className="bg-amber-50 border-l-4 border-amber-500 p-3.5 text-xs text-amber-900 space-y-1"
        >
          <div className="font-bold flex items-center gap-1.5">
            <InfoIcon className="w-4 h-4 shrink-0 text-amber-700" />
            <span>
              {bi(
                'Architectural Guideline & Official Layout Notice:',
                'আর্কিটেকচারাল নির্দেশিকা ও অফিসিয়াল লেআউট নোটিশ:',
              )}
            </span>
          </div>
          <p className="text-slate-700">
            {bi(
              'Ministry of Education, BANBEIS, and Education Board reporting formats are periodically updated via circulars. Verify dynamic column mappings against your latest official guidelines before final submission.',
              'শিক্ষা মন্ত্রণালয়, ব্যানবেইস এবং সংশ্লিষ্ট শিক্ষা বোর্ডের ফরম্যাট সার্কুলার অনুযায়ী নিয়মিত হালনাগাদ হয়। চূড়ান্ত জমার পূর্বে নির্ধারিত সরকারি নির্দেশিকা অনুযায়ী কলাম ম্যাপিং মিলিয়ে নিন।',
            )}
          </p>
        </div>

        {exportSuccess ? (
          <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs font-medium flex items-center gap-2">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            <span>{exportSuccess}</span>
          </div>
        ) : null}

        {errorMsg ? (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        <GovTemplateSelector
          locale={locale}
          bi={bi}
          selectedType={selectedType}
          savedTemplates={savedTemplates}
          selectedSavedId={selectedSavedId}
          onSelectType={handleTemplateSelect}
          onSelectSavedTemplate={handleSelectSavedTemplate}
        />

        <GovMappingEditor
          locale={locale}
          bi={bi}
          currentTemplate={currentTemplate}
          activeMappings={activeMappings}
          previewLoading={previewLoading}
          savingTemplate={savingTemplate}
          onMappingChange={handleMappingChange}
          onAddColumn={handleAddColumn}
          onRemoveColumn={handleRemoveColumn}
          onGeneratePreview={handleGeneratePreview}
          onSaveTemplate={handleSaveTemplate}
        />

        <GovPreviewSection
          locale={locale}
          bi={bi}
          institutionName={institutionName}
          currentTemplate={currentTemplate}
          previewColumns={previewColumns}
          previewRows={previewRows}
          previewNotice={previewNotice}
        />
      </div>
    </Can>
  );
}
