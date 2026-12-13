'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CheckIcon,
  LockIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { OnboardingFinalSteps } from './_components/OnboardingFinalSteps';
import { OnboardingMigrationStep } from './_components/OnboardingMigrationStep';
import { OnboardingSetupSteps } from './_components/OnboardingSetupSteps';
import {
  CARD_CLASS,
  OUTLINE_BTN_CLASS,
  STEP_ORDER,
  extractErrorMessage,
  type OnboardingChecklistResponse,
  type OnboardingStepKey,
  type SmsWalletResponse,
} from './_components/types';

const REQUIRED_ANY_PERMISSIONS = ['onboarding.manage', 'academic.manage'];

export default function TenantOnboardingWizardPage() {
  const { hasAnyPermission } = useAuth();
  const { locale, bi } = useDashboardI18n();
  const { branding } = useBranding();
  const brandingRef = useRef(branding);
  brandingRef.current = branding;
  const biRef = useRef(bi);
  biRef.current = bi;
  const dateLocale = locale === 'bn' ? 'bn-BD' : 'en-US';
  const canAccess = hasAnyPermission(REQUIRED_ANY_PERMISSIONS);

  const [checklist, setChecklist] = useState<OnboardingChecklistResponse | null>(null);
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(canAccess);
  const [refreshing, setRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const [brandingTitle, setBrandingTitle] = useState('');
  const [brandingShortName, setBrandingShortName] = useState('');
  const [brandingPrimaryColor, setBrandingPrimaryColor] = useState('#2E7D32');
  const [selectedTemplate, setSelectedTemplate] = useState('SCHOOL');
  const [walletBalancePoisha, setWalletBalancePoisha] = useState<number | null>(null);

  const loadOnboardingState = useCallback(async () => {
    if (!canAccess) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [checklistRes, walletRes] = await Promise.allSettled([
        apiClient.get<OnboardingChecklistResponse>('/api/v1/onboarding/checklist'),
        apiClient.get<SmsWalletResponse>('/api/v1/notifications/wallet'),
      ]);

      if (checklistRes.status === 'fulfilled') {
        const data = checklistRes.value;
        setChecklist(data);
        const stepIdx = STEP_ORDER.indexOf(data.currentStep);
        if (stepIdx >= 0) {
          setCurrentStep(stepIdx + 1);
        }
        const savedBranding = data.stepData?.BRANDING;
        const currentBranding = brandingRef.current;
        setBrandingTitle(
          (typeof savedBranding?.institutionName === 'string' && savedBranding.institutionName) ||
            currentBranding.name ||
            '',
        );
        setBrandingShortName(
          (typeof savedBranding?.shortName === 'string' && savedBranding.shortName) ||
            currentBranding.shortName ||
            '',
        );
        setBrandingPrimaryColor(
          (typeof savedBranding?.primaryColor === 'string' && savedBranding.primaryColor) ||
            currentBranding.colors.primary ||
            '#2E7D32',
        );
      } else {
        setErrorMessage(
          extractErrorMessage(
            checklistRes.reason,
            biRef.current(
              'Failed to load onboarding checklist.',
              'অনবোর্ডিং চেকলিস্ট লোড করতে ব্যর্থ হয়েছে।',
            ),
          ),
        );
      }

      if (walletRes.status === 'fulfilled') {
        setWalletBalancePoisha(walletRes.value.balancePoisha);
      }
    } finally {
      setIsLoading(false);
    }
  }, [canAccess]);

  useEffect(() => {
    void loadOnboardingState();
  }, [loadOnboardingState]);

  const handleRefresh = async () => {
    setRefreshing(true);
    clearApiCache('/api/v1/onboarding');
    clearApiCache('/api/v1/notifications/wallet');
    try {
      await loadOnboardingState();
    } finally {
      setRefreshing(false);
    }
  };

  const completedSet = new Set(checklist?.completedSteps ?? []);

  const steps = [
    {
      num: 1,
      key: 'BRANDING' as OnboardingStepKey,
      title: bi('Branding & Logo', 'ব্র্যান্ডিং ও লোগো'),
    },
    {
      num: 2,
      key: 'ACADEMIC_TEMPLATE' as OnboardingStepKey,
      title: bi('Academic Template', 'একাডেমিক টেমপ্লেট'),
    },
    {
      num: 3,
      key: 'GRADING_SYSTEM' as OnboardingStepKey,
      title: bi('Grading Policy', 'গ্রেডিং পলিসি'),
    },
    {
      num: 4,
      key: 'FEE_STRUCTURE' as OnboardingStepKey,
      title: bi('Fee Structure', 'ফি স্ট্রাকচার'),
    },
    {
      num: 5,
      key: 'DATA_IMPORT' as OnboardingStepKey,
      title: bi('Legacy Data Migration', 'লেগ্যাসি ডাটা মাইগ্রেশন'),
    },
    {
      num: 6,
      key: 'SMS_WALLET' as OnboardingStepKey,
      title: bi('SMS Wallet Recharge', 'এসএমএস ওয়ালেট রিচার্জ'),
    },
    {
      num: 7,
      key: 'TEST_NOTIFICATION' as OnboardingStepKey,
      title: bi('Test Notification', 'টেস্ট নোটিফিকেশন'),
    },
    {
      num: 8,
      key: 'GO_LIVE_REVIEW' as OnboardingStepKey,
      title: bi('Go-Live Review', 'গো-লাইভ রিভিউ'),
    },
  ];

  const saveStep = async (
    step: OnboardingStepKey,
    data: Record<string, unknown>,
    nextStepNum: number,
  ) => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const updated = await apiClient.put<OnboardingChecklistResponse>('/api/v1/onboarding/step', {
        step,
        data,
        markCompleted: true,
      });
      setChecklist(updated);
      setCurrentStep(nextStepNum);
      clearApiCache('/api/v1/onboarding');
      setNotification(
        bi('Step progress saved successfully.', 'ধাপের অগ্রগতি সফলভাবে সংরক্ষিত হয়েছে।'),
      );
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to save onboarding step.', 'অনবোর্ডিং ধাপ সংরক্ষণ করতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyTemplate = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await apiClient.post('/api/v1/onboarding/template/apply', {
        institutionType: selectedTemplate,
      });
      clearApiCache('/api/v1/onboarding');
      await loadOnboardingState();
      setCurrentStep(3);
      setNotification(
        bi(
          `Academic template (${selectedTemplate}) applied successfully.`,
          `একাডেমিক টেমপ্লেট (${selectedTemplate}) সফলভাবে প্রয়োগ করা হয়েছে।`,
        ),
      );
    } catch (err) {
      setErrorMessage(
        extractErrorMessage(
          err,
          bi('Failed to apply academic template.', 'একাডেমিক টেমপ্লেট প্রয়োগ করতে ব্যর্থ হয়েছে।'),
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Can
      anyPermissions={REQUIRED_ANY_PERMISSIONS}
      fallback={
        <div className="bg-white border border-slate-200 rounded-none p-8 text-center space-y-2">
          <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
            <LockIcon className="w-5 h-5 text-slate-600" />
          </div>
          <h1 className="text-base font-bold text-slate-900">
            {bi('Access Denied — Onboarding Wizard', 'প্রবেশাধিকার নেই — অনবোর্ডিং উইজার্ড')}
          </h1>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {bi(
              'You require onboarding or academic management permission to configure initial institution setup.',
              'প্রাতিষ্ঠানিক অনবোর্ডিং ও সেটআপ পরিচালনার জন্য আপনার পর্যাপ্ত অনুমতি নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Onboarding Wizard & Setup Guide', 'অনবোর্ডিং উইজার্ড ও সেটআপ গাইড')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Initial configuration, legacy data migration, and Go-Live preparation for your institution',
                  'আপনার প্রতিষ্ঠানের প্রাথমিক কনফিগারেশন, লেগ্যাসি ডাটা মাইগ্রেশন ও গো-লাইভ প্রস্তুতি',
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">{bi('Current Step:', 'চলতি ধাপ:')}</span>
            <span className="px-2.5 py-1 font-bold bg-[#EDF7EE] text-[#2E7D32] border border-[#2E7D32]/30">
              {bi(`Step ${currentStep} / 8`, `ধাপ ${currentStep} / ৮`)}
            </span>
            {checklist ? (
              <span className="px-2.5 py-1 font-mono font-bold bg-slate-100 text-slate-800 border border-slate-200">
                {checklist.progressPercentage}%
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing || isLoading}
              className={OUTLINE_BTN_CLASS}
            >
              {refreshing ? bi('Refreshing...', 'রিফ্রেশ হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
            </button>
          </div>
        </div>

        {errorMessage ? (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-red-600 hover:text-red-900 ml-3"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {notification ? (
          <div
            data-testid="onboarding-notification"
            className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs font-medium flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{notification}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              className="text-[#2E7D32] hover:opacity-75 ml-3"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {/* Wizard Step Progression Bar */}
        <div className={`${CARD_CLASS} p-3 overflow-x-auto`}>
          <div className="flex items-center gap-2 min-w-[760px]">
            {steps.map((st) => {
              const isCompleted = completedSet.has(st.key);
              const isCurrent = st.num === currentStep;
              return (
                <button
                  key={st.num}
                  type="button"
                  onClick={() => setCurrentStep(st.num)}
                  className={`flex-1 p-2 rounded-none text-xs flex items-center gap-2 border transition-colors ${
                    isCurrent
                      ? 'bg-[#EDF7EE] border-[#2E7D32] text-[#2E7D32] font-bold'
                      : isCompleted
                        ? 'bg-emerald-50/60 border-emerald-200 text-[#2E7D32] font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className={`w-5 h-5 flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      isCurrent || isCompleted
                        ? 'bg-[#2E7D32] text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isCompleted ? <CheckIcon className="w-3 h-3" /> : st.num}
                  </span>
                  <span className="truncate">{st.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Step Container */}
        <div className={`${CARD_CLASS} p-6`}>
          {isLoading ? (
            <p className="text-xs text-slate-500 mb-4">
              {bi('Syncing onboarding checklist...', 'অনবোর্ডিং চেকলিস্ট সিঙ্ক হচ্ছে...')}
            </p>
          ) : null}

          {currentStep >= 1 && currentStep <= 4 ? (
            <OnboardingSetupSteps
              currentStep={currentStep}
              bi={bi}
              isSaving={isSaving}
              brandingTitle={brandingTitle}
              brandingShortName={brandingShortName}
              brandingPrimaryColor={brandingPrimaryColor}
              selectedTemplate={selectedTemplate}
              onChangeBrandingTitle={setBrandingTitle}
              onChangeBrandingShortName={setBrandingShortName}
              onChangeBrandingPrimaryColor={setBrandingPrimaryColor}
              onSelectTemplate={setSelectedTemplate}
              onSetStep={setCurrentStep}
              onSaveStep={saveStep}
              onApplyTemplate={handleApplyTemplate}
            />
          ) : null}

          {currentStep === 5 ? (
            <OnboardingMigrationStep
              locale={locale}
              bi={bi}
              isSaving={isSaving}
              onSetStep={setCurrentStep}
              onSaveStep={saveStep}
              onError={setErrorMessage}
              onNotify={setNotification}
              onReloadState={loadOnboardingState}
            />
          ) : null}

          {currentStep >= 6 && currentStep <= 8 ? (
            <OnboardingFinalSteps
              currentStep={currentStep}
              dateLocale={dateLocale}
              bi={bi}
              isSaving={isSaving}
              walletBalancePoisha={walletBalancePoisha}
              checklist={checklist}
              completedSet={completedSet}
              stepsSummary={steps}
              onSetStep={setCurrentStep}
              onSaveStep={saveStep}
              onError={setErrorMessage}
              onNotify={setNotification}
              onReloadState={loadOnboardingState}
            />
          ) : null}
        </div>
      </div>
    </Can>
  );
}
