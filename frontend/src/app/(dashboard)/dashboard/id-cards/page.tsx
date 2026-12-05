'use client';

import React, { useMemo, useState } from 'react';
import { LiveApiSyncBadge } from '@/components/ui/live-sync-banner';
import { Can } from '@/components/auth/can';
import { Button, Select } from '@/components/ui/index';
import { useBranding } from '@/lib/branding/branding-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

interface IdCardPreviewItem {
  id: string;
  studentId: string;
  primaryName: string;
  secondaryName: string | null;
  roll: number;
  level: string;
  section: string;
  bloodGroup: string;
  emergencyPhone: string;
  cardBarcode: string;
}

export default function IdCardsPage() {
  const { branding } = useBranding();
  const { locale, bi } = useDashboardI18n();
  const [selectedLevel, setSelectedLevel] = useState('class-10');
  const [selectedSection, setSelectedSection] = useState('sec-a');
  const [cardLayout, setCardLayout] = useState<'PORTRAIT' | 'LANDSCAPE'>('PORTRAIT');
  const [codeType, setCodeType] = useState<'QR' | 'BARCODE'>('QR');
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloadCount, setDownloadCount] = useState<number | null>(null);

  const previewStudents = useMemo<IdCardPreviewItem[]>(
    () => [
      {
        id: 'id-01',
        studentId: 'ST-2026-1001',
        primaryName: bi('Tahmid Islam', 'তাহমিদ ইসলাম'),
        secondaryName: locale === 'bn' ? 'Tahmid Islam' : null,
        roll: 1,
        level: bi('Class 10', 'দশম শ্রেণি (Class 10)'),
        section: bi('Section A', 'শাখা A'),
        bloodGroup: 'B+',
        emergencyPhone: '01711-000000',
        cardBarcode: '20261001',
      },
      {
        id: 'id-02',
        studentId: 'ST-2026-1002',
        primaryName: bi('Farzana Yasmin', 'ফারজানা ইয়াসমিন'),
        secondaryName: locale === 'bn' ? 'Farzana Yasmin' : null,
        roll: 2,
        level: bi('Class 10', 'দশম শ্রেণি (Class 10)'),
        section: bi('Section A', 'শাখা A'),
        bloodGroup: 'O+',
        emergencyPhone: '01812-111111',
        cardBarcode: '20261002',
      },
      {
        id: 'id-03',
        studentId: 'ST-2026-1003',
        primaryName: bi('Mahmudul Hasan', 'মাহমুদুল হাসান'),
        secondaryName: locale === 'bn' ? 'Mahmudul Hasan' : null,
        roll: 3,
        level: bi('Class 10', 'দশম শ্রেণি (Class 10)'),
        section: bi('Section A', 'শাখা A'),
        bloodGroup: 'A+',
        emergencyPhone: '01913-222222',
        cardBarcode: '20261003',
      },
      {
        id: 'id-04',
        studentId: 'ST-2026-1004',
        primaryName: bi('Nusrat Jahan', 'নুসরাত জাহান'),
        secondaryName: locale === 'bn' ? 'Nusrat Jahan' : null,
        roll: 4,
        level: bi('Class 10', 'দশম শ্রেণি (Class 10)'),
        section: bi('Section A', 'শাখা A'),
        bloodGroup: 'AB+',
        emergencyPhone: '01714-333333',
        cardBarcode: '20261004',
      },
    ],
    [locale, bi],
  );

  const handleGenerateBatch = async () => {
    setIsGenerating(true);
    setDownloadCount(null);
    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      setDownloadCount(previewStudents.length);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveApiSyncBadge endpoint="/api/v1/id-cards" label="Student ID Cards API" />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {bi(
              'Student & Staff ID Card Generator',
              'শিক্ষার্থী ও স্টাফ আইডি কার্ড জেনারেশন (ID Card Generator)',
            )}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {bi(
              'Batch print-ready ID card preview and PDF export with barcode or QR code.',
              'বারকোড বা কিউআর কোডসহ ব্যাচভিত্তিক প্রিন্ট-রেডি আইডি কার্ড প্রিভিউ ও পিডিএফ এক্সপোর্ট।',
            )}
          </p>
        </div>
        <Can permission="idcard.generate">
          <Button
            variant="primary"
            onClick={handleGenerateBatch}
            disabled={isGenerating}
            className="flex items-center gap-2"
          >
            {isGenerating
              ? bi('Preparing PDF...', 'পিডিএফ প্রস্তুত হচ্ছে...')
              : bi('🖨️ Download Batch Print PDF', '🖨️ ব্যাচ প্রিন্ট পিডিএফ ডাউনলোড')}
          </Button>
        </Can>
      </div>

      {downloadCount !== null && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          ✅{' '}
          {bi(
            `Successfully generated A4 print-ready PDF with ${downloadCount} ID cards!`,
            `সফলভাবে ${downloadCount} টি আইডি কার্ডযুক্ত A4 প্রিন্ট-রেডি পিডিএফ তৈরি হয়েছে!`,
          )}
        </div>
      )}

      {/* Filter and Template Selector */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-2">
          {bi('ID Card Filter & Layout Configuration', 'আইডি কার্ড ফিল্টার ও লেআউট নির্ধারণ')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Select
            label={bi('Select Class', 'শ্রেণি নির্বাচন')}
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            options={[
              { label: bi('Class 10', 'দশম শ্রেণি (Class 10)'), value: 'class-10' },
              { label: bi('Class 9', 'নবম শ্রেণি (Class 9)'), value: 'class-9' },
            ]}
          />
          <Select
            label={bi('Select Section', 'শাখা নির্বাচন')}
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            options={[
              { label: bi('Section A', 'শাখা A'), value: 'sec-a' },
              { label: bi('Section B', 'শাখা B'), value: 'sec-b' },
            ]}
          />
          <Select
            label={bi('Card Orientation', 'কার্ড অরিয়েন্টেশন')}
            value={cardLayout}
            onChange={(e) => setCardLayout(e.target.value as typeof cardLayout)}
            options={[
              { label: bi('Portrait', 'লম্বালম্বি (Portrait)'), value: 'PORTRAIT' },
              { label: bi('Landscape', 'আড়াআড়ি (Landscape)'), value: 'LANDSCAPE' },
            ]}
          />
          <Select
            label={bi('Barcode / QR Code Type', 'বারকোড / কিউআর কোড টাইপ')}
            value={codeType}
            onChange={(e) => setCodeType(e.target.value as typeof codeType)}
            options={[
              { label: bi('Secure QR Code', 'নিরাপদ কিউআর কোড (QR Code)'), value: 'QR' },
              {
                label: bi('Standard Barcode (Code 128)', 'স্ট্যান্ডার্ড বারকোড (Code 128)'),
                value: 'BARCODE',
              },
            ]}
          />
        </div>
      </div>

      {/* Live ID Cards Preview Grid */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {bi('Live Print Preview (Preview Grid)', 'লাইভ প্রিন্ট প্রিভিউ (Preview Grid)')}
            </h2>
            <p className="text-xs text-slate-500">
              {bi(
                'ID card layout for students in the selected section. 8 cards are automatically arranged per A4 page.',
                'নির্বাচিত শাখার শিক্ষার্থীদের জন্য আইডি কার্ড লেআউট। প্রতি A4 পাতায় ৮টি কার্ড স্বয়ংক্রিয়ভাবে সাজানো হবে।',
              )}
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full">
            {bi(`Total Cards: ${previewStudents.length}`, `মোট কার্ড: ${previewStudents.length} টি`)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {previewStudents.map((st) => (
            <div
              key={st.id}
              className={`rounded-2xl border border-slate-300 bg-white overflow-hidden shadow-sm flex flex-col justify-between transition-transform hover:scale-[1.01] ${
                cardLayout === 'PORTRAIT' ? 'h-[360px]' : 'h-[230px]'
              }`}
            >
              {/* Card Header Branding */}
              <div className="bg-brand-primary p-3 text-center text-white">
                <p className="font-bold text-xs uppercase tracking-wide truncate">
                  {branding.name}
                </p>
                <p className="text-[10px] text-white/80">
                  {bi('STUDENT IDENTITY CARD • 2026', 'STUDENT IDENTITY CARD • ২০২৬')}
                </p>
              </div>

              {/* Card Body */}
              <div className="p-4 flex-1 flex flex-col items-center justify-center text-center">
                {/* Photo Placeholder */}
                <div className="w-16 h-16 rounded-full border-2 border-brand-primary/30 bg-slate-100 flex items-center justify-center text-2xl text-slate-400 mb-2 shadow-inner">
                  👤
                </div>

                <h3 className="font-bold text-sm text-slate-900">{st.primaryName}</h3>
                {st.secondaryName && (
                  <p className="text-[11px] text-slate-500 font-medium">{st.secondaryName}</p>
                )}

                <div className="mt-2 text-xs space-y-0.5 text-slate-700 w-full bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{bi('ID:', 'আইডি:')}</span>
                    <span className="font-mono font-bold text-slate-900">{st.studentId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">
                      {bi('Class & Section:', 'শ্রেণি ও শাখা:')}
                    </span>
                    <span>
                      {st.level}, {st.section}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{bi('Roll:', 'রোল:')}</span>
                    <span className="font-bold text-brand-primary">#{st.roll}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{bi('Blood Group:', 'রক্তের গ্রুপ:')}</span>
                    <span className="font-semibold text-rose-600">{st.bloodGroup}</span>
                  </div>
                </div>
              </div>

              {/* Card Footer Barcode / QR */}
              <div className="p-2 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between px-3 text-[10px] text-slate-500">
                <div className="flex items-center gap-1 font-mono">
                  {codeType === 'QR' ? '⬛ QR' : '||| BAR'} {st.cardBarcode}
                </div>
                <span>
                  {bi('Emergency:', 'জরুরি:')} {st.emergencyPhone}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
