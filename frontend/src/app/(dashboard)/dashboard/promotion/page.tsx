'use client';

import React, { useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, ConfirmDialog } from '@/components/ui/index';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { formatDigits } from '@/lib/i18n/formatters';

type PromotionAction = 'PROMOTE' | 'REPEAT' | 'TRANSFER_OUT' | 'PASS_OUT';

interface PromotionCandidate {
  id: string;
  studentId: string;
  nameEn: string;
  nameBn: string;
  currentRoll: number;
  resultStatus: 'PASSED' | 'FAILED';
  gpa: number;
  attendancePercent: number;
  duesAmountMinor: number;
  proposedAction: PromotionAction;
  overrideAction?: PromotionAction;
  overrideReason?: string;
  targetSectionEn: string;
  targetSectionBn: string;
  targetRoll: number;
}

interface CommittedBatch {
  batchId: string;
  date: string;
  sourceYear: string;
  targetYear: string;
  levelEn: string;
  levelBn: string;
  sectionEn: string;
  sectionBn: string;
  totalStudents: number;
  canRollbackUntil: string;
  isRolledBack: boolean;
}

export default function PromotionWizardPage() {
  const { locale, bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'wizard' | 'batches'>('wizard');
  const [sourceYear, setSourceYear] = useState('2026');
  const [targetYear, setTargetYear] = useState('2027');
  const [selectedLevel, setSelectedLevel] = useState('class-9');
  const [selectedSection, setSelectedSection] = useState('sec-a');
  const [rollAssignmentRule, setRollAssignmentRule] = useState<
    'MERIT_ORDER' | 'ALPHABETICAL' | 'KEEP_EXISTING'
  >('MERIT_ORDER');

  const [candidates, setCandidates] = useState<PromotionCandidate[]>([
    {
      id: 'c-1',
      studentId: 'st-001',
      nameEn: 'Tanvir Ahmed',
      nameBn: 'তানভীর আহমেদ (Tanvir Ahmed)',
      currentRoll: 1,
      resultStatus: 'PASSED',
      gpa: 5.0,
      attendancePercent: 94,
      duesAmountMinor: 0,
      proposedAction: 'PROMOTE',
      targetSectionEn: 'Section A',
      targetSectionBn: 'সেকশন A',
      targetRoll: 1,
    },
    {
      id: 'c-2',
      studentId: 'st-002',
      nameEn: 'Sadia Jahan',
      nameBn: 'সাদিয়া জাহান (Sadia Jahan)',
      currentRoll: 2,
      resultStatus: 'PASSED',
      gpa: 4.85,
      attendancePercent: 88,
      duesAmountMinor: 0,
      proposedAction: 'PROMOTE',
      targetSectionEn: 'Section A',
      targetSectionBn: 'সেকশন A',
      targetRoll: 2,
    },
    {
      id: 'c-3',
      studentId: 'st-003',
      nameEn: 'Farhan Chowdhury',
      nameBn: 'ফারহান চৌধুরী (Farhan Chowdhury)',
      currentRoll: 3,
      resultStatus: 'FAILED',
      gpa: 1.8,
      attendancePercent: 62,
      duesAmountMinor: 250000,
      proposedAction: 'REPEAT',
      targetSectionEn: 'Section B',
      targetSectionBn: 'সেকশন B',
      targetRoll: 40,
    },
    {
      id: 'c-4',
      studentId: 'st-004',
      nameEn: 'Maria Akter',
      nameBn: 'মারিয়া আক্তার (Maria Akter)',
      currentRoll: 4,
      resultStatus: 'PASSED',
      gpa: 4.2,
      attendancePercent: 82,
      duesAmountMinor: 50000,
      proposedAction: 'PROMOTE',
      targetSectionEn: 'Section A',
      targetSectionBn: 'সেকশন A',
      targetRoll: 3,
    },
  ]);

  const [batches, setBatches] = useState<CommittedBatch[]>([
    {
      batchId: 'BATCH-2026-9A-001',
      date: '2026-11-15',
      sourceYear: '2026',
      targetYear: '2027',
      levelEn: 'Class 8',
      levelBn: 'অষ্টম শ্রেণি (Class 8)',
      sectionEn: 'Section A',
      sectionBn: 'সেকশন A',
      totalStudents: 45,
      canRollbackUntil: '2026-11-22',
      isRolledBack: false,
    },
  ]);

  const [overrideStudentId, setOverrideStudentId] = useState<string | null>(null);
  const [overrideActionVal, setOverrideActionVal] = useState<PromotionAction>('PROMOTE');
  const [overrideReasonVal, setOverrideReasonVal] = useState('');

  const [confirmCommitOpen, setConfirmCommitOpen] = useState(false);
  const [confirmRollbackBatchId, setConfirmRollbackBatchId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleOpenOverride = (candidate: PromotionCandidate) => {
    setOverrideStudentId(candidate.studentId);
    setOverrideActionVal(candidate.overrideAction || candidate.proposedAction);
    setOverrideReasonVal(candidate.overrideReason || '');
  };

  const handleSaveOverride = () => {
    if (!overrideStudentId) return;
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.studentId === overrideStudentId) {
          return {
            ...c,
            overrideAction: overrideActionVal,
            overrideReason: overrideReasonVal,
          };
        }
        return c;
      }),
    );
    setOverrideStudentId(null);
  };

  const handleCommitPromotion = async () => {
    setIsProcessing(true);
    setStatusMessage(null);
    try {
      // Simulate atomic batch promotion commit
      await new Promise((resolve) => setTimeout(resolve, 600));

      const newBatch: CommittedBatch = {
        batchId: `BATCH-${Date.now().toString(36).toUpperCase()}`,
        date: new Date().toISOString().split('T')[0]!,
        sourceYear,
        targetYear,
        levelEn:
          selectedLevel === 'class-9'
            ? 'Class 9'
            : selectedLevel === 'class-10'
              ? 'Class 10'
              : selectedLevel,
        levelBn:
          selectedLevel === 'class-9'
            ? 'নবম শ্রেণি (Class 9)'
            : selectedLevel === 'class-10'
              ? 'দশম শ্রেণি (Class 10)'
              : selectedLevel,
        sectionEn: selectedSection === 'sec-a' ? 'Section A' : 'Section B',
        sectionBn: selectedSection === 'sec-a' ? 'সেকশন A' : 'সেকশন B',
        totalStudents: candidates.length,
        canRollbackUntil: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]!,
        isRolledBack: false,
      };

      setBatches([newBatch, ...batches]);
      setStatusMessage(
        bi(
          'Promotion completed successfully! The roster for the next academic year has been created (Rollback Window: 7 days).',
          'প্রমোশন সফলভাবে সম্পন্ন হয়েছে! পরবর্তী শিক্ষাবর্ষের তালিকা তৈরি হয়েছে (Rollback Window: ৭ দিন)।',
        ),
      );
      setConfirmCommitOpen(false);
    } catch {
      setStatusMessage(
        bi(
          'Promotion process failed. Please try again.',
          'প্রমোশন প্রক্রিয়া ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
        ),
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRollbackBatch = async () => {
    if (!confirmRollbackBatchId) return;
    setIsProcessing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setBatches((prev) =>
        prev.map((b) => (b.batchId === confirmRollbackBatchId ? { ...b, isRolledBack: true } : b)),
      );
      setStatusMessage(
        bi(
          `Batch ${confirmRollbackBatchId} has been rolled back successfully.`,
          `ব্যাচ ${confirmRollbackBatchId} সফলভাবে পূর্বাবস্থায় ফিরিয়ে আনা (Rollback) হয়েছে।`,
        ),
      );
      setConfirmRollbackBatchId(null);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge
        endpoint="/api/v1/academic-structure/levels"
        label="Academic Levels & Promotion API"
      />
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {bi(
              'Student Promotion & Year-End Transition (Promotion Wizard)',
              'শিক্ষার্থী প্রমোশন ও পরবর্তী বর্ষে স্থানান্তর (Promotion Wizard)',
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Automated promotion proposals based on annual results, attendance, and dues, with manual overrides and atomic batch processing.',
              'বার্ষিক ফলাফল, হাজিরা এবং বকেয়ার ভিত্তিতে স্বয়ংক্রিয় প্রমোশন প্রস্তাব, ওভাররাইড এবং পারমাণবিক ব্যাচ প্রসেসিং।',
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'wizard' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('wizard')}
          >
            {bi('Promotion Wizard', 'প্রমোশন উইজার্ড')}
          </Button>
          <Button
            variant={activeTab === 'batches' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('batches')}
          >
            {bi(
              `Previous Batches & Rollback (${formatDigits(batches.length, locale)})`,
              `পূর্ববর্তী ব্যাচ ও রোলব্যাক (${formatDigits(batches.length, locale)})`,
            )}
          </Button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅ {statusMessage}
        </div>
      )}

      {activeTab === 'wizard' ? (
        <div className="space-y-6">
          {/* Step 1: Configuration Selection */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-2">
              {bi(
                '1. Promotion Parameters & Target Selection',
                '১. প্রমোশন প্যারামিটার ও লক্ষ্য নির্ধারণ',
              )}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <Select
                label={bi('Current Academic Year', 'বর্তমান শিক্ষাবর্ষ')}
                value={sourceYear}
                onChange={(e) => setSourceYear(e.target.value)}
                options={[{ label: bi('2026 (Current)', '২০২৬ (Current)'), value: '2026' }]}
              />
              <Select
                label={bi('Target Academic Year (Next Year)', 'লক্ষ্য শিক্ষাবর্ষ (Next Year)')}
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
                options={[{ label: bi('2027 (Target)', '২০২৭ (Target)'), value: '2027' }]}
              />
              <Select
                label={bi('Class (Level)', 'শ্রেণি (Level)')}
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                options={[
                  { label: bi('Class 9', 'নবম শ্রেণি (Class 9)'), value: 'class-9' },
                  { label: bi('Class 10', 'দশম শ্রেণি (Class 10)'), value: 'class-10' },
                ]}
              />
              <Select
                label={bi('Section', 'শাখা (Section)')}
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                options={[
                  { label: bi('Section A', 'সেকশন A'), value: 'sec-a' },
                  { label: bi('Section B', 'সেকশন B'), value: 'sec-b' },
                ]}
              />
              <Select
                label={bi('Roll Assignment Rule', 'রোল নির্ধারণ নীতি')}
                value={rollAssignmentRule}
                onChange={(e) => setRollAssignmentRule(e.target.value as typeof rollAssignmentRule)}
                options={[
                  { label: bi('Merit Order', 'মেধা তালিকা অনুসারে (Merit)'), value: 'MERIT_ORDER' },
                  {
                    label: bi('Alphabetical', 'নামের আদ্যক্ষর (Alphabetical)'),
                    value: 'ALPHABETICAL',
                  },
                  { label: bi('Keep Existing Roll', 'পূর্বের রোল বহাল'), value: 'KEEP_EXISTING' },
                ]}
              />
            </div>
          </div>

          {/* Step 2: Candidates Preview Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {bi(
                    '2. Student-Wise Promotion Preview & Override List',
                    '২. শিক্ষার্থীভিত্তিক প্রমোশন প্রিভিউ ও ওভাররাইড তালিকা',
                  )}
                </h2>
                <p className="text-xs text-slate-500">
                  {bi(
                    `Total students: ${candidates.length}. Click 'Override' to adjust any decision with a reason.`,
                    `মোট শিক্ষার্থী: ${candidates.length} জন। কোনো পরিবর্তন প্রয়োজন হলে 'ওভাররাইড' বাটনে ক্লিক করে কারণসহ পরিবর্তন করুন।`,
                  )}
                </p>
              </div>
              <Can permission="promotion.run">
                <Button
                  variant="primary"
                  onClick={() => setConfirmCommitOpen(true)}
                  disabled={candidates.length === 0 || isProcessing}
                >
                  {bi('Commit Batch Promotion', 'ব্যাচ প্রমোশন চূড়ান্ত করুন (Commit Batch)')}
                </Button>
              </Can>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left rtl:text-right border-collapse text-sm">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                  <tr>
                    <th className="py-3 px-4">{bi('Current Roll', 'বর্তমান রোল')}</th>
                    <th className="py-3 px-4">{bi('Student Name', 'শিক্ষার্থীর নাম')}</th>
                    <th className="py-3 px-4">{bi('Annual Result', 'বার্ষিক ফলাফল')}</th>
                    <th className="py-3 px-4">{bi('Attendance', 'উপস্থিতি')}</th>
                    <th className="py-3 px-4">{bi('Due Fees', 'বকেয়া ফি')}</th>
                    <th className="py-3 px-4">{bi('Proposed Decision', 'প্রস্তাবিত সিদ্ধান্ত')}</th>
                    <th className="py-3 px-4">{bi('Final Decision', 'চূড়ান্ত সিদ্ধান্ত')}</th>
                    <th className="py-3 px-4 text-center">{bi('Next Roll', 'পরবর্তী রোল')}</th>
                    <th className="py-3 px-4 text-center">{bi('Action', 'অ্যাকশন')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {candidates.map((c) => {
                    const finalAction = c.overrideAction || c.proposedAction;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium">
                          {formatDigits(c.currentRoll, locale)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {locale === 'bn' ? c.nameBn : c.nameEn}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                              c.resultStatus === 'PASSED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {c.resultStatus === 'PASSED'
                              ? bi(`Passed (GPA ${c.gpa})`, `উত্তীর্ণ (GPA ${c.gpa})`)
                              : bi(`Failed (GPA ${c.gpa})`, `অনুত্তীর্ণ (GPA ${c.gpa})`)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={c.attendancePercent < 75 ? 'text-amber-600 font-bold' : ''}
                          >
                            {formatDigits(c.attendancePercent, locale)}%
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {c.duesAmountMinor > 0 ? (
                            <span className="text-rose-600 font-medium">
                              ৳
                              {(c.duesAmountMinor / 100).toLocaleString(
                                locale === 'bn' ? 'bn-BD' : 'en-US',
                              )}
                            </span>
                          ) : (
                            <span className="text-emerald-600">{bi('Paid', 'পরিশোধিত')}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-600">
                          {c.proposedAction === 'PROMOTE' && bi('Promote', 'উত্তীর্ণ (Promote)')}
                          {c.proposedAction === 'REPEAT' &&
                            bi('Repeat Same Class', 'একই শ্রেণিতে বহাল (Repeat)')}
                          {c.proposedAction === 'TRANSFER_OUT' &&
                            bi('Transfer Out (TC)', 'টিসি প্রদান (Transfer)')}
                          {c.proposedAction === 'PASS_OUT' && bi('Pass-out', 'গ্র্যাজুয়েট (Pass-out)')}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                              finalAction === 'PROMOTE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : finalAction === 'REPEAT'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-purple-100 text-purple-800'
                            }`}
                          >
                            {finalAction === 'PROMOTE' && bi('Promote', 'প্রমোশন (উত্তীর্ণ)')}
                            {finalAction === 'REPEAT' && bi('Repeat', 'রিপিট (একই শ্রেণি)')}
                            {finalAction === 'TRANSFER_OUT' &&
                              bi('Transfer Out', 'টিসি (স্থানান্তর)')}
                            {finalAction === 'PASS_OUT' && bi('Pass Out', 'সমাপ্ত (পাস আউট)')}
                          </span>
                          {c.overrideReason && (
                            <p
                              className="text-[11px] text-slate-500 mt-0.5 max-w-[160px] truncate"
                              title={c.overrideReason}
                            >
                              {bi(`Reason: ${c.overrideReason}`, `কারণ: ${c.overrideReason}`)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-brand-primary">
                          #{formatDigits(c.targetRoll, locale)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Button size="sm" variant="ghost" onClick={() => handleOpenOverride(c)}>
                            {bi('Override', 'ওভাররাইড')}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Batches & Rollback History Tab */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              {bi(
                'Completed Promotion Batches & 7-Day Rollback Window',
                'সম্পন্ন প্রমোশন ব্যাচ ও ৭ দিনের রোলব্যাক উইন্ডো',
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {bi(
                'If an issue is discovered in any batch, rolling it back within 7 days restores students to their previous academic year and class.',
                'যেকোনো ব্যাচে কোনো ত্রুটি পরিলক্ষিত হলে নির্ধারিত ৭ দিনের মধ্যে রোলব্যাক করলে শিক্ষার্থীগণ পূর্বের বর্ষ ও শ্রেণিতে ফেরত যাবে।',
              )}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right border-collapse text-sm">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-xs">
                <tr>
                  <th className="py-3 px-4">{bi('Batch ID', 'ব্যাচ আইডি')}</th>
                  <th className="py-3 px-4">{bi('Date', 'তারিখ')}</th>
                  <th className="py-3 px-4">{bi('Academic Year', 'শিক্ষাবর্ষ')}</th>
                  <th className="py-3 px-4">{bi('Class & Section', 'শ্রেণি ও শাখা')}</th>
                  <th className="py-3 px-4 text-center">{bi('Students', 'শিক্ষার্থী সংখ্যা')}</th>
                  <th className="py-3 px-4">{bi('Rollback Deadline', 'রোলব্যাক মেয়াদ')}</th>
                  <th className="py-3 px-4">{bi('Status', 'অবস্থা')}</th>
                  <th className="py-3 px-4 text-center">{bi('Action', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {batches.map((b) => (
                  <tr key={b.batchId}>
                    <td className="py-3 px-4 font-mono font-semibold text-brand-primary">
                      {b.batchId}
                    </td>
                    <td className="py-3 px-4">{b.date}</td>
                    <td className="py-3 px-4">
                      {b.sourceYear} &rarr; {b.targetYear}
                    </td>
                    <td className="py-3 px-4">
                      {locale === 'bn' ? b.levelBn : b.levelEn},{' '}
                      {locale === 'bn' ? b.sectionBn : b.sectionEn}
                    </td>
                    <td className="py-3 px-4 text-center font-bold">
                      {bi(
                        `${formatDigits(b.totalStudents, locale)} students`,
                        `${formatDigits(b.totalStudents, locale)} জন`,
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono">
                      {bi(`Until ${b.canRollbackUntil}`, `${b.canRollbackUntil} পর্যন্ত`)}
                    </td>
                    <td className="py-3 px-4">
                      {b.isRolledBack ? (
                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-rose-100 text-rose-800">
                          {bi('Rolled Back', 'রোলব্যাক সম্পন্ন')}
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                          {bi('Active', 'সক্রিয় (Active)')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Can permission="promotion.rollback">
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={b.isRolledBack || isProcessing}
                          onClick={() => setConfirmRollbackBatchId(b.batchId)}
                        >
                          {bi('Rollback', 'রোলব্যাক করুন')}
                        </Button>
                      </Can>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Override Modal */}
      {overrideStudentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              {bi('Override Decision', 'সিদ্ধান্ত ওভাররাইড করুন')}
            </h3>
            <p className="text-xs text-slate-500">
              {bi(
                'A written justification is mandatory when changing the system-proposed decision (recorded in the audit trail).',
                'সিস্টেম প্রস্তাবিত সিদ্ধান্ত পরিবর্তন করার কারণ উল্লেখ করা বাধ্যতামূলক (যা অডিট ট্রেইলে সংরক্ষিত হবে)।',
              )}
            </p>
            <div className="space-y-3">
              <Select
                label={bi('Select New Decision', 'নতুন সিদ্ধান্ত নির্বাচন')}
                value={overrideActionVal}
                onChange={(e) => setOverrideActionVal(e.target.value as PromotionAction)}
                options={[
                  { label: bi('Promote', 'প্রমোশন দিন (Promote)'), value: 'PROMOTE' },
                  { label: bi('Repeat Same Class', 'একই শ্রেণিতে রাখুন (Repeat)'), value: 'REPEAT' },
                  {
                    label: bi('Transfer Out', 'স্থানান্তর ছাড়পত্র (Transfer Out)'),
                    value: 'TRANSFER_OUT',
                  },
                  { label: bi('Pass Out', 'শিক্ষা সমাপ্ত (Pass Out)'), value: 'PASS_OUT' },
                ]}
              />
              <Input
                label={bi('Specific Reason for Override *', 'ওভাররাইডের সুনির্দিষ্ট কারণ *')}
                placeholder={bi(
                  'e.g. Special consideration or guardian request...',
                  'যেমন: বিশেষ বিবেচনায় উত্তীর্ণ বা অভিভাবকের আবেদন...',
                )}
                value={overrideReasonVal}
                onChange={(e) => setOverrideReasonVal(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setOverrideStudentId(null)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button
                variant="primary"
                disabled={overrideReasonVal.trim().length < 3}
                onClick={handleSaveOverride}
              >
                {bi('Save', 'সংরক্ষণ করুন')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Commit Batch Dialog */}
      <ConfirmDialog
        isOpen={confirmCommitOpen}
        title={bi('Confirm Final Promotion Batch', 'প্রমোশন ব্যাচ চূড়ান্ত নিশ্চিতকরণ')}
        message={bi(
          `Are you sure you want to create the ${targetYear} academic year roster for ${candidates.length} students? This is an atomic operation with a 7-day rollback window.`,
          `আপনি কি নিশ্চিত যে ${candidates.length} জন শিক্ষার্থীর জন্য ${targetYear} শিক্ষাবর্ষের নতুন তালিকা তৈরি করতে চান? এটি একটি পারমাণবিক অপারেশন এবং পরবর্তী ৭ দিন পর্যন্ত রোলব্যাক সম্ভব।`,
        )}
        confirmLabel={bi('Yes, Commit Promotion', 'হ্যাঁ, প্রমোশন কার্যকর করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={false}
        isLoading={isProcessing}
        onConfirm={handleCommitPromotion}
        onCancel={() => setConfirmCommitOpen(false)}
      />

      {/* Confirm Rollback Batch Dialog */}
      <ConfirmDialog
        isOpen={!!confirmRollbackBatchId}
        title={bi('Confirm Batch Rollback', 'ব্যাচ রোলব্যাক নিশ্চিতকরণ')}
        message={bi(
          'Are you sure you want to roll back all entries in this promotion batch and revert students to their previous academic year? This action will be recorded in the audit log.',
          'আপনি কি নিশ্চিত যে এই প্রমোশন ব্যাচের সমস্ত এন্ট্রি প্রত্যাহার (Rollback) করে শিক্ষার্থীদের পূর্ববর্তী বর্ষে ফিরিয়ে নিতে চান? এই পদক্ষেপটি অডিট লগে লিপিবদ্ধ হবে।',
        )}
        confirmLabel={bi('Yes, Rollback', 'হ্যাঁ, রোলব্যাক করুন')}
        cancelLabel={bi('Cancel', 'বাতিল')}
        isDestructive={true}
        isLoading={isProcessing}
        onConfirm={handleRollbackBatch}
        onCancel={() => setConfirmRollbackBatchId(null)}
      />
    </div>
  );
}
