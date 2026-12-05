'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Can } from '../../../../components/auth/can';
import { Button, Input, Modal, SafeHtml, Select, Textarea } from '../../../../components/ui';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { apiClient } from '@/lib/api-client';

interface NoticeRecord {
  id: string;
  title: string;
  body: string;
  category: 'ACADEMIC' | 'EXAM' | 'HOLIDAY' | 'ADMINISTRATIVE' | 'EMERGENCY';
  audienceScope: 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';
  targetAudienceText: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'PUBLISHED';
  authorName: string;
  sendSms: boolean;
  smsCostPoisha?: number | undefined;
  isPinned: boolean;
  publishedAt?: string | undefined;
  expiresAt?: string | undefined;
}

export default function NoticesStaffPage() {
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<'LIST' | 'COMPOSE'>('LIST');

  const defaultNotices = useMemo<NoticeRecord[]>(
    () => [
      {
        id: 'not-01',
        title: bi('Revised Schedule for Annual Exam 2026', 'বার্ষিক পরীক্ষা ২০২৬ এর সংশোধিত সময়সূচি'),
        body: bi(
          '<p>All students and guardians are hereby informed that the annual examinations will begin on <strong>25 November 2026</strong>. The detailed schedule is provided below:</p><ul><li>Paper 1: Bangla</li><li>Paper 2: English</li><li>Paper 3: General Mathematics</li></ul><p>Please clear all dues and collect admit cards before the examination.</p>',
          '<p>সকল শিক্ষার্থী ও অভিভাবকদের অবগতির জন্য জানানো যাচ্ছে যে, আগামী <strong>২৫ নভেম্বর ২০২৬</strong> হতে বার্ষিক পরীক্ষা শুরু হবে। বিস্তারিত রুটিন নিম্নে প্রদান করা হলো:</p><ul><li>প্রথম পত্র: বাংলা</li><li>দ্বিতীয় পত্র: ইংরেজি</li><li>তৃতীয় পত্র: সাধারণ গণিত</li></ul><p>পরীক্ষার পূর্বেই যাবতীয় ফি পরিশোধ করে প্রবেশপত্র সংগ্রহ করতে হবে।</p>',
        ),
        category: 'EXAM',
        audienceScope: 'ALL',
        targetAudienceText: bi(
          'Entire Institution (Guardians & Students)',
          'সমগ্র বিদ্যালয় (অভিভাবক ও শিক্ষার্থী)',
        ),
        status: 'PUBLISHED',
        authorName: bi('Principal', 'অধ্যক্ষ মহোদয়'),
        sendSms: true,
        smsCostPoisha: 24000, // 240.00 BDT
        isPinned: true,
        publishedAt: bi('2026-11-15', '২০২৬-১১-১৫'),
      },
      {
        id: 'not-02',
        title: bi(
          'Preparatory Workshop for Science & Math Olympiad',
          'বিজ্ঞান ও গণিত অলিম্পিয়াডের প্রস্তুতিমূলক কর্মশালা',
        ),
        body: bi(
          '<p>A special science workshop for Class 9 and Class 10 students will be held next Saturday at 10:00 AM. <em>Attendance is mandatory.</em></p>',
          '<p>নবম ও দশম শ্রেণির শিক্ষার্থীদের জন্য বিশেষ বিজ্ঞান কর্মশালা অনুষ্ঠিত হবে আগামী শনিবার সকাল ১০টায়। <em>উপস্থিতি বাধ্যতামূলক।</em></p>',
        ),
        category: 'ACADEMIC',
        audienceScope: 'LEVEL',
        targetAudienceText: bi('Class 9 & 10 (Secondary)', 'নবম ও দশম শ্রেণি (মাধ্যমিক)'),
        status: 'PENDING_APPROVAL',
        authorName: bi('Md. Rafiqul Islam (Senior Teacher)', 'মো. রফিকুল ইসলাম (সিনিয়র শিক্ষক)'),
        sendSms: false,
        isPinned: false,
      },
    ],
    [bi],
  );

  const [customNotices, setCustomNotices] = useState<NoticeRecord[]>([]);
  const [noticeOverrides, setNoticeOverrides] = useState<
    Record<string, { status: NoticeRecord['status']; publishedAt?: string }>
  >({});

  const notices = useMemo(
    () =>
      [...customNotices, ...defaultNotices].map((n) =>
        noticeOverrides[n.id] ? { ...n, ...noticeOverrides[n.id] } : n,
      ),
    [customNotices, defaultNotices, noticeOverrides],
  );

  // Composer Form States
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NoticeRecord['category']>('ACADEMIC');
  const [audienceScope, setAudienceScope] = useState<NoticeRecord['audienceScope']>('ALL');
  const [targetAudienceRole, setTargetAudienceRole] = useState('GUARDIAN');
  const [targetAudienceLevel, setTargetAudienceLevel] = useState('SECONDARY');
  const [sendSms, setSendSms] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [requiresApproval, setRequiresApproval] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadLiveNotices() {
      try {
        const res = await apiClient.get<
          | Array<{
              id: string;
              title: string;
              body?: string;
              content?: string;
              category?: NoticeRecord['category'];
              audienceScope?: NoticeRecord['audienceScope'];
              status?: NoticeRecord['status'];
              isPinned?: boolean;
              publishedAt?: string;
              createdAt?: string;
            }>
          | {
              data?: Array<{
                id: string;
                title: string;
                body?: string;
                content?: string;
                category?: NoticeRecord['category'];
                audienceScope?: NoticeRecord['audienceScope'];
                status?: NoticeRecord['status'];
                isPinned?: boolean;
                publishedAt?: string;
                createdAt?: string;
              }>;
            }
        >('/api/v1/notices');
        if (!active) return;
        const rows = Array.isArray(res) ? res : (res?.data ?? []);
        if (rows.length > 0) {
          setCustomNotices(
            rows.map((r) => ({
              id: r.id,
              title: r.title,
              body: r.body || r.content || '',
              category: r.category || 'ACADEMIC',
              audienceScope: r.audienceScope || 'ALL',
              targetAudienceText: r.audienceScope || 'ALL',
              status: r.status || 'PUBLISHED',
              authorName: 'Principal',
              sendSms: false,
              isPinned: Boolean(r.isPinned),
              publishedAt: r.publishedAt || r.createdAt,
            })),
          );
        }
      } catch {
        // Keep fallback sample notices in offline/test environments
      }
    }
    void loadLiveNotices();
    return () => {
      active = false;
    };
  }, []);

  // Preview Modal
  const [previewNoticeId, setPreviewNoticeId] = useState<string | null>(null);
  const previewNotice = useMemo(
    () => notices.find((n) => n.id === previewNoticeId) ?? null,
    [notices, previewNoticeId],
  );

  // SMS Wallet & Cost Calculator Mock
  const walletBalanceBDT = 450.5; // 45,050 poisha
  const recipientCount =
    audienceScope === 'ALL'
      ? 600
      : audienceScope === 'ROLE'
        ? 350
        : audienceScope === 'LEVEL'
          ? 180
          : 45;
  const smsSegments = body.length > 70 ? 2 : 1;
  const perSmsPoisha = 45; // 0.45 BDT
  const estimatedCostBDT = ((recipientCount * smsSegments * perSmsPoisha) / 100).toFixed(2);
  const isWalletSufficient = walletBalanceBDT >= Number(estimatedCostBDT);

  const handleCreateNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;

    let audienceText = bi('Entire Institution', 'সমগ্র বিদ্যালয়');
    if (audienceScope === 'ROLE') {
      audienceText = bi(
        `Specific Group: ${targetAudienceRole === 'GUARDIAN' ? 'Guardians' : targetAudienceRole === 'STUDENT' ? 'Students' : 'Teachers & Staff'}`,
        `সুনির্দিষ্ট গ্রুপ: ${targetAudienceRole === 'GUARDIAN' ? 'অভিভাবকবৃন্দ' : targetAudienceRole === 'STUDENT' ? 'শিক্ষার্থীবৃন্দ' : 'শিক্ষক ও স্টাফ'}`,
      );
    } else if (audienceScope === 'LEVEL') {
      audienceText = bi(
        `Level: ${targetAudienceLevel === 'SECONDARY' ? 'Secondary Level' : 'Primary Level'}`,
        `স্তর: ${targetAudienceLevel === 'SECONDARY' ? 'মাধ্যমিক স্তর' : 'প্রাথমিক স্তর'}`,
      );
    }

    const created: NoticeRecord = {
      id: `not-${Date.now()}`,
      title: title.trim(),
      body: body.trim(),
      category,
      audienceScope,
      targetAudienceText: audienceText,
      status: requiresApproval ? 'PENDING_APPROVAL' : 'PUBLISHED',
      authorName: bi('Current Teacher / Admin', 'বর্তমান শিক্ষক / অ্যাডমিন'),
      sendSms,
      smsCostPoisha: sendSms ? Math.round(Number(estimatedCostBDT) * 100) : undefined,
      isPinned,
      publishedAt: requiresApproval ? undefined : new Date().toISOString().slice(0, 10),
    };

    void apiClient
      .post('/api/v1/notices', {
        title: created.title,
        body: created.body,
        category: created.category,
        audienceScope: created.audienceScope,
        sendSms: created.sendSms,
        isPinned: created.isPinned,
      })
      .catch(() => {
        // Optimistic UI preserved if offline/unit test
      });

    setCustomNotices((prev) => [created, ...prev]);
    setActiveTab('LIST');
    setTitle('');
    setBody('');
    setSendSms(false);
  };

  const handleApproveNotice = (id: string) => {
    setNoticeOverrides((prev) => ({
      ...prev,
      [id]: {
        status: 'PUBLISHED',
        publishedAt: new Date().toISOString().slice(0, 10),
      },
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {bi(
              'Notice Board & Messaging (Notice Composer & Publishing)',
              'নোটিশ বোর্ড ও বার্তা প্রকাশনা (Notice Composer & Publishing)',
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {bi(
              'Notice management with audience targeting, SMS balance estimation, and administrative approval',
              'অডিয়েন্স টার্গেটিং, এসএমএস ব্যালেন্স প্রাক্কলন ও প্রশাসনিক অনুমোদনসহ নোটিশ ব্যবস্থাপনা',
            )}
          </p>
        </div>
        <Can permission="notice.publish">
          <Button
            type="button"
            onClick={() => setActiveTab(activeTab === 'COMPOSE' ? 'LIST' : 'COMPOSE')}
            variant={activeTab === 'COMPOSE' ? 'outline' : 'primary'}
          >
            {activeTab === 'COMPOSE'
              ? bi('Notice List', 'নোটিশ তালিকা')
              : bi('+ Compose New Notice', '+ নতুন নোটিশ লিখুন')}
          </Button>
        </Can>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('LIST')}
          className={`py-2.5 px-4 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'LIST'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {bi(`All Notices (${notices.length})`, `সকল নোটিশ (${notices.length})`)}
        </button>
        {activeTab === 'COMPOSE' && (
          <button
            type="button"
            className="py-2.5 px-4 text-xs font-semibold border-b-2 border-brand-primary text-brand-primary cursor-pointer"
          >
            {bi('Notice Composer', 'নোটিশ কম্পোজার')}
          </button>
        )}
      </div>

      {/* TAB 1: COMPOSE NOTICE */}
      {activeTab === 'COMPOSE' && (
        <Can permission="notice.publish">
          <form
            onSubmit={handleCreateNotice}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-6 max-w-4xl"
          >
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              {bi(
                'Create New Institutional Notice & Select Audience',
                'নতুন প্রাতিষ্ঠানিক নোটিশ তৈরি ও অডিয়েন্স নির্বাচন',
              )}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <Input
                  label={bi('Notice Title', 'নোটিশের শিরোনাম (Title)')}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={bi(
                    'e.g., Holiday Announcement for Shaheed Day',
                    'উদাঃ শহীদ দিবস উপলক্ষে ছুটির ঘোষণা',
                  )}
                  required
                />
              </div>
              <Select
                label={bi('Category', 'ক্যাটেগরি')}
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as
                      'ACADEMIC' | 'EXAM' | 'HOLIDAY' | 'ADMINISTRATIVE' | 'EMERGENCY',
                  )
                }
                options={[
                  { value: 'ACADEMIC', label: bi('Academic', 'একাডেমিক') },
                  { value: 'EXAM', label: bi('Examination', 'পরীক্ষা সংক্রান্ত') },
                  { value: 'HOLIDAY', label: bi('Holiday Notice', 'ছুটির নোটিশ') },
                  { value: 'ADMINISTRATIVE', label: bi('Administrative', 'প্রশাসনিক') },
                  { value: 'EMERGENCY', label: bi('Emergency Notice', 'জরুরি বিজ্ঞপ্তি') },
                ]}
              />
            </div>

            {/* Audience Targeting Matrix */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <label className="text-xs font-bold text-slate-700 block uppercase tracking-wider">
                {bi('Target Recipients (Audience Scope)', 'লক্ষ্যভিত্তিক প্রাপক (Audience Scope)')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[
                  { id: 'ALL', label: bi('Everyone (All)', 'সবাই (সকল)') },
                  { id: 'ROLE', label: bi('Specific Role', 'নির্দিষ্ট ভূমিকা') },
                  { id: 'LEVEL', label: bi('Class Level', 'শ্রেণি স্তর') },
                  { id: 'SECTION', label: bi('Specific Section', 'নির্দিষ্ট শাখা') },
                  { id: 'INDIVIDUAL', label: bi('Individual', 'ব্যক্তিগত') },
                ].map((scope) => (
                  <button
                    key={scope.id}
                    type="button"
                    onClick={() =>
                      setAudienceScope(
                        scope.id as 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL',
                      )
                    }
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-center ${
                      audienceScope === scope.id
                        ? 'bg-brand-primary text-white border-brand-primary shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {scope.label}
                  </button>
                ))}
              </div>

              {audienceScope === 'ROLE' && (
                <div className="pt-2 max-w-xs">
                  <Select
                    label={bi('Select Specific Role', 'নির্দিষ্ট ভূমিকা নির্বাচন')}
                    value={targetAudienceRole}
                    onChange={(e) => setTargetAudienceRole(e.target.value)}
                    options={[
                      {
                        value: 'GUARDIAN',
                        label: bi('Guardians Only', 'শুধু অভিভাবকবৃন্দ (Guardians)'),
                      },
                      {
                        value: 'STUDENT',
                        label: bi('Students Only', 'শুধু শিক্ষার্থীবৃন্দ (Students)'),
                      },
                      {
                        value: 'STAFF',
                        label: bi('Teachers & Staff', 'শিক্ষক ও স্টাফবৃন্দ (Staff)'),
                      },
                    ]}
                  />
                </div>
              )}

              {audienceScope === 'LEVEL' && (
                <div className="pt-2 max-w-xs">
                  <Select
                    label={bi('Select Class Level', 'শ্রেণি স্তর নির্বাচন')}
                    value={targetAudienceLevel}
                    onChange={(e) => setTargetAudienceLevel(e.target.value)}
                    options={[
                      {
                        value: 'PRIMARY',
                        label: bi('Primary Level (Class 1 - 5)', 'প্রাথমিক স্তর (১ম - ৫ম)'),
                      },
                      {
                        value: 'SECONDARY',
                        label: bi('Secondary Level (Class 6 - 10)', 'মাধ্যমিক স্তর (৬ষ্ঠ - ১০ম)'),
                      },
                      {
                        value: 'COLLEGE',
                        label: bi('Class 11 & 12 (College)', 'একাদশ ও দ্বাদশ শ্রেণি'),
                      },
                    ]}
                  />
                </div>
              )}
            </div>

            {/* Notice Body */}
            <div>
              <Textarea
                label={bi(
                  'Notice Details (Rich/Sanitized Text)',
                  'নোটিশের বিস্তারিত বক্তব্য (Rich/Sanitized Text)',
                )}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={bi(
                  '<p>Write notice paragraphs here...</p><ul><li>Point 1</li></ul>',
                  '<p>এখানে নোটিশের বিস্তারিত প্যারাগ্রাফ লিখুন...</p><ul><li>পয়েন্ট ১</li></ul>',
                )}
                rows={5}
                required
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                {bi(
                  '* HTML tags will be automatically sanitized. Scripts and unsafe tags are completely disabled.',
                  '* এইচটিএমএল ট্যাগ স্বয়ংক্রিয়ভাবে স্যানিটাইজ করা হবে। স্ক্রিপ্ট ও অনিরাপদ ট্যাগ সম্পূর্ণ নিষ্ক্রিয়।',
                )}
              </span>
            </div>

            {/* Live Preview Box using SafeHtml */}
            {body.trim() && (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  {bi('Live Preview (Safe Output Preview)', 'লাইভ প্রিভিউ (Safe Output Preview)')}
                </span>
                <SafeHtml content={body} className="text-xs" />
              </div>
            )}

            {/* SMS Broadcast & Wallet Cost Estimate */}
            <div className="p-4 bg-amber-50/70 rounded-xl border border-amber-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="sendSms"
                    checked={sendSms}
                    onChange={(e) => setSendSms(e.target.checked)}
                    className="rounded text-brand-primary"
                  />
                  <label
                    htmlFor="sendSms"
                    className="text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    {bi(
                      'Send Mobile SMS Notification?',
                      'মোবাইল এসএমএস (SMS) নোটিফিকেশন পাঠাতে চান?',
                    )}
                  </label>
                </div>
                <span className="text-xs font-semibold text-slate-600">
                  {bi('Wallet Balance:', 'ওয়ালেট ব্যালেন্স:')}{' '}
                  <strong>৳ {walletBalanceBDT.toFixed(2)}</strong>
                </span>
              </div>

              {sendSms && (
                <div className="pt-2 border-t border-amber-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[11px]">
                      {bi('Recipients:', 'প্রাপক সংখ্যা:')}
                    </span>
                    <strong className="text-slate-800">
                      {bi(`${recipientCount} recipients`, `${recipientCount} জন`)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">
                      {bi('SMS Segments:', 'এসএমএস সেগমেন্ট:')}
                    </span>
                    <strong className="text-slate-800">
                      {bi(`${smsSegments} / msg`, `${smsSegments} টি / বার্তা`)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">
                      {bi('Estimated Cost:', 'আনুমানিক খরচ:')}
                    </span>
                    <strong className="text-rose-600">৳ {estimatedCostBDT}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">
                      {bi('Sufficient Balance?', 'ব্যালেন্স পর্যাপ্ত?')}
                    </span>
                    <strong className={isWalletSufficient ? 'text-emerald-600' : 'text-rose-600'}>
                      {isWalletSufficient
                        ? bi('✓ Yes', '✓ হ্যাঁ')
                        : bi('✗ Insufficient Balance', '✗ অপর্যাপ্ত ব্যালেন্স')}
                    </strong>
                  </div>
                </div>
              )}
            </div>

            {/* Controls & Options */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="rounded text-brand-primary"
                  />
                  <span>{bi('Pin to Notice Board', 'নোটিশ বোর্ডে পিন (Pin) করে রাখুন')}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requiresApproval}
                    onChange={(e) => setRequiresApproval(e.target.checked)}
                    className="rounded text-brand-primary"
                  />
                  <span>{bi('Send for Principal Approval', 'অধ্যক্ষের অনুমোদনের জন্য পাঠান')}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setActiveTab('LIST')}>
                  {bi('Cancel', 'বাতিল')}
                </Button>
                <Button type="submit">
                  {requiresApproval
                    ? bi('Submit for Approval', 'অনুমোদনের জন্য জমা দিন')
                    : bi('Publish Immediately', 'তাৎক্ষণিক প্রকাশ করুন')}
                </Button>
              </div>
            </div>
          </form>
        </Can>
      )}

      {/* TAB 2: NOTICES LIST */}
      {activeTab === 'LIST' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {notices.map((notice) => (
              <div
                key={notice.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:border-brand-primary/40 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          notice.status === 'PUBLISHED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : notice.status === 'PENDING_APPROVAL'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {notice.status === 'PUBLISHED'
                          ? bi('✓ Published', '✓ প্রকাশিত')
                          : notice.status === 'PENDING_APPROVAL'
                            ? bi('⏳ Pending Approval', '⏳ অনুমোদনের অপেক্ষায়')
                            : bi('Draft', 'খসড়া')}
                      </span>
                      {notice.isPinned && (
                        <span className="text-brand-primary text-xs font-bold">
                          {bi('📌 Pinned', '📌 পিন করা')}
                        </span>
                      )}
                    </div>
                    <span className="text-slate-400 text-[11px]">
                      {notice.publishedAt || bi('Unpublished', 'অপ্রকাশিত')}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{notice.title}</h3>

                  <div className="mt-2 text-xs text-slate-500 flex items-center gap-3">
                    <span>
                      {bi('Recipients:', 'প্রাপক:')} <strong>{notice.targetAudienceText}</strong>
                    </span>
                    {notice.sendSms && (
                      <span className="text-indigo-600 font-semibold">
                        {bi('📱 SMS Sent', '📱 এসএমএস প্রেরিত')}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 bg-slate-50/60 p-3 rounded-xl border border-slate-100 line-clamp-3 text-xs">
                    <SafeHtml content={notice.body} />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    {bi('Author:', 'লেখক:')} {notice.authorName}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewNoticeId(notice.id)}
                    >
                      {bi('View Full', 'সম্পূর্ণ দেখুন')}
                    </Button>
                    {notice.status === 'PENDING_APPROVAL' && (
                      <Can permission="notice.approve">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleApproveNotice(notice.id)}
                        >
                          {bi('Approve & Publish', 'অনুমোদন ও প্রকাশ')}
                        </Button>
                      </Can>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notice Preview Modal */}
      {previewNotice && (
        <Modal
          isOpen={Boolean(previewNotice)}
          onClose={() => setPreviewNoticeId(null)}
          title={previewNotice.title}
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between text-slate-500 border-b border-slate-100 pb-2">
              <span>
                {bi('Recipients:', 'প্রাপক:')} {previewNotice.targetAudienceText}
              </span>
              <span>
                {bi('Date:', 'তারিখ:')} {previewNotice.publishedAt || bi('Unpublished', 'অপ্রকাশিত')}
              </span>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <SafeHtml content={previewNotice.body} />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="button" variant="outline" onClick={() => setPreviewNoticeId(null)}>
                {bi('Close', 'বন্ধ করুন')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
